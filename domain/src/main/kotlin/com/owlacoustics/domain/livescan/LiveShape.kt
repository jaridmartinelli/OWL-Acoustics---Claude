package com.owlacoustics.domain.livescan

import com.owlacoustics.domain.geometry.Polygons
import com.owlacoustics.domain.geometry.Vec2
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * One camera frame for method 11 (live shape, U-31), already in world coordinates (ARCore world: metres, y up).
 *
 * The frame is a grid of [w] × [h] pixels. [dirs] holds, per pixel, the world direction of its ray scaled so the
 * part along the camera's optical axis is 1, so a pixel at depth z (along the optical axis, the way ARCore and the
 * AI model report depth) sits at [centre] + z · dir.
 */
class ShapeFrame(
    val w: Int,
    val h: Int,
    val centre: DoubleArray,
    val dirs: FloatArray,
    /** Depth Anything relative disparity per pixel (bigger = closer), or null when the model did not run. */
    val disparity: FloatArray? = null,
    /** ARCore depth (metres along the optical axis) per pixel, NaN where ARCore has none. */
    val arDepth: FloatArray? = null,
    /** ARCore depth confidence 0..1 per pixel, same layout as [arDepth]; null = 1 everywhere. */
    val arConfidence: FloatArray? = null,
    /** Extra depth samples (ARCore feature points) at grid positions. */
    val anchors: List<Anchor> = emptyList(),
    /** Floor height in world y from ARCore's floor plane, when ARCore has one. */
    val floorHintY: Double? = null,
) {
    init {
        require(centre.size == 3 && dirs.size == 3 * w * h)
        require(disparity == null || disparity.size == w * h)
        require(arDepth == null || arDepth.size == w * h)
    }
}

class Anchor(val gx: Int, val gy: Int, val z: Double, val weight: Double)

/** Which depth the last frame used. */
enum class DepthSource { ARCORE_AND_AI, AI_WITH_FLOOR, ARCORE_ONLY, NONE }

class FrameInfo(val source: DepthSource, val fitSamples: Int, val arcoreAgreeing: Int, val floorAgreeing: Int, val points: Int)

/**
 * The room's shape as found so far. Plan coordinates are world (x, z). [outline] is the closed floor outline
 * (corners in order) when every direction around the person has a wall; otherwise [chains] holds the walls
 * found so far as open runs of corners. Sizes are ARCore's metres, but method 11 shows shape only (U-31).
 */
class LiveRoom(
    val floorY: Double?,
    val ceilingY: Double?,
    val outline: List<Vec2>,
    val chains: List<List<Vec2>>,
    val closed: Boolean,
    /** Directions (of 360, seen from [centre]) where a wall was found. */
    val coveredDirections: Int,
    val centre: Vec2?,
    val wallCount: Int,
) {
    val wallTopY: Double? get() = ceilingY ?: floorY?.plus(DEFAULT_WALL_HEIGHT)
    companion object {
        const val DEFAULT_WALL_HEIGHT = 2.44
        val EMPTY = LiveRoom(null, null, emptyList(), emptyList(), false, 0, null, 0)
    }
}

/**
 * Builds the room's floor, walls and ceiling from live frames, with no taps (method 11, U-17, U-18, U-31).
 *
 * Per frame: depth for every pixel (the AI depth fitted to ARCore's depth and the floor, see [DepthFit]; or
 * ARCore's depth alone as a test switch), then a point and a surface direction for every few pixels. Level
 * surfaces facing up below the camera vote for the floor height, level surfaces facing down above it for the
 * ceiling. Upright surfaces vote into a plan map (5 cm cells, 25 cm height slabs) with their facing direction.
 *
 * The room is then read from all votes so far: wall directions are the peaks of the facing directions (near
 * right angles to the main direction are squared to it, a switch), walls are the peaks of position along each
 * direction, and only the height band from 1 m above the floor to just under the ceiling counts, so furniture
 * standing on the floor does not become a wall. Looking out from the middle of where the phone has been, the
 * nearest wall in each 1° direction gives the order of the walls; neighbouring walls meet at a corner. The
 * outline is closed when every direction has a wall. Pure and deterministic; the phone screen only draws it.
 */
