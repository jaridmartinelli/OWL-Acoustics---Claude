package com.owlacoustics.domain.livescan

import kotlin.math.abs
import kotlin.random.Random

/**
 * Turns the AI model's relative depth into depth that fits the phone's own measurements (method 11, U-31).
 *
 * Depth Anything gives relative disparity d (bigger = closer) that is right up to an unknown scale and shift:
 * 1 / z ≈ a·d + b. Each frame finds a and b from depth samples it trusts: ARCore's depth and feature points
 * (where the surface has texture) and, when the floor height is known, the floor seen in the lower part of the
 * picture. A RANSAC search over pairs of samples ignores samples that do not fit (a table on the floor, a
 * wrong ARCore pixel), then a weighted least-squares pass on the agreeing samples gives the final a and b.
 * The fitted depth then covers blank walls too, where ARCore alone has no depth.
 */
object DepthFit {

    /** A depth sample at grid pixel [index]: [z] metres along the camera's optical axis, [weight] trust. */
    class Sample(val index: Int, val z: Double, val weight: Double, val fromFloor: Boolean,
                 /** Grid position scaled to −1..1 across and down the picture. */
                 val x: Double = 0.0, val y: Double = 0.0)

    /**
     * 1 / z = a·d + b + tx·x + ty·y. [tx] and [ty] (a slow tilt across the picture, which relative depth models
     * get wrong) are only fitted when ARCore samples cover all four quarters of the picture; otherwise they are 0.
     */
    class Fit(val a: Double, val b: Double, val inlierWeight: Double, val inliers: Int, val arcoreInliers: Int, val floorInliers: Int,
              val tx: Double = 0.0, val ty: Double = 0.0) {
        /** Depth in metres for disparity [d] at picture position ([x], [y]) in −1..1, or NaN where unusable. */
        fun depth(d: Float, x: Double = 0.0, y: Double = 0.0): Double {
            val inv = a * d + b + tx * x + ty * y
            return if (inv > 1.0 / MAX_Z && inv < 1.0 / MIN_Z) 1.0 / inv else Double.NaN
        }
        val tilted get() = tx != 0.0 || ty != 0.0
    }

    const val MIN_Z = 0.15
    const val MAX_Z = 15.0

    data class Settings(
        val iterations: Int = 160,
        val tolerance: Double = 0.06,      // relative depth error that still counts as agreeing
        val minInliers: Int = 12,
        val minInlierWeight: Double = 4.0,
        val seed: Int = 11,
        val fitTilt: Boolean = true,
        val minPerQuarter: Int = 6,
    )

