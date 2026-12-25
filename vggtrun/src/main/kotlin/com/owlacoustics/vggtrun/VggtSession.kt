package com.owlacoustics.vggtrun

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import java.nio.FloatBuffer

/** The 8-bit VGGT phone model in ONNX Runtime, with the session settings the Capture Lab uses. */
class VggtSession private constructor(private val env: OrtEnvironment, private val session: OrtSession) : AutoCloseable {

    class Output(val poseEnc: FloatArray, val depth: FloatArray, val conf: FloatArray, val seconds: Double)

    companion object {
        /**
         * Settings measured on a computer with this exact model (tools/vggt_room/results/sim_room_ort-*.json): all graph
         * optimisations, no memory arena, no weight pre-packing → lowest peak memory (8.4 GB there), 6 s load instead of
         * 18 s, accuracy unchanged. Phones mix fast and slow cores, so at most 4 threads.
         */
        fun options(threads: Int): OrtSession.SessionOptions = OrtSession.SessionOptions().apply {
            setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
            setIntraOpNumThreads(threads.coerceIn(1, 4))
            setMemoryPatternOptimization(false)
            setCPUArenaAllocator(false)
            addConfigEntry("session.disable_prepacking", "1")
        }

        /** [env] must already have telemetry switched off by the caller (U-14). */
        fun open(env: OrtEnvironment, modelPath: String, threads: Int): VggtSession =
            VggtSession(env, env.createSession(modelPath, options(threads)))
    }

    /** [images] = [shape].size floats from [VggtInput.pack] / [VggtInput.packTo]. Blocking. */
    fun run(images: FloatArray, shape: VggtInput.Shape = VggtInput.FULL): Output {
        require(images.size == shape.size)
        val t0 = System.nanoTime()
        OnnxTensor.createTensor(env, FloatBuffer.wrap(images),
            longArrayOf(1, shape.frames.toLong(), 3, shape.h.toLong(), shape.w.toLong())).use { input ->
            session.run(mapOf("images" to input)).use { r ->
                fun flat(i: Int): FloatArray { val t = r[i] as OnnxTensor; val b = t.floatBuffer; return FloatArray(b.remaining()).also { b.get(it) } }
                val pose = flat(0); val depth = flat(1); val conf = flat(2)
                check(pose.size == shape.frames * 9 && depth.size == shape.frames * shape.h * shape.w && conf.size == depth.size) {
                    "unexpected output sizes ${pose.size}, ${depth.size}, ${conf.size}"
                }
                return Output(pose, depth, conf, (System.nanoTime() - t0) / 1e9)
            }
        }
    }

    override fun close() = session.close()
}