class LiveShape(val settings: Settings = Settings()) {

    data class Settings(
        val stride: Int = 3,
        val maxRange: Double = 8.0,
        val levelCos: Double = 0.92,
        val uprightCos: Double = 0.25,
        val edgeJump: Double = 0.08,
        val cell: Double = 0.05,
        val slab: Double = 0.25,
        val bandAboveFloor: Double = 1.0,
        val bandBelowCeiling: Double = 0.15,
        val minWallWeight: Double = 6.0,
        val minWallLength: Double = 0.3,
        val squareToMainDeg: Double = 3.0,
        val squareWalls: Boolean = true,
        val useAi: Boolean = true,
        val useArDepth: Boolean = true,
        val floorSampleWeight: Double = 0.35,
        val fit: DepthFit.Settings = DepthFit.Settings(),
    )

    private val floorHist = DoubleArray(HIST_BINS)
    private val ceilHist = DoubleArray(HIST_BINS)
    private val cells = HashMap<Long, DoubleArray>()          // key → (weight, nx·w, nz·w)
    private val trail = ArrayList<Vec2>()
    private var floorHint: Double? = null
    var frames = 0; private set
    /** Test aid: when on, [debug] lists the walls and the outline steps of the last [room] call. */
    internal var debugOn = false
    internal var debug: List<String> = emptyList()

    fun reset() {
        floorHist.fill(0.0); ceilHist.fill(0.0); cells.clear(); trail.clear(); floorHint = null; frames = 0
    }

    fun add(f: ShapeFrame): FrameInfo {
        frames++
        val c = f.centre
        trail += Vec2(c[0], c[2])
        f.floorHintY?.let { floorHint = it }
        val (depth, info) = depthFor(f) ?: return FrameInfo(DepthSource.NONE, 0, 0, 0, 0)
        val s = settings.stride
        var count = 0
        val p0 = DoubleArray(3); val px = DoubleArray(3); val py = DoubleArray(3)
        var gy = 0
        val s2 = 2 * s
        while (gy + s2 < f.h) {
            var gx = 0
            while (gx + s2 < f.w) {
                val i0 = gy * f.w + gx; val ix = i0 + s2; val iy = i0 + s2 * f.w
                val z0 = depth[i0]; val zx = depth[ix]; val zy = depth[iy]
                if (z0.isFinite() && zx.isFinite() && zy.isFinite() && z0 <= settings.maxRange &&
                    abs(zx - z0) <= settings.edgeJump * z0 * s2 && abs(zy - z0) <= settings.edgeJump * z0 * s2) {
                    point(f, i0, z0, p0); point(f, ix, zx, px); point(f, iy, zy, py)
                    var nx = (px[1] - p0[1]) * (py[2] - p0[2]) - (px[2] - p0[2]) * (py[1] - p0[1])
                    var ny = (px[2] - p0[2]) * (py[0] - p0[0]) - (px[0] - p0[0]) * (py[2] - p0[2])
                    var nz = (px[0] - p0[0]) * (py[1] - p0[1]) - (px[1] - p0[1]) * (py[0] - p0[0])
                    val len = sqrt(nx * nx + ny * ny + nz * nz)
                    if (len > 1e-12) {
                        nx /= len; ny /= len; nz /= len
                        // face the camera
                        if (nx * (c[0] - p0[0]) + ny * (c[1] - p0[1]) + nz * (c[2] - p0[2]) < 0) { nx = -nx; ny = -ny; nz = -nz }
                        val w = 1.0 / (1.0 + 0.15 * z0 * z0)
                        when {
                            ny > settings.levelCos && p0[1] < c[1] - 0.3 -> { addHist(floorHist, p0[1], w); count++ }
                            ny < -settings.levelCos && p0[1] > c[1] + 0.15 -> { addHist(ceilHist, p0[1], w); count++ }
                            abs(ny) < settings.uprightCos -> {
                                val hn = sqrt(nx * nx + nz * nz)
                                addCell(p0[0], p0[1], p0[2], nx / hn, nz / hn, w); count++
                            }
                        }
                    }
                }
                gx += s
            }
            gy += s
        }
        return FrameInfo(info.source, info.fitSamples, info.arcoreAgreeing, info.floorAgreeing, count)
    }

