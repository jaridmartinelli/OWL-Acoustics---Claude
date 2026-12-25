package com.owlacoustics.capturelab.live

import com.owlacoustics.vggtrun.YuvConvert
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * The bridge from an ARCore frame to method 11's grid: the turn of the picture, the rays, ARCore's depth and
 * feature points must all land on the same grid cell. Plain JVM; no ARCore.
 */
class FrameGrabTest {

    @Test fun gridTurnMatchesThePictureTurn() {
        for (rot in listOf(0, 90, 180, 270)) {
            val w = 64; val h = 48
            val y = ByteArray(w * h); val u = ByteArray(w * h / 2) { 128.toByte() }; val v = ByteArray(w * h / 2) { 128.toByte() }
            val col = 9; val row = 5
            y[row * w + col] = 255.toByte()
            val up = YuvConvert.upright(y, w, u, v, w, 2, w, h, rot)
            val map = GridMap(w, h, rot, 16, 12)
            assertEquals(up.w, map.uw); assertEquals(up.h, map.uh)
            val (ux, uy) = map.upright(col.toDouble(), row.toDouble())
            assertEquals("rot $rot", 255, up.rgb[uy.toInt() * up.w + ux.toInt()] and 255)
            val (c2, r2) = map.sensor(ux, uy)
            assertEquals(col.toDouble(), c2, 1e-9); assertEquals(row.toDouble(), r2, 1e-9)
        }
    }

    /** A pose turned 30° about the vertical and moved; a world point must come back to itself through anchor → ray. */
    @Test fun featurePointRoundTrip() {
        val a = Math.toRadians(30.0)
        // column-major pose: rotation about y, then translation (1, 1.4, -2)
        val m = floatArrayOf(cos(a).toFloat(), 0f, -sin(a).toFloat(), 0f, 0f, 1f, 0f, 0f, sin(a).toFloat(), 0f, cos(a).toFloat(), 0f, 1f, 1.4f, -2f, 1f)
        val w = 640; val h = 480
        val intr = doubleArrayOf(500.0, 500.0, 320.0, 240.0)
        val map = GridMap(w, h, 90, 252, 336)
        // a world point 3 m in front of the camera, a little right and down
        val camPt = doubleArrayOf(0.4, -0.3, -3.0)
        val world = FloatArray(4)
        for (i in 0..2) world[i] = (m[i] * camPt[0] + m[4 + i] * camPt[1] + m[8 + i] * camPt[2] + m[12 + i]).toFloat()
        world[3] = 0.9f
        val g = Grab(arrayOf(ByteArray(0), ByteArray(0), ByteArray(0)), w, w, 2, w, h, intr, m, null, null, 0, 0, world, null, 0L)
        val an = FrameBuild.anchors(g, map)
        assertEquals(1, an.size)
        val rays = FrameBuild.rays(g, map)
        val i = 3 * (an[0].gy * map.gw + an[0].gx)
        val p = DoubleArray(3) { k -> m[12 + k] + an[0].z * rays[i + k] }
        val err = sqrt((0..2).sumOf { k -> (p[k] - world[k]) * (p[k] - world[k]) })
        // one grid cell at 3 m is about 2.5 cm on this lens
        assertTrue("round trip error $err m", err < 0.05)
        assertEquals(3.0, an[0].z, 1e-6)
    }

    @Test fun rawDepthLandsOnTheGrid() {
        val w = 640; val h = 480; val dw = 160; val dh = 120
        val mm = ShortArray(dw * dh) { 2500.toShort() }
        val conf = ByteArray(dw * dh) { 200.toByte() }
        val m = floatArrayOf(1f, 0f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 0f, 1f)
        val g = Grab(arrayOf(ByteArray(0), ByteArray(0), ByteArray(0)), w, w, 2, w, h, doubleArrayOf(500.0, 500.0, 320.0, 240.0), m, mm, conf, dw, dh, null, null, 0L)
        val map = GridMap(w, h, 90, 252, 336)
        val (z, c) = assertNotNullAnd(FrameBuild.arDepth(g, map))
        val filled = z.count { !it.isNaN() }
        assertTrue("filled $filled", filled > 15000)       // 19 200 depth pixels onto 84 672 cells
        assertEquals(2.5f, z.first { !it.isNaN() }, 1e-6f)
        assertTrue(abs(c.max() - 200 / 255f) < 1e-6)
        // the centre ray of an unturned camera looks straight ahead (−z)
        val rays = FrameBuild.rays(g, map)
        val ci = 3 * ((map.gh / 2) * map.gw + map.gw / 2)
        assertEquals(-1.0, rays[ci + 2].toDouble(), 1e-9)
        assertTrue(abs(rays[ci]) < 0.02 && abs(rays[ci + 1]) < 0.02)
    }

    private fun <T> assertNotNullAnd(v: T?): T { assertNotNull(v); return v!! }
}
