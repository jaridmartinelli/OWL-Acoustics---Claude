package com.owlacoustics.domain.vggtscan

import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.InputStream
import java.io.OutputStream

/**
 * One VGGT run as saved by Capture Lab method 9 (and by tools/vggt_room/phone_sim.py): big-endian
 * int frames, int height, int width, then pose (S×9), depth (S×H×W), confidence (S×H×W), each as int count + float32s,
 * and from app 0.4.5 the phone's focal length per frame (S) the same way.
 */
class RawRun(val frames: Int, val height: Int, val width: Int, val poseEnc: FloatArray, val depth: FloatArray, val conf: FloatArray,
             /** Phone's focal length per frame in model pixels (optional block after confidence; absent in runs before 0.4.5). */
             val focalPx: FloatArray? = null) {
    init {
        require(poseEnc.size == frames * 9) { "pose size ${poseEnc.size}" }
        require(depth.size == frames * height * width && conf.size == depth.size) { "depth/conf size" }
    }

    fun toRoomInput(usePhoneLens: Boolean = true) = VggtGeometry.toRoomInput(poseEnc, depth, conf, frames, height, width,
        focalPx?.takeIf { usePhoneLens }?.map { it.toDouble() }?.toDoubleArray())

    fun write(out: OutputStream) = DataOutputStream(out.buffered()).run {
        writeInt(frames); writeInt(height); writeInt(width)
        for (a in listOfNotNull(poseEnc, depth, conf, focalPx)) { writeInt(a.size); a.forEach { writeFloat(it) } }
        flush()
    }

    companion object {
        fun read(input: InputStream): RawRun = DataInputStream(input.buffered(1 shl 20)).run {
            val s = readInt(); val h = readInt(); val w = readInt()
            require(s in 1..64 && h in 14..4096 && w in 14..4096) { "not a VGGT raw run (header $s × $h × $w)" }
            fun arr(): FloatArray { val n = readInt(); require(n in 0..(s * h * w)) { "bad block size $n" }; return FloatArray(n) { readFloat() } }
            val pose = arr(); val depth = arr(); val conf = arr()
            val focal = try { arr().takeIf { it.size == s } } catch (e: java.io.EOFException) { null }
            RawRun(s, h, w, pose, depth, conf, focal)
        }
    }
}
