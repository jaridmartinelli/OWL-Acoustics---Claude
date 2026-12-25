package com.owlacoustics.domain.vggtscan

import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.InputStream
import java.io.OutputStream

/**
 * The 2-photo windows of one method 10C scan, as saved by Capture Lab (pairs.bin) and by
 * tools/vggt_room/pair_eval.py: big-endian int "OWLP", int version 1, int windows, int height, int width, int closing
 * (1 when the last window is the closing one), then per window int a, int b and four blocks (int count + float32s):
 * pose (18), depth (2×H×W), confidence (2×H×W), focal length in model pixels (2, or 0 values when unknown).
 */
class PairRun(val height: Int, val width: Int, val windows: List<PairChain.Window>, val closing: Boolean) {

    /** Joins the windows exactly as the app does. */
    fun chain(limits: PairChain.ClosureLimits = PairChain.ClosureLimits()): PairChain {
        val c = PairChain(height, width)
        val open = if (closing) windows.dropLast(1) else windows
        open.forEach { c.add(it) }
        if (closing) c.close(windows.last(), limits)
        return c
    }

    fun write(out: OutputStream) = DataOutputStream(out.buffered()).run {
        writeInt(MAGIC); writeInt(1); writeInt(windows.size); writeInt(height); writeInt(width); writeInt(if (closing) 1 else 0)
        for (w in windows) {
            writeInt(w.a); writeInt(w.b)
            val focal = w.focalPx?.let { f -> FloatArray(f.size) { f[it].toFloat() } } ?: FloatArray(0)
            for (arr in listOf(w.poseEnc, w.depth, w.conf, focal)) { writeInt(arr.size); arr.forEach { writeFloat(it) } }
        }
        flush()
    }

    companion object {
        private const val MAGIC = 0x4F574C50   // "OWLP"

        fun read(input: InputStream): PairRun = DataInputStream(input.buffered(1 shl 20)).run {
            require(readInt() == MAGIC) { "not an OWL pairs file" }
            require(readInt() == 1) { "unknown pairs file version" }
            val n = readInt(); val h = readInt(); val w = readInt(); val closing = readInt() == 1
            require(n in 1..64 && h in 14..4096 && w in 14..4096) { "bad header $n × $h × $w" }
            val list = ArrayList<PairChain.Window>()
            repeat(n) {
                val a = readInt(); val b = readInt()
                fun arr(max: Int): FloatArray { val c = readInt(); require(c in 0..max) { "bad block size $c" }; return FloatArray(c) { readFloat() } }
                val pose = arr(18); val depth = arr(2 * h * w); val conf = arr(2 * h * w); val focal = arr(2)
                list += PairChain.Window(a, b, pose, depth, conf, if (focal.size == 2) DoubleArray(2) { focal[it].toDouble() } else null)
            }
            PairRun(h, w, list, closing)
        }
    }
}
