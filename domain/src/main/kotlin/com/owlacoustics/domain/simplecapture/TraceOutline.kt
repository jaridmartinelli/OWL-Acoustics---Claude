package com.owlacoustics.domain.simplecapture

import com.owlacoustics.domain.geometry.Polygons
import com.owlacoustics.domain.geometry.Vec2
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.round
import kotlin.math.sin
import kotlin.math.sqrt

/** A straight wall line in plan: through [p], along unit [u], pointing the way it was traced. */
class Line2(val p: Vec2, val u: Vec2) {
    fun at(t: Double) = p + u * t
    fun param(q: Vec2) = (q - p) dot u
    fun project(q: Vec2) = at(param(q))
    fun distance(q: Vec2) = abs((q - p) cross u)
    fun intersect(o: Line2): Vec2? {
        val d = u cross o.u
        if (abs(d) < 1e-9) return null
        return at(((o.p - p) cross o.u) / d)
    }
    /** Angle between the two lines, 0–90°. */
    fun angleDeg(o: Line2): Double { val c = abs(u dot o.u).coerceAtMost(1.0); return Math.toDegrees(acos(c)) }
}

/** One traced wall after fitting: its line and how far along it the trace went ([t0] first point, [t1] last). */
class Fit(val line: Line2, val t0: Double, val t1: Double, val points: List<Vec2>, val inliers: Int, val rmsM: Double) {
    val start get() = line.at(t0)
    val end get() = line.at(t1)
    val span get() = t1 - t0
}

object LineFit {
    const val MIN_SPAN_M = 0.15

    /**
     * Straight line through traced points, robust to a stretch that went wrong (the dot slid onto a bed edge, a
     * dresser front): the line most points agree with wins, so up to just under half the trace can be off the wall. Points keep their trace order,
     * so the line points the way it was traced. Null when the trace is shorter than [MIN_SPAN_M].
     */
    fun fit(points: List<Vec2>, trimFactor: Double = 2.5): Fit? {
        if (points.size < 2) return null
        var line = pca(points) ?: return null
        var keep = points
        if (points.size >= 6) {
            // the line most points agree with: tried through pairs of evenly spread points
            val idx = (0 until CANDIDATES).map { it * (points.size - 1) / (CANDIDATES - 1) }.distinct()
            var bestN = 0; var bestRms = Double.MAX_VALUE; var best: Line2? = null
            for (i in idx.indices) for (j in i + 1 until idx.size) {
                val a = points[idx[i]]; val b = points[idx[j]]
                if (a.distanceTo(b) < MIN_SPAN_M / 2) continue
                val l = Line2(a, (b - a).normalized())
                var n = 0; var ss = 0.0
                for (q in points) { val d = l.distance(q); if (d <= AGREE_M) { n++; ss += d * d } }
                val rms = ss / n.coerceAtLeast(1)
                if (n > bestN || (n == bestN && rms < bestRms)) { bestN = n; bestRms = rms; best = l }
            }
            if (best != null && bestN >= 2) {
                keep = points.filter { best.distance(it) <= AGREE_M }
                line = pca(keep) ?: best
                // settle: take the points near the refined line, refit once more
                val res = keep.map { line.distance(it) }
                val rms0 = sqrt(res.sumOf { it * it } / res.size)
                val k2 = points.filter { line.distance(it) <= maxOf(0.025, trimFactor * rms0) }
                if (k2.size >= 2) { keep = k2; line = pca(keep) ?: line }
            }
        }
        // point the way it was traced
        if (line.param(points.last()) < line.param(points.first())) line = Line2(line.p, -line.u)
        val ts = keep.map { line.param(it) }
        val t0 = ts.min(); val t1 = ts.max()
        if (t1 - t0 < MIN_SPAN_M) return null
        val rms = sqrt(keep.sumOf { line.distance(it).let { d -> d * d } } / keep.size)
        return Fit(line, t0, t1, points, keep.size, rms)
    }

    private const val CANDIDATES = 24
    /** Points within this of a line agree with it (hand shake on the phone is about 1–2 cm on the floor). */
    private const val AGREE_M = 0.04

    private fun pca(pts: List<Vec2>): Line2? {
        if (pts.size < 2) return null
        val mx = pts.sumOf { it.x } / pts.size; val my = pts.sumOf { it.y } / pts.size
        var sxx = 0.0; var syy = 0.0; var sxy = 0.0
        for (q in pts) { val dx = q.x - mx; val dy = q.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy }
        if (sxx + syy < 1e-10) return null
        val a = 0.5 * atan2(2 * sxy, sxx - syy)
        return Line2(Vec2(mx, my), Vec2(cos(a), sin(a)))
    }
}

/**
 * Methods 12 and 13: turns the traced walls into the room's corners. Each wall is the line through what was traced
 * along it, and each corner is where two neighbouring walls cross, so a corner never has to be seen or aimed at
 * (bed in the middle of the owner's room, Dec 26; corners behind the TV and dresser). The trace may start anywhere
 * along a wall; coming back onto that wall closes the room.
 */
object TraceOutline {
    class Settings(
        /** Turn walls within this many degrees of square with the longest wall to exactly square; 0 = never. */
        val squareDeg: Double = 6.0,
        /** Two traced pieces closer than this in angle are the same direction (one wall, or a step in it). */
        val sameDeg: Double = 12.0,
        /** Same direction and within this offset: one wall traced in two goes. */
        val sameOffsetM: Double = 0.08,
        val trimFactor: Double = 2.5,
    )

