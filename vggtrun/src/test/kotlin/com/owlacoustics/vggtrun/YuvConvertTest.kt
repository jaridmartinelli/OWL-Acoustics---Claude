package com.owlacoustics.vggtrun

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class YuvConvertTest {
    /** 8 × 6 sensor picture, grey except a red 2 × 2 block at the top-left; U/V interleaved (pixel stride 2) like most phones. */
    private fun picture(): YuvConvert.Upright = picture(90)
    private fun picture(rot: Int): YuvConvert.Upright {
        val w = 8; val h = 6
        val y = ByteArray(w * h) { 128.toByte() }
        val uvRow = w; val uv = ByteArray(uvRow * h / 2) { 128.toByte() }
        // red ≈ Y 76, U 85, V 255 (full-range BT.601)
        for (r in 0 until 2) for (c in 0 until 2) y[r * w + c] = 76.toByte()
        uv[0] = 85.toByte(); uv[1] = 255.toByte()          // block (0,0): U at 0, V at 1 (interleaved, V = U + 1)
        val u = uv.copyOf(); val v = uv.copyOfRange(1, uv.size) + byteArrayOf(128.toByte())
        return YuvConvert.upright(y, w, u, v, uvRow, 2, w, h, rot)
    }
    private fun isRed(p: Int) = (p shr 16 and 255) > 200 && (p shr 8 and 255) < 60 && (p and 255) < 60
    private fun isGrey(p: Int) = (p shr 16 and 255) in 120..136 && (p shr 8 and 255) in 120..136

    @Test fun turnsClockwiseLikeTheBackCamera() {
        val up = picture(90)
        assertEquals(6, up.w); assertEquals(8, up.h)
        assertTrue("top-right red", isRed(up.rgb[0 * up.w + (up.w - 1)]))
        assertTrue("top-left grey", isGrey(up.rgb[0]))
    }

    @Test fun noTurnKeepsTheCorner() {
        val up = picture(0)
        assertTrue(isRed(up.rgb[0])); assertTrue(isGrey(up.rgb[up.w - 1]))
    }
}
