package com.owlacoustics.capturelab.vggt

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtSession
import android.content.Context
import android.os.Debug
import com.owlacoustics.capturelab.OrtEnv
import com.owlacoustics.capturelab.UprightFrame
import java.io.File
import java.nio.FloatBuffer
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

/**
 * 8-bit VGGT-1B-Commercial on the phone (U-11). The model is too big for the APK: the screen imports the two files
 * `vggt_w8.onnx` and `vggt_w8.onnx.data` (file picker) into the app's external files folder `vggt/`. Fixed input: 8 frames, 392 × 518 portrait, RGB 0..1.
 */
class VggtRunner private constructor(private val session: OrtSession, val modelFile: File) : AutoCloseable {
    companion object {
        const val FRAMES = 8; const val H = 518; const val W = 392
        const val MODEL = "vggt_w8.onnx"

        fun modelDir(context: Context) = File(context.getExternalFilesDir(null), "vggt")
        fun modelFile(context: Context) = File(modelDir(context), MODEL)

        /** Opens the model; throws with a readable message if the files are missing. */
        fun open(context: Context): VggtRunner {
            val f = modelFile(context)
            if (!f.isFile) throw IllegalStateException("Model not found: ${f.absolutePath}")
            if (!File(f.parentFile, "$MODEL.data").isFile) throw IllegalStateException("Model data not found: ${f.absolutePath}.data")
            // Settings measured on a computer with this exact model (tools/vggt_room/results/sim_room_ort-*.json):
            // all graph optimisations, no memory arena, no weight pre-packing → lowest peak memory (8.4 GB there),
            // 6 s load instead of 18 s, accuracy unchanged. 4 threads: phones mix fast and slow cores.
            val opts = OrtSession.SessionOptions().apply {
                setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
                setIntraOpNumThreads(Runtime.getRuntime().availableProcessors().coerceAtMost(4))
                setMemoryPatternOptimization(false)
                setCPUArenaAllocator(false)
                addConfigEntry("session.disable_prepacking", "1")
            }
            return VggtRunner(OrtEnv.env.createSession(f.absolutePath, opts), f)
        }

        /**
         * Centre-crop an upright camera frame to 392:518 and resize (bilinear) into [out] at frame slot [k].
         * Returns the camera's focal length in model pixels (square pixels; centre of the crop = centre of the frame).
         */
        fun pack(frame: UprightFrame, out: FloatArray, k: Int): Double {
            val r = W.toDouble() / H
            var cw = frame.w; var ch = frame.h
            if (cw.toDouble() / ch > r) cw = (ch * r).toInt() else ch = (cw / r).toInt()
            val x0 = (frame.w - cw) / 2.0; val y0 = (frame.h - ch) / 2.0
            val plane = H * W; val base = k * 3 * plane
            for (v in 0 until H) for (u in 0 until W) {
                val sx = (x0 + (u + 0.5) * cw / W - 0.5).coerceIn(0.0, frame.w - 1.0)
                val sy = (y0 + (v + 0.5) * ch / H - 0.5).coerceIn(0.0, frame.h - 1.0)
                val xa = sx.toInt(); val ya = sy.toInt(); val xb = minOf(xa + 1, frame.w - 1); val yb = minOf(ya + 1, frame.h - 1)
                val fx = sx - xa; val fy = sy - ya
                val c00 = frame.rgb[ya * frame.w + xa]; val c10 = frame.rgb[ya * frame.w + xb]
                val c01 = frame.rgb[yb * frame.w + xa]; val c11 = frame.rgb[yb * frame.w + xb]
                for (ch3 in 0 until 3) {
                    val sh = 16 - 8 * ch3
                    val a = ((c00 shr sh) and 255) * (1 - fx) + ((c10 shr sh) and 255) * fx
                    val b = ((c01 shr sh) and 255) * (1 - fx) + ((c11 shr sh) and 255) * fx
                    out[base + ch3 * plane + v * W + u] = ((a * (1 - fy) + b * fy) / 255.0).toFloat()
                }
            }
            return frame.focalPx * H / ch
        }
    }

    class Output(val poseEnc: FloatArray, val depth: FloatArray, val conf: FloatArray, val seconds: Double, val peakNativeMb: Long)

    /** [images] = FRAMES × 3 × H × W floats. Blocking; call off the main thread. */
    fun run(images: FloatArray): Output {
        require(images.size == FRAMES * 3 * H * W)
        val env = OrtEnv.env
        val peak = AtomicLong(Debug.getNativeHeapAllocatedSize())
        val running = AtomicBoolean(true)
        val sampler = Thread { while (running.get()) { peak.accumulateAndGet(Debug.getNativeHeapAllocatedSize(), ::maxOf); Thread.sleep(200) } }
            .apply { isDaemon = true; start() }
        val t0 = System.nanoTime()
        try {
            OnnxTensor.createTensor(env, FloatBuffer.wrap(images), longArrayOf(1, FRAMES.toLong(), 3, H.toLong(), W.toLong())).use { input ->
                session.run(mapOf("images" to input)).use { r ->
                    fun flat(i: Int): FloatArray { val t = r[i] as OnnxTensor; val b = t.floatBuffer; return FloatArray(b.remaining()).also { b.get(it) } }
                    val pose = flat(0); val depth = flat(1); val conf = flat(2)
                    return Output(pose, depth, conf, (System.nanoTime() - t0) / 1e9, peak.get() / (1024 * 1024))
                }
            }
        } finally { running.set(false); sampler.join(500) }
    }

    override fun close() = session.close()
}
