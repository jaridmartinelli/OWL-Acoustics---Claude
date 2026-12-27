package com.owlacoustics.domain.simplecapture

import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.roundToInt

/** Sticky targeting (owner, Dec 27): how hard the dot is pulled onto the floor or ceiling line it is aimed near. */
enum class Sticky(val label: String, /** search reach, as a share of the picture's short side */ val reach: Double, /** weakest edge that counts, in grey levels per pixel */ val minEdge: Double) {
    OFF("Off", 0.0, 0.0),
    NORMAL("Normal", 0.035, 9.0),
    STRONG("Strong", 0.09, 5.0),
}

/**
 * Finds the boundary the person probably meant: the strongest change in brightness (floor to wall, wall to ceiling)
 * along a short line through the dot, across the line being traced. Nearer edges win ties, so with Strong the dot
 * can still choose the edge it is on rather than one farther off. Plain Kotlin over a brightness lookup, so it is
 * tested on made-up pictures; on the phone the lookup reads the camera's grey (Y) picture.
 */
object EdgeSnap {
    class Hit(val x: Double, val y: Double, val offsetPx: Double, val strength: Double)

    /**
     * [luma] (x, y) → 0–255 or null outside the picture; ([x], [y]) is the dot in picture pixels; ([dx], [dy]) is the
     * direction to search along (across the traced line), any length. [shortSide] is the picture's short side.
     */
    fun find(luma: (Int, Int) -> Int?, x: Double, y: Double, dx: Double, dy: Double, shortSide: Int, level: Sticky): Hit? {
        if (level == Sticky.OFF) return null
        val l = hypot(dx, dy); if (l < 1e-9) return null
        val ux = dx / l; val uy = dy / l
        val reach = (shortSide * level.reach).roundToInt().coerceAtLeast(4)
        // brightness along the search line, each sample averaged with its two neighbours across it (less noise)
        val n = 2 * reach + 1
        val v = DoubleArray(n) { Double.NaN }
        for (i in 0 until n) {
            val o = i - reach
            var s = 0.0; var c = 0
            for (k in -2..2) {
                val px = (x + ux * o - uy * k).roundToInt(); val py = (y + uy * o + ux * k).roundToInt()
                luma(px, py)?.let { s += it; c++ }
            }
            if (c > 0) v[i] = s / c
        }
        // edge strength between sample i and i+1, from two samples each side (less noise, one clear peak per step)
        fun g(i: Int): Double {
            if (i < 1 || i + 2 >= n) return 0.0
            val a = v[i - 1] + v[i]; val b = v[i + 1] + v[i + 2]
            return if (a.isNaN() || b.isNaN()) 0.0 else abs(b - a) / 2.0
        }
        var best: Hit? = null; var bestScore = 0.0
        for (i in 1 until n - 2) {
            val gi = g(i)
            if (gi < level.minEdge || gi < g(i - 1) || gi < g(i + 1)) continue
            val o = i - reach + 0.5
            val score = gi * (1.0 - 0.5 * abs(o) / reach)
            if (score > bestScore) { bestScore = score; best = Hit(x + ux * o, y + uy * o, o, gi) }
        }
        return best
    }
}
