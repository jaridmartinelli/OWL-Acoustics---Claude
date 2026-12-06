package com.owlacoustics.domain.vggtscan

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AutoCaptureTest {
    /** A person turning: [rate] °/s between stops; stops every [stopEvery]° for a moment. */
    private fun turn(a: AutoCapture, from: Double, to: Double, dir: Double = 1.0, rate: Double = 30.0, stopEvery: Double = 15.0): List<Double> {
        val taken = ArrayList<Double>()
        var h = from
        while ((to - h) * dir > 0) {
            // moving: too fast for a sharp photo
            repeat(5) { h += dir * 1.0; if (a.offer(h, rate)) taken += h }
            // a short pause every so often
            if (((h - from) * dir) % stopEvery < 5.0) repeat(3) { if (a.offer(h, 3.0)) taken += h }
        }
        return taken
    }

    @Test fun eightSharpPhotosAboutFortyFiveDegreesApart() {
        val a = AutoCapture()
        assertTrue(a.offer(10.0, 2.0))                    // first photo as soon as the phone is still
        turn(a, 10.0, 10.0 + 400.0)
        assertTrue(a.done)
        assertEquals(8, a.taken.size)
        val gaps = a.taken.zipWithNext { x, y -> ((y - x) % 360 + 360) % 360 }
        gaps.forEach { assertTrue("gap $it", it in 45.0..62.0) }
    }

    @Test fun neverTakesAPhotoWhileTurningFast() {
        val a = AutoCapture()
        var h = 0.0
        repeat(720) { h += 1.0; assertFalse(a.offer(h, 40.0)) }
        assertTrue(a.taken.isEmpty())
    }

    @Test fun worksTurningLeftAndAcrossZero() {
        val a = AutoCapture()
        assertTrue(a.offer(20.0, 1.0))
        turn(a, 20.0, 20.0 - 400.0, dir = -1.0)
        assertEquals(8, a.taken.size)
    }

    @Test fun droppedPhotoIsRetakenAtTheNextSteadyFrame() {
        val a = AutoCapture()
        assertTrue(a.offer(0.0, 1.0)); a.dropLast()          // first picture unreadable
        assertTrue(a.taken.isEmpty())
        assertTrue(a.offer(5.0, 1.0))                        // retaken as the new first photo
        var h = 5.0
        repeat(46) { h += 1.0; a.offer(h, 30.0) }
        assertTrue(a.offer(h, 2.0)); a.dropLast()            // second picture unreadable
        assertEquals(1, a.taken.size)
        h += 1.0; assertFalse(a.offer(h, 30.0))              // still moving fast: not yet
        assertTrue(a.offer(h, 2.0))                          // next steady frame takes it
        assertEquals(2, a.taken.size)
    }

    @Test fun smallWobbleBackDoesNotCountTwice() {
        val a = AutoCapture()
        a.offer(0.0, 1.0)
        // forward 50°, back 20°, forward again: only one photo for the first 45° step until 90° is reached
        var h = 0.0
        repeat(50) { h += 1.0; a.offer(h, 30.0) }; a.offer(h, 2.0)
        assertEquals(2, a.taken.size)
        repeat(20) { h -= 1.0; a.offer(h, 30.0) }; a.offer(h, 2.0)
        assertEquals(2, a.taken.size)
        repeat(30) { h += 1.0; a.offer(h, 30.0) }; a.offer(h, 2.0)
        assertEquals(2, a.taken.size)                     // at 60°: next photo waits for 90°
        repeat(31) { h += 1.0; a.offer(h, 30.0) }; a.offer(h, 2.0)
        assertEquals(3, a.taken.size)
    }
}
