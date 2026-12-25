package com.owlacoustics.domain.vggtscan

import kotlin.math.sqrt

/**
 * Real size from a second source of camera positions (e.g. ARCore, which tracks the phone in metres): the same
 * photos' camera centres from VGGT (model units) and from the tracker (metres) differ by a rotation, a shift and one
 * scale. The scale is the ratio of their spreads about their own centres, which needs no rotation fit.
 * Turning on the spot moves the phone only ~0.3 m, so the check is reported only when the tracker saw at least
 * [minSpreadM] of movement, and it is a cross-check, not a replacement for a typed ceiling height.
 */
object ScaleCheck {
    class Result(val metresPerUnit: Double, val spreadM: Double)

    fun fromPositions(model: List<DoubleArray>, metric: List<DoubleArray>, minSpreadM: Double = 0.10): Result? {
        require(model.size == metric.size)
        if (model.size < 3) return null
        fun spread(p: List<DoubleArray>): Double {
            val c = DoubleArray(3); p.forEach { for (k in 0..2) c[k] += it[k] / p.size }
            return sqrt(p.sumOf { q -> (0..2).sumOf { (q[it] - c[it]) * (q[it] - c[it]) } } / p.size)
        }
        val sm = spread(model); val sr = spread(metric)
        if (sr < minSpreadM || sm <= 0.0) return null
        return Result(sr / sm, sr)
    }
}