    private fun point(f: ShapeFrame, i: Int, z: Double, out: DoubleArray) {
        out[0] = f.centre[0] + z * f.dirs[3 * i]; out[1] = f.centre[1] + z * f.dirs[3 * i + 1]; out[2] = f.centre[2] + z * f.dirs[3 * i + 2]
    }

    private fun depthFor(f: ShapeFrame): Pair<DoubleArray, FrameInfo>? {
        val n = f.w * f.h
        val ar = if (settings.useArDepth) f.arDepth else null
        val disp = if (settings.useAi) f.disparity else null
        if (disp == null) {
            if (ar == null) return null
            val d = DoubleArray(n) { i -> val z = ar[i].toDouble(); val ok = z.isFinite() && z > 0 && (f.arConfidence?.get(i) ?: 1f) >= 0.3f; if (ok) z else Double.NaN }
            return d to FrameInfo(DepthSource.ARCORE_ONLY, 0, 0, 0, 0)
        }
        val samples = ArrayList<DepthFit.Sample>()
        if (ar != null) {
            var k = 0
            for (i in 0 until n) {
                val z = ar[i]; if (!z.isFinite() || z <= 0f) continue
                val conf = f.arConfidence?.get(i) ?: 1f
                if (conf < 0.3f) continue
                if ((k++ and 3) != 0) continue        // every 4th, enough for a 2-number fit
                samples += DepthFit.Sample(i, z.toDouble(), conf.toDouble(), false, nx(f, i), ny(f, i))
            }
        }
        for (a in f.anchors) if (a.gx in 0 until f.w && a.gy in 0 until f.h) samples += DepthFit.Sample(a.gy * f.w + a.gx, a.z, a.weight, false, nx(f, a.gy * f.w + a.gx), ny(f, a.gy * f.w + a.gx))
        val floorY = floorHint ?: histPeak(floorHist, 30.0)
        if (floorY != null && floorY < f.centre[1] - 0.3) {
            val step = max(4, settings.stride * 2)
            var gy = f.h * 2 / 5
            while (gy < f.h) {
                var gx = step / 2
                while (gx < f.w) {
                    val i = gy * f.w + gx
                    val dy = f.dirs[3 * i + 1].toDouble()
                    if (dy < -0.08) {
                        val z = (floorY - f.centre[1]) / dy
                        if (z in DepthFit.MIN_Z..settings.maxRange) samples += DepthFit.Sample(i, z, settings.floorSampleWeight, true, nx(f, i), ny(f, i))
                    }
                    gx += step
                }
                gy += step
            }
        }
        val fit = DepthFit.fit(disp, samples, settings.fit) ?: return null
        val d = DoubleArray(n) { i -> fit.depth(disp[i], nx(f, i), ny(f, i)) }
        val src = if (fit.arcoreInliers > 0) DepthSource.ARCORE_AND_AI else DepthSource.AI_WITH_FLOOR
        return d to FrameInfo(src, fit.inliers, fit.arcoreInliers, fit.floorInliers, 0)
    }

    private fun nx(f: ShapeFrame, i: Int) = 2.0 * (i % f.w + 0.5) / f.w - 1
    private fun ny(f: ShapeFrame, i: Int) = 2.0 * (i / f.w + 0.5) / f.h - 1