    fun fit(disparity: FloatArray, samples: List<Sample>, settings: Settings = Settings()): Fit? {
        val s = samples.filter { it.index in disparity.indices && it.z in MIN_Z..MAX_Z && disparity[it.index].isFinite() }
        if (s.size < settings.minInliers) return null
        val rnd = Random(settings.seed)
        val cum = DoubleArray(s.size); var acc = 0.0
        for (i in s.indices) { acc += s[i].weight; cum[i] = acc }
        fun pick(): Int { val r = rnd.nextDouble() * acc; var lo = 0; var hi = s.size - 1
            while (lo < hi) { val m = (lo + hi) / 2; if (cum[m] < r) lo = m + 1 else hi = m }; return lo }
        var dMin = Double.MAX_VALUE; var dMax = -Double.MAX_VALUE
        for (x in s) { val d = disparity[x.index].toDouble(); if (d < dMin) dMin = d; if (d > dMax) dMax = d }
        val minSpread = 0.05 * (dMax - dMin)
        if (dMax - dMin <= 0) return null

        var bestA = 0.0; var bestB = 0.0; var bestW = -1.0
        repeat(settings.iterations) {
            val i = pick(); val j = pick(); if (i == j) return@repeat
            val d1 = disparity[s[i].index].toDouble(); val d2 = disparity[s[j].index].toDouble()
            if (abs(d1 - d2) < minSpread) return@repeat
            val a = (1 / s[i].z - 1 / s[j].z) / (d1 - d2)
            if (a <= 0) return@repeat
            val b = 1 / s[i].z - a * d1
            val w = score(s, disparity, a, b, settings.tolerance)
            if (w > bestW) { bestW = w; bestA = a; bestB = b }
        }
        if (bestW <= 0) return null
        // weighted least squares on inliers, twice (inliers can change after the first pass)
        var a = bestA; var b = bestB
        repeat(2) {
            var sw = 0.0; var sx = 0.0; var sy = 0.0; var sxx = 0.0; var sxy = 0.0
            for (x in s) {
                val d = disparity[x.index].toDouble()
                if (!agrees(d, x.z, a, b, settings.tolerance)) continue
                // weight in inverse-depth space so near and far samples count by their relative error
                val ww = x.weight * x.z * x.z
                val y = 1 / x.z
                sw += ww; sx += ww * d; sy += ww * y; sxx += ww * d * d; sxy += ww * d * y
            }
            val den = sw * sxx - sx * sx
            if (sw <= 0 || abs(den) < 1e-18) return@repeat
            val na = (sw * sxy - sx * sy) / den
            val nb = (sy - na * sx) / sw
            if (na > 0) { a = na; b = nb }
        }
        var tx = 0.0; var ty = 0.0
        if (settings.fitTilt) {
            val q = IntArray(4)
            for (x in s) if (!x.fromFloor && agrees(disparity[x.index].toDouble(), x.z, a, b, settings.tolerance))
                q[(if (x.x >= 0) 1 else 0) + (if (x.y >= 0) 2 else 0)]++
            if (q.all { it >= settings.minPerQuarter }) {
                var p = doubleArrayOf(a, b, 0.0, 0.0)
                repeat(2) {
                    val m = Array(4) { DoubleArray(4) }; val r = DoubleArray(4)
                    for (x in s) {
                        val d = disparity[x.index].toDouble()
                        if (!agrees4(d, x, p, settings.tolerance)) continue
                        val ww = x.weight * x.z * x.z
                        val f = doubleArrayOf(d, 1.0, x.x, x.y)
                        for (i in 0..3) { r[i] += ww * f[i] / x.z; for (j in 0..3) m[i][j] += ww * f[i] * f[j] }
                    }
                    val sol = solve4(m, r)
                    if (sol != null && sol[0] > 0) p = sol
                }
                if (p[0] > 0 && (p[2] != 0.0 || p[3] != 0.0)) { a = p[0]; b = p[1]; tx = p[2]; ty = p[3] }
            }
        }
        val pf = doubleArrayOf(a, b, tx, ty)
        var inl = 0; var inW = 0.0; var ar = 0; var fl = 0
        for (x in s) if (agrees4(disparity[x.index].toDouble(), x, pf, settings.tolerance)) {
            inl++; inW += x.weight; if (x.fromFloor) fl++ else ar++
        }
        if (inl < settings.minInliers || inW < settings.minInlierWeight) return null
        return Fit(a, b, inW, inl, ar, fl, tx, ty)
    }

    private fun agrees4(d: Double, x: Sample, p: DoubleArray, tol: Double): Boolean {
        val inv = p[0] * d + p[1] + p[2] * x.x + p[3] * x.y
        if (inv <= 0) return false
        return abs(1 / inv - x.z) <= tol * x.z
    }

    /** Gaussian elimination with partial pivoting; null when singular. */
    private fun solve4(m: Array<DoubleArray>, r: DoubleArray): DoubleArray? {
        val n = 4
        val a = Array(n) { i -> DoubleArray(n + 1) { j -> if (j < n) m[i][j] else r[i] } }
        for (c in 0 until n) {
            val piv = (c until n).maxBy { abs(a[it][c]) }
            if (abs(a[piv][c]) < 1e-15) return null
            val t = a[c]; a[c] = a[piv]; a[piv] = t
            for (i in 0 until n) if (i != c) {
                val f = a[i][c] / a[c][c]
                for (j in c..n) a[i][j] -= f * a[c][j]
            }
        }
        return DoubleArray(n) { a[it][n] / a[it][it] }
    }

    private fun agrees(d: Double, z: Double, a: Double, b: Double, tol: Double): Boolean {
        val inv = a * d + b
        if (inv <= 0) return false
        return abs(1 / inv - z) <= tol * z
    }

    private fun score(s: List<Sample>, disp: FloatArray, a: Double, b: Double, tol: Double): Double {
        var w = 0.0
        for (x in s) if (agrees(disp[x.index].toDouble(), x.z, a, b, tol)) w += x.weight
        return w
    }
}
