package com.owlacoustics.domain.vggtscan

import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.InputStream
import java.io.OutputStream

/**
 * One VGGT run as saved by Capture Lab method 9 (and by tools/vggt_room/phone_sim.py): big-endian
 * int frames, int height, int width, then pose (S×9), depth (S×H×W), confidence (S×H×W), each as int count + float32s.
 */
class RawRun(val frames: Int, val height: Int, val width: Int, val poseEnc: FloatArray, val depth: FloatArray, val conf: FloatArray) {
    init {
        require(poseEnc.size == frames * 9) { "pose size ${poseEnc.size}" }
        require(depth.size == frames * height * width && conf.size == depth.size) { "depth/conf size" }
    }

    fun toRoomInput() = VggtGeometry.toRoomInput(poseEnc, depth, conf, frames, height, width)

    fun write(out: OutputStream) = DataOutputStream(out.buffered()).run {
        writeInt(frames); writeInt(height); writeInt(width)
        for (a in listOf(poseEnc, depth, conf)) { writeInt(a.size); a.forEach { writeFloat(it) } }
        flush()
    }

    companion object {
        fun read(input: InputStream): RawRun = DataInputStream(input.buffered(1 shl 20)).run {
            val s = readInt(); val h = readInt(); val w = readInt()
            require(s in 1..64 && h in 14..4096 && w in 14..4096) { "not a VGGT raw run (header $s × $h × $w)" }
            fun arr(): FloatArray { val n = readInt(); require(n in 0..(s * h * w)) { "bad block size $n" }; return FloatArray(n) { readFloat() } }
            RawRun(s, h, w, arr(), arr(), arr())
        }
    }
}