    private fun addHist(h: DoubleArray, y: Double, w: Double) {
        val b = floor((y - HIST_MIN) / HIST_BIN).toInt()
        if (b in h.indices) h[b] += w
    }

    private fun addCell(x: Double, y: Double, z: Double, nx: Double, nz: Double, w: Double) {
        val ix = floor(x / settings.cell).toLong(); val iz = floor(z / settings.cell).toLong()
        val sl = floor((y - HIST_MIN) / settings.slab).toLong().coerceIn(0, 255)
        val key = ((ix + OFF) shl 36) or ((iz + OFF) shl 8) or sl
        val v = cells.getOrPut(key) { DoubleArray(3) }
        v[0] += w; v[1] += nx * w; v[2] += nz * w
    }

    /** Height with the most votes, or null when fewer than [minWeight] votes in total. */
    private fun histPeak(h: DoubleArray, minWeight: Double): Double? {
        if (h.sum() < minWeight) return null
        var best = -1; var bw = 0.0
        for (i in h.indices) { var s = 0.0; for (k in -2..2) s += h.getOrElse(i + k) { 0.0 }; if (s > bw) { bw = s; best = i } }
        if (best < 0) return null
        var sw = 0.0; var sy = 0.0
        for (k in -3..3) { val j = best + k; if (j in h.indices) { sw += h[j]; sy += h[j] * (HIST_MIN + (j + 0.5) * HIST_BIN) } }
        return sy / sw
    }

    private class Wall(val nIn: Vec2, val d: Double, val t0: Double, val t1: Double, val weight: Double) {
        val u get() = nIn.perp()
        val p0 get() = nIn * d
        fun at(t: Double) = p0 + u * t
    }

    fun room(): LiveRoom {
        if (trail.isEmpty()) return LiveRoom.EMPTY
        val floorY = floorHint ?: histPeak(floorHist, 30.0)
        val ceilY = histPeak(ceilHist, 20.0)?.takeIf { floorY == null || it > floorY + 1.6 }
        val lo = (floorY ?: Double.NEGATIVE_INFINITY) + settings.bandAboveFloor
        val hi = (ceilY ?: floorY?.plus(2.7) ?: Double.POSITIVE_INFINITY) - settings.bandBelowCeiling
        // plan cells inside the height band
        val plan = HashMap<Long, DoubleArray>()      // key → (w, nx·w, nz·w, x, z)
        for ((key, v) in cells) {
            val sl = (key and 0xFF).toInt()
            val y0 = HIST_MIN + sl * settings.slab; val y1 = y0 + settings.slab
            if (y1 < lo || y0 > hi) continue
            val pk = key ushr 8
            val p = plan.getOrPut(pk) {
                val iz = (pk and 0xFFFFFFF) - OFF; val ix = (pk ushr 28) - OFF
                doubleArrayOf(0.0, 0.0, 0.0, (ix + 0.5) * settings.cell, (iz + 0.5) * settings.cell)
            }
            p[0] += v[0]; p[1] += v[1]; p[2] += v[2]
        }
        val centre = Vec2(trail.sumOf { it.x } / trail.size, trail.sumOf { it.y } / trail.size)
        val walls = findWalls(plan.values.toList(), centre)
        if (debugOn) debug = walls.mapIndexed { i, it -> "#$i " +  "dir %.1f° d %.2f t %.2f..%.2f w %.1f".format(Math.toDegrees(atan2(it.nIn.y, it.nIn.x)), it.d, it.t0, it.t1, it.weight) }
        return outline(walls, centre, floorY, ceilY)
    }

