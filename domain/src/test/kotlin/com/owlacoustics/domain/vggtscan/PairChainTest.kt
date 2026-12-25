package com.owlacoustics.domain.vggtscan

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.atan
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Exact synthetic data: a box room 4.6 × 3.8 m, ceiling 2.45 m, a person turning on the spot (the phone moves on a
 * 0.25 m circle), 8 photos 45° apart, wide lens. Each window is written the way VGGT reports it: its own
 * coordinates (first photo's camera, or any turned frame) and its own random unit. Tests the joining maths only;
 * they say nothing about VGGT's accuracy.
 */
class PairChainTest {
    private val H = 96; private val W = 72
    private val f = (W / 2.0) / kotlin.math.tan(Math.toRadians(40.0))     // 80° across
    private val xLo = -2.0; private val xHi = 2.6; private val yLo = -1.7; private val yHi = 2.1
    private val zLo = -1.4; private val zHi = 1.05                              // camera at 1.4 m, ceiling 2.45 m

    /** Camera → world (z up) for heading [deg], camera axes x right, y down, z forward. */
    private fun camToWorld(deg: Double, pitchDeg: Double = 0.0): DoubleArray {
        val t = Math.toRadians(deg); val p = Math.toRadians(pitchDeg)
        val fwd = doubleArrayOf(cos(t) * cos(p), sin(t) * cos(p), sin(p))
        val down0 = doubleArrayOf(sin(p) * cos(t), sin(p) * sin(t), -cos(p))
        val right = doubleArrayOf(down0[1] * fwd[2] - down0[2] * fwd[1], down0[2] * fwd[0] - down0[0] * fwd[2], down0[0] * fwd[1] - down0[1] * fwd[0])
        return doubleArrayOf(right[0], down0[0], fwd[0], right[1], down0[1], fwd[1], right[2], down0[2], fwd[2])
    }

    private fun centre(deg: Double) = doubleArrayOf(0.25 * cos(Math.toRadians(deg)), 0.25 * sin(Math.toRadians(deg)), 0.0)

    /** z-depth map of the box seen from camera ([c], [cw]). */
    private fun depth(cw: DoubleArray, c: DoubleArray): FloatArray = FloatArray(H * W) { i ->
        val u = i % W; val v = i / W
        val rc = doubleArrayOf((u - W / 2.0) / f, (v - H / 2.0) / f, 1.0)
        val d = PairChain.mulV(cw, rc)
        fun hit(k: Int, lo: Double, hi: Double) = if (d[k] > 1e-12) (hi - c[k]) / d[k] else if (d[k] < -1e-12) (lo - c[k]) / d[k] else Double.MAX_VALUE
        minOf(hit(0, xLo, xHi), hit(1, yLo, yHi), hit(2, zLo, zHi)).toFloat()
    }

    private fun quat(m: DoubleArray): DoubleArray {   // x, y, z, w
        val tr = m[0] + m[4] + m[8]
        return if (tr > 0) { val s = sqrt(tr + 1.0) * 2; doubleArrayOf((m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, 0.25 * s) }
        else if (m[0] > m[4] && m[0] > m[8]) { val s = sqrt(1.0 + m[0] - m[4] - m[8]) * 2; doubleArrayOf(0.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s) }
        else if (m[4] > m[8]) { val s = sqrt(1.0 + m[4] - m[0] - m[8]) * 2; doubleArrayOf((m[1] + m[3]) / s, 0.25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s) }
        else { val s = sqrt(1.0 + m[8] - m[0] - m[4]) * 2; doubleArrayOf((m[2] + m[6]) / s, (m[5] + m[7]) / s, 0.25 * s, (m[3] - m[1]) / s) }
    }

    private val headings = DoubleArray(8) { 10.0 + 45.0 * it }
    private val pitch = DoubleArray(8) { if (it % 2 == 0) 4.0 else -3.0 }

    /**
     * Window over photos [a], [b] in VGGT's way: coordinates = photo a's camera turned by [frameTurn] (degrees about
     * an odd axis), unit [unit] metres. [extraYawDeg] turns photo b's reported camera (an error), [depthErr] scales
     * photo a's reported depth (an error).
     */
    private fun window(a: Int, b: Int, unit: Double, frameTurn: Double = 0.0, extraYawDeg: Double = 0.0, depthErr: Double = 1.0): PairChain.Window {
        val q = PairChain.mul(camToWorld(headings[a], pitch[a]), PairChain.rotation(doubleArrayOf(0.6, 0.0, 0.8), Math.toRadians(frameTurn)))
        val p = centre(headings[a])
        val pose = FloatArray(18); val dep = FloatArray(2 * H * W); val conf = FloatArray(2 * H * W)
        for ((slot, k) in listOf(a, b).withIndex()) {
            val cw = camToWorld(headings[k] + if (slot == 1) extraYawDeg else 0.0, pitch[k])
            val rTrue = PairChain.transpose(cw)                                   // world → camera
            val r = PairChain.mul(rTrue, q)
            val c = centre(headings[k])
            val t = PairChain.mulV(rTrue, DoubleArray(3) { (p[it] - c[it]) / unit })
            val qq = quat(r)
            for (j in 0..2) pose[slot * 9 + j] = t[j].toFloat()
            for (j in 0..3) pose[slot * 9 + 3 + j] = qq[j].toFloat()
            pose[slot * 9 + 7] = (2 * atan((H / 2.0) / f)).toFloat(); pose[slot * 9 + 8] = (2 * atan((W / 2.0) / f)).toFloat()
            val d = depth(camToWorld(headings[k], pitch[k]), c)
            val e = if (slot == 0) depthErr else 1.0
            for (i in 0 until H * W) { dep[slot * H * W + i] = (d[i] / unit * e).toFloat(); conf[slot * H * W + i] = 2f + (i % 7) * 0.1f }
        }
        return PairChain.Window(a, b, pose, dep, conf)
    }

    private val units = doubleArrayOf(0.8, 1.3, 0.55, 1.9, 1.1, 0.7, 1.6, 1.2)

    private fun chain(closeIt: Boolean = false, extraYawAt: Int = -1, extraYaw: Double = 0.0, depthErrAt: Int = -1, depthErr: Double = 1.0): PairChain {
        val c = PairChain(H, W)
        for (k in 1 until 8) c.add(window(k - 1, k, units[k - 1], frameTurn = if (k == 3) 7.0 else 0.0,
            extraYawDeg = if (k == extraYawAt) extraYaw else 0.0, depthErr = if (k == depthErrAt) depthErr else 1.0))
        if (closeIt) c.close(window(7, 0, units[7]))
        return c
    }

    private fun angleDeg(a: DoubleArray, b: DoubleArray) = Math.toDegrees(PairChain.angle(PairChain.mul(PairChain.transpose(a), b)))

    /** True joined pose of photo k: rotation C0ᵀ Ck, centre C0ᵀ (ck − c0) / unit of window 1. */
    private fun truth(k: Int): Pair<DoubleArray, DoubleArray> {
        val c0 = camToWorld(headings[0], pitch[0]); val ck = camToWorld(headings[k], pitch[k])
        val d = DoubleArray(3) { (centre(headings[k])[it] - centre(headings[0])[it]) / units[0] }
        return PairChain.mul(PairChain.transpose(c0), ck) to PairChain.mulV(PairChain.transpose(c0), d)
    }

    @Test fun exactWindowsGiveExactPoses() {
        val c = chain()
        assertEquals(8, c.photos)
        for (k in 0 until 8) {
            val (r, o) = truth(k)
            val p = c.poses()[k]
            assertTrue("photo $k turn ${angleDeg(r, p.rot)}°", angleDeg(r, p.rot) < 0.01)
            for (j in 0..2) assertEquals("photo $k centre", o[j], p.centre[j], 1e-4)
            assertEquals(units[maxOf(0, k - 1)] / units[0], p.scale, 1e-4)   // depth unit → window-1 unit
        }
        assertTrue(c.warnings.isEmpty())
    }

    @Test fun exactClosureChangesNothing() {
        val c = chain(closeIt = true)
        val cl = c.closure!!
        assertTrue(cl.why, cl.applied)
        assertTrue(cl.turnDeg < 0.01); assertEquals(1.0, cl.unitRatio, 1e-4); assertTrue(cl.shift < 1e-3)
        for (k in 0 until 8) { val (r, o) = truth(k); assertTrue(angleDeg(r, c.poses()[k].rot) < 0.01)
            for (j in 0..2) assertEquals(o[j], c.poses()[k].centre[j], 1e-3) }
    }

    @Test fun closureSpreadsATurnError() {
        val open = chain(extraYawAt = 4, extraYaw = 6.0)
        val closed = chain(closeIt = true, extraYawAt = 4, extraYaw = 6.0)
        assertTrue(closed.closure!!.applied)
        assertEquals(6.0, closed.closure!!.turnDeg, 0.3)
        val before = (0 until 8).maxOf { angleDeg(truth(it).first, open.poses()[it].rot) }
        val after = (0 until 8).maxOf { angleDeg(truth(it).first, closed.poses()[it].rot) }
        assertEquals(6.0, before, 0.3)
        assertTrue("max turn error $before° → $after°", after < 0.6 * before)
    }

    @Test fun closureSpreadsAUnitError() {
        // photo 4's depth reported 8 % long in window 5: every later unit is 8 % off
        val open = chain(depthErrAt = 5, depthErr = 1.08)
        val closed = chain(closeIt = true, depthErrAt = 5, depthErr = 1.08)
        val cl = closed.closure!!
        assertTrue(cl.why, cl.applied)
        assertEquals(1.08, cl.unitRatio, 0.01)
        fun worst(c: PairChain) = (1 until 8).maxOf { k -> abs(c.poses()[k].scale / (units[k - 1] / units[0]) - 1) }
        assertTrue("unit error ${worst(open)} → ${worst(closed)}", worst(closed) < 0.6 * worst(open))
    }

    @Test fun largeLeftoverIsNotSpread() {
        val c = chain(closeIt = true, extraYawAt = 2, extraYaw = 35.0)
        assertFalse(c.closure!!.applied)
        assertTrue(c.closure!!.why.contains("turn"))
        val open = chain(extraYawAt = 2, extraYaw = 35.0)
        for (k in 0 until 8) { assertArrayEquals(open.poses()[k].rot, c.poses()[k].rot, 0.0); assertArrayEquals(open.poses()[k].centre, c.poses()[k].centre, 0.0) }
    }

    @Test fun joinedRoomHasTheBoxSize() {
        val c = chain(closeIt = true)
        val res = RoomFinder.find(c.roomInput())
        assertNull(res.error, res.error)
        assertTrue(res.floorFound); assertTrue(res.ceilingFound)
        val k = 2.45 / res.ceilingMinusFloor!!
        assertEquals(units[0], k, 0.01 * units[0])
        val (a, b) = res.sizeMetres(2.45)!!
        assertEquals(4.6, maxOf(a, b), 0.03 * 4.6)
        assertEquals(3.8, minOf(a, b), 0.03 * 3.8)
    }

    @Test fun wireLiesOnTheWalls() {
        val c = chain(closeIt = true)
        val seg = c.wire(step = 6)
        assertTrue("${seg.size / 6} segments", seg.size > 6 * 300)
        val c0 = camToWorld(headings[0], pitch[0]); val o0 = centre(headings[0])
        for (i in seg.indices step 3) {
            val p = PairChain.mulV(c0, doubleArrayOf(seg[i] * units[0], seg[i + 1] * units[0], seg[i + 2] * units[0]))
            val w = DoubleArray(3) { p[it] + o0[it] }
            val off = minOf(minOf(abs(w[0] - xLo), abs(w[0] - xHi)), minOf(abs(w[1] - yLo), abs(w[1] - yHi)), minOf(abs(w[2] - zLo), abs(w[2] - zHi)))
            assertTrue("point $i is ${off} m off the box", off < 0.01)
        }
    }

    @Test fun missingOverlapKeepsThePreviousUnitAndSaysSo() {
        val c = PairChain(H, W)
        c.add(window(0, 1, 1.0))
        val w = window(1, 2, 1.3)
        // photo 1 has almost no usable depth in this window: too few pixels to compare units
        val dep = w.depth.copyOf().also { for (i in 10 until H * W) it[i] = 0f }
        c.add(PairChain.Window(w.a, w.b, w.poseEnc, dep, w.conf, null))
        assertEquals(1, c.warnings.size)
        assertEquals(1.0, c.poses()[2].scale, 1e-12)
    }
}
