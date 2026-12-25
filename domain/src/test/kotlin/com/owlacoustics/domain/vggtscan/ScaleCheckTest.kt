package com.owlacoustics.domain.vggtscan

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import kotlin.math.cos
import kotlin.math.sin

class ScaleCheckTest {
    /** Phone on a 0.3 m circle around the person (metres); VGGT sees the same turned, shifted and at 0.37 units/m. */
    private fun circle(r: Double) = (0 until 8).map { i -> val a = i * Math.PI / 4; doubleArrayOf(r * cos(a), 0.02 * i, r * sin(a)) }

    @Test fun recoversScaleThroughRotationAndShift() {
        val metric = circle(0.3)
        val t = Math.toRadians(40.0)
        val model = metric.map { p -> doubleArrayOf(0.37 * (cos(t) * p[0] - sin(t) * p[2]) + 5, 0.37 * p[1] - 2, 0.37 * (sin(t) * p[0] + cos(t) * p[2])) }
        val r = ScaleCheck.fromPositions(model, metric)!!
        assertEquals(1 / 0.37, r.metresPerUnit, 1e-9)
    }

    @Test fun refusesWhenThePhoneHardlyMoved() {
        assertNull(ScaleCheck.fromPositions(circle(0.02), circle(0.02)))
    }
}