    private fun findWalls(cellsIn: List<DoubleArray>, centre: Vec2): List<Wall> {
        if (cellsIn.isEmpty()) return emptyList()
        // facing directions, folded to 0..180°
        val dirHist = DoubleArray(180)
        val ang = DoubleArray(cellsIn.size)
        for ((k, p) in cellsIn.withIndex()) {
            val a = atan2(p[2], p[1]); ang[k] = a
            val b = (((a % PI) + PI) % PI / PI * 180).toInt().coerceIn(0, 179)
            dirHist[b] += p[0]
        }
        val sm = DoubleArray(180) { i -> (-3..3).sumOf { k -> dirHist[(i + k + 180) % 180] * (4 - abs(k)) } }
        val top = sm.max()
        if (top <= 0) return emptyList()
        val peaks = (0 until 180).filter { i -> sm[i] >= 0.06 * top && (-6..6).all { k -> k == 0 || sm[i] >= sm[(i + k + 180) % 180] } }
            .sortedByDescending { sm[it] }
        // Facing directions from noisy depth lean toward the camera, so they only give a first guess; each wall
        // direction is then set from the wall points' positions: the angle at which they stack up most sharply.
        val dirs = ArrayList<Double>()
        for (pIdx in peaks) {
            var a = refineAngle(cellsIn, ang, (pIdx + 0.5) / 180 * PI)
            if (settings.squareWalls && dirs.isNotEmpty()) {
                val main = dirs[0]
                for (q in listOf(main, main + PI / 2)) if (angDiffMod(a, q) < Math.toRadians(settings.squareToMainDeg)) a = q
            }
            if (dirs.none { angDiffMod(it, a) < Math.toRadians(10.0) }) dirs += a
            if (dirs.size >= 6) break
        }
        val out = ArrayList<Wall>()
        for (a in dirs) {
            val n = Vec2(cos(a), sin(a)); val u = n.perp()
            val members = cellsIn.indices.filter { angDiffMod(ang[it], a) < Math.toRadians(14.0) }
            if (members.isEmpty()) continue
            val offs = members.map { n.x * cellsIn[it][3] + n.y * cellsIn[it][4] }
            val oMin = offs.min(); val oMax = offs.max()
            val bin = 0.03
            val nb = ((oMax - oMin) / bin).toInt() + 1
            val oh = DoubleArray(nb)
            for ((m, k) in members.withIndex()) oh[((offs[m] - oMin) / bin).toInt().coerceIn(0, nb - 1)] += cellsIn[k][0]
            val os = DoubleArray(nb) { i -> (-2..2).sumOf { k -> oh.getOrElse(i + k) { 0.0 } } }
            val wallPeaks = (0 until nb).filter { i -> os[i] >= settings.minWallWeight && (-4..4).all { k -> k == 0 || os[i] >= os.getOrElse(i + k) { 0.0 } } }
            val used = HashSet<Int>()
            for (pi in wallPeaks.sortedByDescending { os[it] }) {
                if (pi in used) continue
                for (k in -5..5) used += pi + k
                val oc = oMin + (pi + 0.5) * bin
                // each wall sets its own angle from its own points (a wall a few degrees off square stays so)
                val local = members.indices.filter { abs(offs[it] - oc) <= 0.3 }.map { members[it] }
                var aw = refineAngle(cellsIn, local, a, 8.0)
                if (settings.squareWalls) {
                    val main = dirs[0]
                    for (q in listOf(main, main + PI / 2)) if (angDiffMod(aw, q) < Math.toRadians(settings.squareToMainDeg)) aw = ((q % PI) + PI) % PI
                }
                val nw = Vec2(cos(aw), sin(aw)); val uw = nw.perp()
                val lo2 = local.map { nw.x * cellsIn[it][3] + nw.y * cellsIn[it][4] }
                // offset: the 3 cm slice with most weight, then the weighted mean within 7 cm of it
                val hh = HashMap<Long, Double>()
                for ((m, k) in local.withIndex()) { val b = floor(lo2[m] / 0.03).toLong(); hh[b] = (hh[b] ?: 0.0) + cellsIn[k][0] }
                val pk = hh.keys.maxByOrNull { b -> (hh[b - 1] ?: 0.0) + hh[b]!! + (hh[b + 1] ?: 0.0) } ?: continue
                val oc2 = (pk + 0.5) * 0.03
                var sw = 0.0; var so = 0.0
                for ((m, k) in local.withIndex()) if (abs(lo2[m] - oc2) <= 0.07) { sw += cellsIn[k][0]; so += cellsIn[k][0] * lo2[m] }
                if (sw <= 0) continue
                val o = so / sw
                val ts = local.indices.filter { abs(lo2[it] - o) <= 0.08 }
                    .map { m -> val k = local[m]; Triple(uw.x * cellsIn[k][3] + uw.y * cellsIn[k][4], cellsIn[k][0], cellsIn[k][1] * nw.x + cellsIn[k][2] * nw.y) }
                    .sortedBy { it.first }
                // split where the wall line has a gap wider than a doorway (two walls on one line)
                var start = 0
                for (i in 1..ts.size) {
                    if (i == ts.size || ts[i].first - ts[i - 1].first > MAX_DOOR_GAP) {
                        val part = ts.subList(start, i)
                        val w = part.sumOf { it.second }
                        val t0 = part.first().first - settings.cell / 2; val t1 = part.last().first + settings.cell / 2
                        if (w >= settings.minWallWeight && t1 - t0 >= settings.minWallLength) {
                            val facing = part.sumOf { it.third }
                            // inward normal: the side the wall was seen from
                            val sgn = if (facing >= 0) 1.0 else -1.0
                            val nIn = nw * sgn
                            out += if (sgn > 0) Wall(nIn, o, t0, t1, w) else Wall(nIn, -o, -t1, -t0, w)
                        }
                        start = i
                    }
                }
            }
        }
        // one wall found twice (from two slices of a family): keep one, spanning both
        val merged = ArrayList<Wall>()
        for (w in out.sortedByDescending { it.weight }) {
            val j = merged.indexOfFirst { m ->
                (m.nIn dot w.nIn) > cos(Math.toRadians(3.0)) && abs(m.d - w.d) < 0.1 &&
                    run { val a0 = (w.at(w.t0) - m.p0) dot m.u; val a1 = (w.at(w.t1) - m.p0) dot m.u; minOf(a0, a1) <= m.t1 + 0.3 && maxOf(a0, a1) >= m.t0 - 0.3 }
            }
            if (j < 0) { merged += w; continue }
            val m = merged[j]
            val a0 = (w.at(w.t0) - m.p0) dot m.u; val a1 = (w.at(w.t1) - m.p0) dot m.u
            merged[j] = Wall(m.nIn, m.d, minOf(m.t0, a0, a1), maxOf(m.t1, a0, a1), m.weight + w.weight)
        }
        // a wall seen from outside the room (through a door) faces away from where the phone was: drop it
        // a short, weakly seen piece (corner smear) is not a wall
        val strongest = merged.maxOfOrNull { it.weight } ?: 0.0
        return merged.filter { w -> (centre - w.p0) dot w.nIn > 0 && !(w.t1 - w.t0 < 0.6 && w.weight < 0.03 * strongest) }
    }

