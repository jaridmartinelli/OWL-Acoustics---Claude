package com.owlacoustics.domain.vggtscan

import com.owlacoustics.domain.geometry.Polygons
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.trace.ScanBuilder
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

/**
 * Room outline with any number of right-angle corners (rectangles, L-shapes, alcoves) from wall points in plan view.
 *
 * Wall points are already turned so the room's walls run along x and y. Looking out from the camera position, the
 * nearest wall surface in each 1° direction gives a ring of distances (a low percentile, so a stray point behind a
 * door does not count and one point in front of the wall does not either); short gaps are bridged; then method 8's
 * right-angle fitter (ScanBuilder.orthoSegments) splits the ring into walls that alternate between "same x" and
 * "same y", paying a penalty per extra wall so scatter does not create corners but a real jog does.
 */
object RoomOutlineFit {
    const val BINS = 360
    private const val GAP = 10          // directions bridged in a straight line
    private const val MIN_POINTS = 3    // points a direction needs to count

    /** [corners] null when no closed right-angle outline was found; [coveredDirections] of [BINS] had wall points. */
    class Outline(val corners: List<Vec2>?, val coveredDirections: Int)

    /** [x], [y]: wall points (room-aligned plan coordinates); ([cx], [cy]): camera position in the same frame. */
    fun fit(x: DoubleArray, y: DoubleArray, cx: Double, cy: Double): Outline {
        require(x.size == y.size)
        val per = Array(BINS) { ArrayList<Double>() }
        for (i in x.indices) {
            val dx = x[i] - cx; val dy = y[i] - cy
            val a = atan2(dy, dx)
            val b = (((a + PI) / (2 * PI) * BINS).toInt()).coerceIn(0, BINS - 1)
            per[b].add(hypot(dx, dy))
        }
        val raw = DoubleArray(BINS) { b -> per[b].takeIf { it.size >= MIN_POINTS }?.sorted()?.let { it[(it.size * 0.25).toInt()] } ?: 0.0 }
        // median of neighbouring directions removes lone spikes
        val r = DoubleArray(BINS) { b ->
            if (raw[b] == 0.0) 0.0 else (-3..3).map { raw[(b + it + BINS) % BINS] }.filter { it > 0 }.sorted().let { it[it.size / 2] }
        }
        bridgeGaps(r)
        val covered = r.count { it > 0 }
        if (covered < BINS) return Outline(null, covered)   // a closed outline needs every direction; partial views keep the rectangle
        val p = (0 until BINS).map { b -> val a = (b + 0.5) / BINS * 2 * PI - PI; Vec2(cx + cos(a) * r[b], cy + sin(a) * r[b]) }
        val med = r.sorted()[BINS / 2]
        val sigma = (0.03 * med).coerceAtLeast(1e-6)
        val penalty = 20.0; val minRun = 4
        var best: Pair<List<Vec2>, Double>? = null
        for (shift in listOf(0, BINS / 8, BINS / 4)) {
            val q = (0 until BINS).map { p[(it + shift) % BINS] }
            val w = DoubleArray(BINS) { 1.0 }
            var (segs, cost) = ScanBuilder.orthoSegments(q, w, sigma, penalty, minRun) ?: continue
            if (segs.size % 2 == 1 && segs.size >= 3) {
                // the ring was cut inside a wall: join the two halves
                val a = segs.first(); val bSeg = segs.last()
                val idx = (a.i0..a.i1) + (bSeg.i0..bSeg.i1)
                val v = idx.sumOf { if (a.vertical) q[it].x else q[it].y } / idx.size
                segs = listOf(ScanBuilder.OSeg(a.vertical, v, bSeg.i0, a.i1 + BINS)) + segs.subList(1, segs.size - 1)
                cost -= penalty
            }
            if (segs.size < 4 || segs.size % 2 == 1) continue
            val m = segs.size
            val corners = (0 until m).map { ScanBuilder.corner(segs[it], segs[(it + 1) % m]) }
            if (Polygons.firstSelfIntersection(corners) != null) continue
            if (best == null || cost < best.second) best = corners to cost
        }
        val corners = best?.first ?: return Outline(null, covered)
        val far = 2.0 * r.max()
        if (corners.any { hypot(it.x - cx, it.y - cy) > far }) return Outline(null, covered)
        return Outline(corners, covered)
    }

    private fun bridgeGaps(r: DoubleArray) {
        val n = r.size
        if (r.none { it > 0 }) return
        val start = (0 until n).first { r[it] > 0 }
        var k = 0
        while (k < n) {
            val i = (start + k) % n
            if (r[i] > 0) { k++; continue }
            var len = 0
            while (len < n && r[(i + len) % n] == 0.0) len++
            val a = (i - 1 + n) % n; val b = (i + len) % n
            if (len <= GAP) {
                fun pt(bin: Int, d: Double): Vec2 { val ang = (bin + 0.5) / n * 2 * PI - PI; return Vec2(cos(ang) * d, sin(ang) * d) }
                val pa = pt(a, r[a]); val pb = pt(b, r[b])
                for (t in 0 until len) {
                    val f = (t + 1.0) / (len + 1)
                    val q = pa + (pb - pa) * f
                    r[(i + t) % n] = q.length
                }
            }
            k += len
        }
    }
}
