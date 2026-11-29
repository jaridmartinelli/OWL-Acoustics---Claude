package com.owlacoustics.domain.vggtscan

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * Synthetic room in VGGT-style coordinates: y points down (image down), unknown scale, walls turned 23°.
 * Room 4.20 × 3.60 m, ceiling 2.44 m, a 0.8 m high cabinet against one wall, 0.5 cm noise.
 * These tests check the geometry code only; they say nothing about VGGT's own accuracy.
 */
class RoomFinderTest {
    private val L = 4.20; private val W = 3.60; private val H = 2.44
    private val unitsPerMetre = 0.37
    private val turn = Math.toRadians(23.0)

    private fun room(withCeiling: Boolean = true, seed: Int = 1): RoomFinder.Input {
        val r = Random(seed)
        val pts = ArrayList<Double>(); val conf = ArrayList<Float>()
        fun add(xm: Double, hm: Double, zm: Double) { // metres: x,z horizontal (room frame), h height above floor
            val n = { (r.nextDouble() - 0.5) * 0.01 }
            val x = xm + n(); val z = zm + n(); val hh = hm + n()
            val xr = cos(turn) * x - sin(turn) * z; val zr = sin(turn) * x + cos(turn) * z
            // model: y down, camera height 1.5 m is y = 0
            pts += xr * unitsPerMetre; pts += (1.5 - hh) * unitsPerMetre; pts += zr * unitsPerMetre
            conf += (1f + r.nextFloat())
        }
        val x0 = -L * 0.45; val z0 = -W * 0.55
        repeat(60000) { val t = r.nextDouble(); val hh = r.nextDouble() * H
            when (r.nextInt(4)) { 0 -> add(x0 + t * L, hh, z0); 1 -> add(x0 + t * L, hh, z0 + W)
                2 -> add(x0, hh, z0 + t * W); else -> add(x0 + L, hh, z0 + t * W) } }
        repeat(40000) { add(x0 + r.nextDouble() * L, 0.0, z0 + r.nextDouble() * W) }
        if (withCeiling) repeat(30000) { add(x0 + r.nextDouble() * L, H, z0 + r.nextDouble() * W) }
        // cabinet 1.2 × 0.5 × 0.8 m against the first wall
        repeat(8000) { add(x0 + 0.5 + r.nextDouble() * 1.2, 0.8, z0 + r.nextDouble() * 0.5) }
        repeat(6000) { add(x0 + 0.5 + r.nextDouble() * 1.2, r.nextDouble() * 0.8, z0 + 0.5) }
        // low-confidence junk
        repeat(20000) { pts += (r.nextDouble() - 0.5) * 3; pts += (r.nextDouble() - 0.5) * 3; pts += (r.nextDouble() - 0.5) * 3; conf += 0.1f }
        val S = 8
        val centres = DoubleArray(S * 3) { i -> if (i % 3 == 0) 0.05 * (i / 3) * unitsPerMetre else 0.0 }
        val down = DoubleArray(S * 3) { i -> when (i % 3) { 1 -> 1.0; else -> 0.02 } }
        return RoomFinder.Input(FloatArray(pts.size) { pts[it].toFloat() }, conf.toFloatArray(), centres, down)
    }

    @Test fun typedCeilingGivesRoomSize() {
        val res = RoomFinder.find(room())
        assertNull(res.error, res.error)
        assertTrue(res.floorFound); assertTrue(res.ceilingFound)
        val (a, b) = res.sizeMetres(H)!!
        val long = maxOf(a, b); val short = minOf(a, b)
        assertEquals(L, long, 0.02 * L)
        assertEquals(W, short, 0.02 * W)
        assertEquals(RoomFinder.Basis.TYPED_CEILING, res.basis())
    }

    @Test fun wrongTypedCeilingScalesEverything() {
        val res = RoomFinder.find(room())
        val (a8, _) = res.sizeMetres(H)!!
        val (a9, _) = res.sizeMetres(H * 1.1)!!
        assertEquals(1.1, a9 / a8, 1e-9)
    }

    @Test fun noCeilingMeansNoSizeAndNoGuess() {
        val res = RoomFinder.find(room(withCeiling = false))
        assertFalse(res.ceilingFound)
        assertNull(res.sizeMetres(H))
        assertEquals(RoomFinder.Basis.NONE, res.basis())
    }

    @Test fun sameInputSameAnswer() {
        val a = RoomFinder.find(room()); val b = RoomFinder.find(room())
        assertEquals(a.lengthX!!, b.lengthX!!, 0.0); assertEquals(a.lengthY!!, b.lengthY!!, 0.0)
    }

    @Test fun eigenvectorOfFlatPatchIsItsNormal() {
        // points spread in x and z only → normal along y
        val c = doubleArrayOf(4.0, 0.0, 0.1, 0.0, 1e-4, 0.0, 0.1, 0.0, 3.0)
        val n = RoomFinder.smallestEigenvector(c)
        assertTrue(abs(n[1]) > 0.999)
    }
}