    /** The angle near [guess] (± a few degrees) at which the positions of the cells facing roughly that way stack up most sharply. */
    private fun refineAngle(cellsIn: List<DoubleArray>, ang: DoubleArray, guess: Double): Double =
        refineAngle(cellsIn, cellsIn.indices.filter { angDiffMod(ang[it], guess) < Math.toRadians(25.0) }, guess, 12.0)

    private fun refineAngle(cellsIn: List<DoubleArray>, members: List<Int>, guess: Double, rangeDeg: Double): Double {
        if (members.size < 3) return guess
        fun sharpness(a: Double): Double {
            val n = Vec2(cos(a), sin(a))
            val h = HashMap<Long, Double>()
            for (k in members) { val o = n.x * cellsIn[k][3] + n.y * cellsIn[k][4]; val b = floor(o / 0.03).toLong(); h[b] = (h[b] ?: 0.0) + cellsIn[k][0] }
            return h.values.sumOf { it * it }
        }
        var best = guess; var bs = -1.0
        var a = guess - Math.toRadians(rangeDeg)
        while (a <= guess + Math.toRadians(rangeDeg)) { val sc = sharpness(a); if (sc > bs) { bs = sc; best = a }; a += Math.toRadians(0.5) }
        val c0 = best
        a = c0 - Math.toRadians(0.5)
        while (a <= c0 + Math.toRadians(0.5)) { val sc = sharpness(a); if (sc > bs) { bs = sc; best = a }; a += Math.toRadians(0.1) }
        return ((best % PI) + PI) % PI
    }

