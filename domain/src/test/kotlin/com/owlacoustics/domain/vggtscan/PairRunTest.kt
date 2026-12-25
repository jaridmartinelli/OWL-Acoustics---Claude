package com.owlacoustics.domain.vggtscan

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File

class PairRunTest {
    @Test fun roundTrip() {
        val h = 14; val w = 28
        fun win(a: Int, b: Int, focal: DoubleArray?) = PairChain.Window(a, b, FloatArray(18) { 0.01f * it + a },
            FloatArray(2 * h * w) { 1f + it * 0.001f + b }, FloatArray(2 * h * w) { 2f + (it % 5) }, focal)
        val run = PairRun(h, w, listOf(win(0, 1, doubleArrayOf(300.5, 301.25)), win(1, 2, null), win(2, 0, doubleArrayOf(299.0, 300.5))), closing = true)
        val back = PairRun.read(ByteArrayInputStream(ByteArrayOutputStream().also { run.write(it) }.toByteArray()))
        assertEquals(h, back.height); assertEquals(w, back.width); assertEquals(true, back.closing); assertEquals(3, back.windows.size)
        for ((x, y) in run.windows.zip(back.windows)) {
            assertEquals(x.a, y.a); assertEquals(x.b, y.b)
            assertArrayEquals(x.poseEnc, y.poseEnc, 0f); assertArrayEquals(x.depth, y.depth, 0f); assertArrayEquals(x.conf, y.conf, 0f)
            if (x.focalPx == null) assertNull(y.focalPx) else assertArrayEquals(x.focalPx, y.focalPx!!, 1e-4)
        }
    }

    /**
     * The app's joining code against the Python copy (tools/vggt_room/pair_chain.py) on real 2-photo VGGT output.
     * Runs only when OWL_VGGT_PAIRS points at a .pairs.bin from pair_eval.py (its .chain.json must sit beside it).
     */
    @Test fun realPairsParity() {
        val path = System.getenv("OWL_VGGT_PAIRS")
        assumeTrue("set OWL_VGGT_PAIRS to a .pairs.bin file", path != null && File(path).isFile)
        val run = File(path!!).inputStream().use { PairRun.read(it) }
        val c = run.chain()
        val json = File(path.removeSuffix(".pairs.bin") + ".chain.json").readText()
        val poses = json.substring(json.indexOf("\"poses\""), json.indexOf("\"warnings\""))
        val nums = Regex("""-?\d+(\.\d+)?([eE][-+]?\d+)?""").findAll(poses).map { it.value.toDouble() }.toList()
        assertEquals(13 * c.photos, nums.size)
        var worstRot = 0.0; var worstCentre = 0.0; var worstScale = 0.0
        for (k in 0 until c.photos) {
            val p = c.poses()[k]; val o = 13 * k
            for (j in 0..8) worstRot = maxOf(worstRot, kotlin.math.abs(p.rot[j] - nums[o + j]))
            for (j in 0..2) worstCentre = maxOf(worstCentre, kotlin.math.abs(p.centre[j] - nums[o + 9 + j]))
            worstScale = maxOf(worstScale, kotlin.math.abs(p.scale - nums[o + 12]))
        }
        println("PARITY photos=${c.photos} worst rotation element diff=$worstRot centre diff=$worstCentre scale diff=$worstScale warnings=${c.warnings}")
        assertEquals(0.0, worstRot, 1e-9); assertEquals(0.0, worstCentre, 1e-9); assertEquals(0.0, worstScale, 1e-9)
        val res = RoomFinder.find(c.roomInput())
        println("KOTLIN room floor=${res.floorFound} ceiling=${res.ceilingFound} H=${res.ceilingMinusFloor} lx=${res.lengthX} ly=${res.lengthY} error=${res.error}")
    }
}
