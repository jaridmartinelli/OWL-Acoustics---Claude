package com.owlacoustics.capturelab.vggt

import android.content.Context
import android.os.Debug
import com.owlacoustics.capturelab.OrtEnv
import com.owlacoustics.capturelab.UprightFrame
import com.owlacoustics.vggtrun.VggtInput
import com.owlacoustics.vggtrun.VggtSession
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

/**
 * 8-bit VGGT-1B-Commercial on the phone (U-11). The model is too big for the APK: the screen imports the two files
 * `vggt_w8.onnx` and `vggt_w8.onnx.data` (file picker) into the app's external files folder `vggt/`.
 * Photo preparation and the model run live in :vggtrun (no Android) so the same code is tested on a computer with the
 * real model (VggtRealModelCheck); this class adds the Android parts (files, native-memory sampling).
 */
class VggtRunner private constructor(private val session: VggtSession, val modelFile: File) : AutoCloseable {
    companion object {
        const val FRAMES = VggtInput.FRAMES; const val H = VggtInput.H; const val W = VggtInput.W
        const val MODEL = "vggt_w8.onnx"

        fun modelDir(context: Context) = File(context.getExternalFilesDir(null), "vggt")
        fun modelFile(context: Context) = File(modelDir(context), MODEL)

        /** Opens the model; throws with a readable message if the files are missing. */
        fun open(context: Context): VggtRunner {
            val f = modelFile(context)
            if (!f.isFile) throw IllegalStateException("Model not found: ${f.absolutePath}")
            if (!File(f.parentFile, "$MODEL.data").isFile) throw IllegalStateException("Model data not found: ${f.absolutePath}.data")
            return VggtRunner(VggtSession.open(OrtEnv.env, f.absolutePath, Runtime.getRuntime().availableProcessors()), f)
        }

        /** Packs an upright camera frame into slot [k]; returns the camera's focal length in model pixels. */
        fun pack(frame: UprightFrame, out: FloatArray, k: Int): Double = VggtInput.pack(frame.rgb, frame.w, frame.h, frame.focalPx, out, k)
    }

    class Output(val poseEnc: FloatArray, val depth: FloatArray, val conf: FloatArray, val seconds: Double, val peakNativeMb: Long)

    /** [images] = FRAMES × 3 × H × W floats. Blocking; call off the main thread. */
    fun run(images: FloatArray): Output {
        val peak = AtomicLong(Debug.getNativeHeapAllocatedSize())
        val running = AtomicBoolean(true)
        val sampler = Thread { while (running.get()) { peak.accumulateAndGet(Debug.getNativeHeapAllocatedSize(), ::maxOf); Thread.sleep(200) } }
            .apply { isDaemon = true; start() }
        try {
            val o = session.run(images)
            return Output(o.poseEnc, o.depth, o.conf, o.seconds, peak.get() / (1024 * 1024))
        } finally { running.set(false); sampler.join(500) }
    }

    override fun close() = session.close()
}