    private fun outline(walls: List<Wall>, c: Vec2, floorY: Double?, ceilY: Double?): LiveRoom {
        if (walls.isEmpty()) return LiveRoom(floorY, ceilY, emptyList(), emptyList(), false, 0, c, 0)
        val ids = IntArray(BINS) { -1 }
        val hit = DoubleArray(BINS)
        for (b in 0 until BINS) {
            val a = (b + 0.5) / BINS * 2 * PI - PI
            val r = Vec2(cos(a), sin(a))
            var best = Double.MAX_VALUE
            for ((k, w) in walls.withIndex()) {
                val den = r dot w.nIn
                if (den >= -1e-6) continue
                val t = (w.d - (c dot w.nIn)) / den
                if (t <= 0.05 || t >= best) continue
                val along = (c + r * t - w.p0) dot w.u
                if (along < w.t0 - EXTEND || along > w.t1 + EXTEND) continue
                best = t; ids[b] = k
            }
            hit[b] = best
        }
        // drop runs shorter than 3 directions (stray hits)
        cleanShortRuns(ids)
        val covered0 = ids.count { it >= 0 }
        // bridge short gaps
        bridge(ids)
        val covered = ids.count { it >= 0 }
        val closed = covered == BINS
        val usedWalls = ids.filter { it >= 0 }.toSet().size
        // runs in order
        data class Run(val wall: Int, val b0: Int, val b1: Int)
        val runs = ArrayList<Run>()
        val start = if (closed) (0 until BINS).firstOrNull { ids[it] != ids[(it - 1 + BINS) % BINS] } ?: 0
                    else (0 until BINS).firstOrNull { ids[it] < 0 } ?: 0
        var k = 0
        while (k < BINS) {
            val b = (start + k) % BINS
            val id = ids[b]
            var len = 1
            while (len < BINS - k && ids[(b + len) % BINS] == id) len++
            runs += Run(id, b, (b + len - 1) % BINS)
            k += len
        }
        fun rayHit(w: Wall, bin: Double): Vec2 {
            val a = bin / BINS * 2 * PI - PI
            val r = Vec2(cos(a), sin(a))
            val den = r dot w.nIn
            val t = if (abs(den) < 1e-9) 0.0 else (w.d - (c dot w.nIn)) / den
            return c + r * t
        }
        fun corner(a: Wall, b: Wall, boundaryBin: Double): List<Vec2> {
            val cr = a.u cross b.u
            if (abs(cr) < sin(Math.toRadians(20.0))) return listOf(rayHit(a, boundaryBin), rayHit(b, boundaryBin))   // jog
            // a.p0 + a.u·s on line b: (a.p0 + a.u s)·b.nIn = b.d
            val s = (b.d - (a.p0 dot b.nIn)) / (a.u dot b.nIn)
            return listOf(a.at(s))
        }
        if (usedWalls == 1 && closed) return LiveRoom(floorY, ceilY, emptyList(), emptyList(), false, covered0, c, 1)
        val chains = ArrayList<List<Vec2>>()
        var outline: List<Vec2> = emptyList()
        if (closed) {
            val pts = ArrayList<Vec2>()
            for (i in runs.indices) {
                val a = runs[i]; val b = runs[(i + 1) % runs.size]
                pts += corner(walls[a.wall], walls[b.wall], (b.b0).toDouble())
            }
            tidy(pts)
            val far = 3.0 * settings.maxRange
            if (debugOn) debug = debug + ("runs " + runs.joinToString { "${it.wall}:${it.b0}-${it.b1}" }) + ("pts " + pts.joinToString { "(%.2f,%.2f)".format(it.x, it.y) }) +
                ("selfx " + Polygons.firstSelfIntersection(pts))
            if (pts.size >= 3 && pts.all { it.distanceTo(c) < far } && Polygons.firstSelfIntersection(pts) == null) {
                outline = pts; chains += pts + pts.first()
            }
        } else {
            var cur = ArrayList<Vec2>()
            for ((i, r) in runs.withIndex()) {
                if (r.wall < 0) { if (cur.size >= 2) chains += cur; cur = ArrayList(); continue }
                val w = walls[r.wall]
                if (cur.isEmpty()) cur += rayHit(w, r.b0.toDouble())
                val next = runs.getOrNull(i + 1)
                if (next != null && next.wall >= 0) cur += corner(w, walls[next.wall], next.b0.toDouble())
                else cur += rayHit(w, r.b1 + 1.0)
            }
            if (cur.size >= 2) chains += cur
        }
        return LiveRoom(floorY, ceilY, outline, chains, outline.isNotEmpty(), covered0, c, usedWalls)
    }