    class Result(
        /** Corners in order: the closed outline, or the open chain from the first traced point to the last. */
        val corners: List<Vec2>,
        val closed: Boolean,
        val walls: List<Fit>,
        /** Where the wall being traced now will probably meet the one before it, and (when 2+ walls are done) the first wall. */
        val ghostCorners: List<Vec2> = emptyList(),
        val problems: List<String> = emptyList(),
    )

    val EMPTY = Result(emptyList(), false, emptyList())

    /** [liveLast]: the last segment is still being traced, so the corner before it is a guess (a ghost). */
    fun build(segments: List<List<Vec2>>, closed: Boolean, s: Settings = Settings(), liveLast: Boolean = false): Result {
        var fits = segments.mapNotNull { LineFit.fit(it, s.trimFactor) }
        fits = merge(fits, closed, s)
        fits = square(fits, s)
        val problems = ArrayList<String>()
        if (fits.isEmpty()) return EMPTY
        if (closed && fits.size < 3) {
            problems += "A room needs at least 3 walls; ${fits.size} were traced."
            return Result(chain(fits, s), false, fits, problems = problems)
        }
        if (!closed) return Result(chain(fits, s), false, fits, ghosts(fits, liveLast, s), problems)
        val corners = ArrayList<Vec2>()
        for (i in fits.indices) corners += join(fits[(i + fits.size - 1) % fits.size], fits[i], s)
        val tidy = dedupe(corners)
        if (tidy.size >= 3 && Polygons.firstSelfIntersection(tidy) != null) problems += "The outline crosses itself. Undo the last wall and trace it again."
        return Result(tidy, true, fits, problems = problems)
    }

    /** Corners between neighbouring walls; jogs (same direction, offset) get two corners. */
    private fun join(a: Fit, b: Fit, s: Settings): List<Vec2> {
        if (a.line.angleDeg(b.line) >= s.sameDeg) {
            val x = a.line.intersect(b.line)
            // a nearly parallel pair can cross far away; then treat it as a step in the wall
            if (x != null && (x.distanceTo(a.end) < FAR_M || x.distanceTo(b.start) < FAR_M)) return listOf(x)
        }
        val m = (a.end + b.start) / 2.0
        return listOf(a.line.project(m), b.line.project(m))
    }

    private fun chain(fits: List<Fit>, s: Settings): List<Vec2> {
        val out = ArrayList<Vec2>()
        out += fits.first().start
        for (i in 1 until fits.size) out += join(fits[i - 1], fits[i], s)
        out += fits.last().end
        return dedupe(out)
    }

    private fun ghosts(fits: List<Fit>, liveLast: Boolean, s: Settings): List<Vec2> {
        if (fits.size < 2 || !liveLast) return emptyList()
        val g = ArrayList<Vec2>()
        val cur = fits.last()
        // the corner behind: where the wall being traced meets the last finished one (may be hidden behind furniture)
        g += join(fits[fits.size - 2], cur, s)
        // the corner ahead, where the wall being traced will meet the first wall (closing the room)
        if (fits.size >= 3) cur.line.intersect(fits.first().line)?.takeIf { it.distanceTo(cur.end) < FAR_M && cur.line.param(it) > cur.t0 }?.let { g += it }
        return g
    }

    private fun merge(fits: List<Fit>, closed: Boolean, s: Settings): List<Fit> {
        val out = fits.toMutableList()
        var changed = true
        while (changed && out.size >= 2) {
            changed = false
            val n = out.size
            for (i in 0 until (if (closed) n else n - 1)) {
                val a = out[i]; val b = out[(i + 1) % n]
                if (a === b) break
                if (a.line.angleDeg(b.line) < s.sameDeg && a.line.distance(b.line.at((b.t0 + b.t1) / 2)) < s.sameOffsetM &&
                    b.line.distance(a.line.at((a.t0 + a.t1) / 2)) < s.sameOffsetM) {
                    val joined = LineFit.fit(a.points + b.points, s.trimFactor) ?: continue
                    if (i + 1 < n) { out[i] = joined; out.removeAt(i + 1) }
                    else { out[0] = LineFit.fit(a.points + out[0].points, s.trimFactor) ?: joined; out.removeAt(n - 1) }
                    changed = true; break
                }
            }
        }
        return out
    }

    private fun square(fits: List<Fit>, s: Settings): List<Fit> {
        if (s.squareDeg <= 0 || fits.size < 2) return fits
        val ref = fits.maxBy { it.span }
        val refA = atan2(ref.line.u.y, ref.line.u.x)
        return fits.map { f ->
            val a = atan2(f.line.u.y, f.line.u.x)
            val k = round((a - refA) / (PI / 2))
            val off = a - refA - k * (PI / 2)
            if (abs(off) > Math.toRadians(s.squareDeg)) f else {
                val mid = f.line.at((f.t0 + f.t1) / 2)
                val nu = f.line.u.rotated(-off)
                val nl = Line2(mid, nu)
                Fit(nl, nl.param(f.start), nl.param(f.end), f.points, f.inliers, f.rmsM)
            }
        }
    }

    private fun dedupe(p: List<Vec2>): List<Vec2> {
        val out = ArrayList<Vec2>()
        for (q in p) if (out.isEmpty() || out.last().distanceTo(q) > 0.02) out += q
        if (out.size > 2 && out.first().distanceTo(out.last()) <= 0.02) out.removeAt(out.size - 1)
        return out
    }

    private const val FAR_M = 6.0
}