    /** Removes repeated corners (a wall that comes back for a few degrees at a corner) and corners on a straight line. */
    private fun tidy(p: MutableList<Vec2>) {
        var changed = true
        while (changed && p.size > 3) {
            changed = false
            for (i in p.indices) {
                val a = p[(i - 1 + p.size) % p.size]; val b = p[i]; val c = p[(i + 1) % p.size]
                val straight = abs((b - a).normalized() cross (c - b).normalized()) < 0.02 && ((b - a) dot (c - b)) > 0
                if (a.distanceTo(b) < 0.05 || straight) { p.removeAt(i); changed = true; break }
            }
        }
    }

    private fun cleanShortRuns(ids: IntArray) {
        val n = ids.size
        val copy = ids.copyOf()
        var i = 0
        while (i < n) {
            val id = copy[i]
            var len = 1
            while (i + len < n && copy[i + len] == id) len++
            if (id >= 0 && len < 3) for (k in 0 until len) ids[i + k] = -1
            i += len
        }
    }

    private fun bridge(ids: IntArray) {
        val n = ids.size
        if (ids.none { it >= 0 } || ids.all { it >= 0 }) return
        val start = (0 until n).first { ids[it] >= 0 }
        var k = 0
        while (k < n) {
            val i = (start + k) % n
            if (ids[i] >= 0) { k++; continue }
            var len = 0
            while (len < n && ids[(i + len) % n] < 0) len++
            if (len <= GAP) {
                val before = ids[(i - 1 + n) % n]; val after = ids[(i + len) % n]
                for (t in 0 until len) ids[(i + t) % n] = if (t < len / 2) before else after
            }
            k += len
        }
    }

    private fun angDiffMod(a: Double, b: Double): Double {
        val d = abs(((a - b) % PI + PI) % PI)
        return min(d, PI - d)
    }

    companion object {
        const val BINS = 360
        private const val GAP = 12
        private const val EXTEND = 0.3
        // a gap up to this wide in one wall line is bridged (a doorway or a patch with no depth), wider gaps split it
        private const val MAX_DOOR_GAP = 1.2
        private const val HIST_MIN = -8.0
        private const val HIST_BIN = 0.02
        private const val HIST_BINS = 800
        private const val OFF = 1L shl 27
    }
}
