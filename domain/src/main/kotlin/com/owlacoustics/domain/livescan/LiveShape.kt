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
    /**
     * The ARCore anchor this frame's points belong to, and its pose now (column-major 4×4, world = M · local,
     * upright). Points are kept relative to their anchor, so when ARCore corrects its map and moves the anchor
     * the walls move with it instead of staying where they were first seen (the drift the owner saw while
     * walking, 2026-12-26). Null pose = the world itself.
     */
    val keyId: Int = 0,
    val keyPose: FloatArray? = null,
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
    /**
     * Heights of the ceiling's levels, lowest first, when it steps (a tray ceiling; owner's room, Dec 26). The walls
     * meet the lowest, which is [ceilingY]. Where each higher level sits in the plan is not found yet.
     */
    val ceilingLevels: List<Double> = listOfNotNull(ceilingY),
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
        val minAgreeingShare: Double = 0.35,
        val maxExtrapolation: Double = 1.6,
        val minFitInliers: Int = 40,
        val minFitSpread: Double = 1.35,
        /** A wall has to be seen at least this far above the floor (furniture rarely is). */
        val minWallTop: Double = 1.75,
        val minHighShare: Double = 0.08,
        val fit: DepthFit.Settings = DepthFit.Settings(),
    )

    /** Everything seen while one anchor was current, in that anchor's own coordinates. */
    private class Key {
        val floor = DoubleArray(HIST_BINS)
        val ceil = DoubleArray(HIST_BINS)
        val ceilCells = HashMap<Long, Double>()            // (25 cm plan cell, height bin) → weight, local
        val cells = HashMap<Long, DoubleArray>()          // local cell → (weight, nx·w, nz·w)
        val trail = ArrayList<DoubleArray>()               // local phone positions
        var pose: FloatArray = IDENTITY
    }
    private val keys = HashMap<Int, Key>()
    private var floorHint: Double? = null
    var frames = 0; private set
    /** Test aid: when on, [debug] lists the walls and the outline steps of the last [room] call. */
    internal var debugOn = false
    internal var debug: List<String> = emptyList()

    fun reset() { keys.clear(); floorHint = null; frames = 0 }

    /** ARCore's current poses of the anchors (it moves them when it corrects its map). */
    fun updateKeyPoses(poses: Map<Int, FloatArray>) { for ((id, m) in poses) keys[id]?.pose = m.copyOf() }

    val anchorCount get() = keys.size

    fun add(f: ShapeFrame): FrameInfo {
        frames++
        val c = f.centre
        val key = keys.getOrPut(f.keyId) { Key() }
        f.keyPose?.let { key.pose = it.copyOf() }
        val m = key.pose
        key.trail += toLocal(m, c[0], c[1], c[2])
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
                        val lp = toLocal(m, p0[0], p0[1], p0[2])
                        when {
                            ny > settings.levelCos && p0[1] < c[1] - 0.3 -> { addHist(key.floor, lp[1], w); count++ }
                            ny < -settings.levelCos && p0[1] > c[1] + 0.15 -> {
                                addHist(key.ceil, lp[1], w); count++
                                val ck = ((floor(lp[0] / CEIL_CELL).toLong() + COFF) shl 33) or ((floor(lp[2] / CEIL_CELL).toLong() + COFF) shl 12) or
                                    ((lp[1] - HIST_MIN) / HIST_BIN).toLong().coerceIn(0, HIST_BINS - 1L)
                                key.ceilCells[ck] = (key.ceilCells[ck] ?: 0.0) + w
                            }
                            abs(ny) < settings.uprightCos -> {
                                // normal into the anchor's frame (a direction: no translation)
                                val lnx = m[0] * nx + m[1] * ny + m[2] * nz; val lnz = m[8] * nx + m[9] * ny + m[10] * nz
                                val hn = sqrt(lnx * lnx + lnz * lnz)
                                if (hn > 1e-9) { addCell(key, lp[0], lp[1], lp[2], lnx / hn, lnz / hn, w); count++ }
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
        val floorY = floorHint ?: histPeak(mergedHist(true), 30.0)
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
        // a frame whose AI depth agrees with too few of ARCore's samples would put walls in the wrong place (floor
        // candidates are not counted here: many of them are meant to fail, they are only floor if they agree)
        val arSamples = samples.count { !it.fromFloor }
        if (arSamples >= 20 && fit.arcoreInliers < settings.minAgreeingShare * arSamples) return null
        // Depth well past the farthest sample that agrees is guessed, not fitted: on plain walls with only nearby
        // furniture to fit to (owner's room), a small scale error puts the wall a metre out. Keep it to 1.6× that range.
        var zFar = 0.0; var zNear = Double.MAX_VALUE
        for (sm in samples) { val z = fit.depth(disp[sm.index], sm.x, sm.y); if (abs(z - sm.z) <= settings.fit.tolerance * sm.z) { zFar = max(zFar, sm.z); zNear = min(zNear, sm.z) } }
        // A fit to a few samples all at about one distance (a strip of floor in front of a plain wall, close up) can't
        // tell scale from shift, and can put the wall a metre out (found on a simulated walk of the owner's room): skip it
        // (ARCore's own depth on textured surfaces is trusted further; the 1.6× limit below still holds for it)
        if (fit.arcoreInliers < 20 && (fit.inliers < settings.minFitInliers || zFar < settings.minFitSpread * zNear)) return null
        val limit = if (zFar > 0) zFar * settings.maxExtrapolation + 0.3 else settings.maxRange
        val d = DoubleArray(n) { i -> fit.depth(disp[i], nx(f, i), ny(f, i)).let { if (it > limit) Double.NaN else it } }
        val src = if (fit.arcoreInliers > 0) DepthSource.ARCORE_AND_AI else DepthSource.AI_WITH_FLOOR
        return d to FrameInfo(src, fit.inliers, fit.arcoreInliers, fit.floorInliers, 0)
    }

    private fun nx(f: ShapeFrame, i: Int) = 2.0 * (i % f.w + 0.5) / f.w - 1
    private fun ny(f: ShapeFrame, i: Int) = 2.0 * (i / f.w + 0.5) / f.h - 1

    private fun addHist(h: DoubleArray, y: Double, w: Double) {
        val b = floor((y - HIST_MIN) / HIST_BIN).toInt()
        if (b in h.indices) h[b] += w
    }

    private fun toLocal(m: FloatArray, x: Double, y: Double, z: Double): DoubleArray {
        val dx = x - m[12]; val dy = y - m[13]; val dz = z - m[14]
        return doubleArrayOf(m[0] * dx + m[1] * dy + m[2] * dz, m[4] * dx + m[5] * dy + m[6] * dz, m[8] * dx + m[9] * dy + m[10] * dz)
    }

    private fun toWorld(m: FloatArray, x: Double, y: Double, z: Double) = doubleArrayOf(
        m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14])

    /** Floor (or ceiling) height votes of all anchors, moved to where each anchor is now. */
    private fun mergedHist(floor: Boolean): DoubleArray {
        val out = DoubleArray(HIST_BINS)
        for (k in keys.values) {
            val h = if (floor) k.floor else k.ceil
            val shift = Math.round(k.pose[13] / HIST_BIN).toInt()
            for (i in h.indices) { val j = i + shift; if (h[i] != 0.0 && j in out.indices) out[j] += h[i] }
        }
        return out
    }

    private fun addCell(key: Key, x: Double, y: Double, z: Double, nx: Double, nz: Double, w: Double) {
        val ix = floor(x / settings.cell).toLong(); val iz = floor(z / settings.cell).toLong()
        val sl = floor((y - HIST_MIN) / settings.slab).toLong().coerceIn(0, 255)
        val ck = ((ix + OFF) shl 36) or ((iz + OFF) shl 8) or sl
        val v = key.cells.getOrPut(ck) { DoubleArray(3) }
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

    private class WallCell(val first: Double, val second: Double, val third: Double, val top: Double)

    private class Wall(val nIn: Vec2, val d: Double, val t0: Double, val t1: Double, val weight: Double, val high: Double = 0.0) {
        val u get() = nIn.perp()
        val p0 get() = nIn * d
        fun at(t: Double) = p0 + u * t
    }

    fun room(): LiveRoom {
        if (keys.isEmpty()) return LiveRoom.EMPTY
        val floorY = floorHint ?: histPeak(mergedHist(true), 30.0)
        val views = ArrayList<Vec2>()
        for (k in keys.values) for (t in k.trail) { val w = toWorld(k.pose, t[0], t[1], t[2]); views += Vec2(w[0], w[2]) }
        if (views.isEmpty()) return LiveRoom.EMPTY
        val centre = Vec2(views.sumOf { it.x } / views.size, views.sumOf { it.y } / views.size)
        // With a stepped ceiling the walls meet the outermost level, which is not always the strongest; taking a higher
        // one would make the short faces between levels count as walls set in from the real ones. A hanging fan or
        // light is lower still but sits in the middle, so: the level seen farthest out from the middle, and the
        // levels above it (owner's room, Dec 26: walls 8.1 ft, the ceiling steps up twice, a fan in the middle).
        val cands = ceilingLevels(mergedHist(false), 20.0, centre).filter { floorY == null || it.first > floorY + 1.6 }
        val outer = cands.maxByOrNull { it.second }
        val levels = if (outer == null) emptyList() else cands.filter { it.first >= outer.first - 0.04 }.map { it.first }.sorted()
        val ceilY = levels.firstOrNull()
        val lo = (floorY ?: Double.NEGATIVE_INFINITY) + settings.bandAboveFloor
        val hi = (ceilY ?: floorY?.plus(2.7) ?: Double.POSITIVE_INFINITY) - settings.bandBelowCeiling
        // a real wall reaches well above furniture; something seen only up to TV height is furniture standing out
        // from a wall (owner's room, Dec 26 videos: a TV up to about 1.65 m, 25 cm out from the wall)
        val minTop = floorY?.let { f -> min(f + settings.minWallTop, (ceilY ?: Double.POSITIVE_INFINITY) - 0.5) }
        // plan cells inside the height band, each anchor's cells moved to where the anchor is now
        val plan = HashMap<Long, DoubleArray>()      // key → (w, nx·w, nz·w, x, z, weight seen above minTop)
        for (k in keys.values) {
            val m = k.pose
            for ((ck, v) in k.cells) {
                val sl = (ck and 0xFF).toInt(); val pk = ck ushr 8
                val iz = (pk and 0xFFFFFFF) - OFF; val ix = (pk ushr 28) - OFF
                val wp = toWorld(m, (ix + 0.5) * settings.cell, HIST_MIN + (sl + 0.5) * settings.slab, (iz + 0.5) * settings.cell)
                if (wp[1] + settings.slab / 2 < lo || wp[1] - settings.slab / 2 > hi) continue
                val wnx = m[0] * v[1] + m[8] * v[2]; val wnz = m[2] * v[1] + m[10] * v[2]
                val wx = floor(wp[0] / settings.cell).toLong(); val wz = floor(wp[2] / settings.cell).toLong()
                val p = plan.getOrPut(((wx + OFF) shl 28) or (wz + OFF)) { doubleArrayOf(0.0, 0.0, 0.0, (wx + 0.5) * settings.cell, (wz + 0.5) * settings.cell, 0.0) }
                p[0] += v[0]; p[1] += wnx; p[2] += wnz
                if (minTop != null && wp[1] >= minTop) p[5] += v[0]
            }
        }
        val walls = findWalls(plan.values.toList(), views, minTop != null)
        if (debugOn) debug = walls.mapIndexed { i, it -> "#$i " + "dir %.1f° d %.2f t %.2f..%.2f w %.1f".format(Math.toDegrees(atan2(it.nIn.y, it.nIn.x)), it.d, it.t0, it.t1, it.weight) }
        val r = outline(walls, viewpoints(views), centre, views.last(), floorY, ceilY)
        return LiveRoom(r.floorY, r.ceilingY, r.outline, r.chains, r.closed, r.coveredDirections, r.centre, r.wallCount, levels)
    }

    /**
     * Ceiling level candidates: peaks of the downward-facing height votes at least 6 cm apart with at least 4% of
     * the strongest one's weight. Each comes with how far out from [centre] its votes reach (the 90th percentile of
     * their distance, by weight).
     */
    private fun ceilingLevels(h: DoubleArray, minWeight: Double, centre: Vec2): List<Pair<Double, Double>> {
        if (h.sum() < minWeight) return emptyList()
        val sm = DoubleArray(h.size) { i -> (-1..1).sumOf { k -> h.getOrElse(i + k) { 0.0 } } }
        val top = sm.max()
        // peaks 6 cm apart or more: a fan just below the outer level must not hide it (simulated owner's room)
        val peaks = h.indices.filter { i -> sm[i] >= 0.04 * top && (-3..3).all { k -> k == 0 || sm[i] > sm.getOrElse(i + k) { 0.0 } || (k > 0 && sm[i] == sm[i + k]) } }
        val reach = HashMap<Int, ArrayList<DoubleArray>>()          // peak → (distance, weight)
        for (k in keys.values) for ((ck, w) in k.ceilCells) {
            if (w <= 0) continue
            val yb = (ck and 0xFFF).toInt(); val iz = ((ck ushr 12) and 0x1FFFFF) - COFF; val ix = (ck ushr 33) - COFF
            val wp = toWorld(k.pose, (ix + 0.5) * CEIL_CELL, HIST_MIN + (yb + 0.5) * HIST_BIN, (iz + 0.5) * CEIL_CELL)
            val wb = ((wp[1] - HIST_MIN) / HIST_BIN).toInt()
            val p = peaks.minByOrNull { abs(it - wb) } ?: continue
            if (abs(p - wb) <= 2) reach.getOrPut(p) { ArrayList() } += doubleArrayOf(Vec2(wp[0], wp[2]).distanceTo(centre), w)
        }
        return peaks.map { best ->
            var sw = 0.0; var sy = 0.0
            for (k in -3..3) { val j = best + k; if (j in h.indices) { sw += h[j]; sy += h[j] * (HIST_MIN + (j + 0.5) * HIST_BIN) } }
            val r = reach[best].orEmpty().sortedBy { it[0] }
            val total = r.sumOf { it[1] }; var acc = 0.0
            val r90 = r.firstOrNull { acc += it[1]; acc >= 0.9 * total }?.get(0) ?: 0.0
            (sy / sw) to r90
        }
    }

    /** How much of [w]'s length lies along [b] (both facing the same way). */
    private fun overlap(w: Wall, b: Wall): Double {
        val a0 = (w.at(w.t0) - b.p0) dot b.u; val a1 = (w.at(w.t1) - b.p0) dot b.u
        return max(0.0, min(max(a0, a1), b.t1) - max(min(a0, a1), b.t0))
    }

    /** Places the phone has been, at least 40 cm apart (at most 24), to look out from. */
    private fun viewpoints(all: List<Vec2>): List<Vec2> {
        val out = ArrayList<Vec2>()
        for (p in all) if (out.none { it.distanceTo(p) < 0.4 }) out += p
        if (out.size <= 24) return out
        val step = out.size / 24.0
        return (0 until 24).map { out[(it * step).toInt()] }
    }

    private fun findWalls(cellsIn: List<DoubleArray>, views: List<Vec2>, checkTop: Boolean): List<Wall> {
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
                val localIdx = members.indices.filter { abs(offs[it] - oc) <= 0.3 }
                val local = localIdx.map { members[it] }
                var aw = refineAngle(cellsIn, local, a, 8.0)
                if (settings.squareWalls) {
                    val main = dirs[0]
                    for (q in listOf(main, main + PI / 2)) if (angDiffMod(aw, q) < Math.toRadians(settings.squareToMainDeg)) aw = ((q % PI) + PI) % PI
                }
                val nw = Vec2(cos(aw), sin(aw)); val uw = nw.perp()
                val lo2 = local.map { nw.x * cellsIn[it][3] + nw.y * cellsIn[it][4] }
                // offset: the 3 cm slice with most weight near this peak, then the weighted mean within 7 cm of it.
                // Only near this peak: a TV 25 cm in front of a wall must not be taken for the wall (owner's room)
                var cw = 0.0; var co = 0.0
                for ((m, k) in local.withIndex()) if (abs(offs[localIdx[m]] - oc) <= 0.05) { cw += cellsIn[k][0]; co += cellsIn[k][0] * lo2[m] }
                val near = if (cw > 0) co / cw else oc
                val hh = HashMap<Long, Double>()
                for ((m, k) in local.withIndex()) if (abs(lo2[m] - near) <= 0.12) { val b = floor(lo2[m] / 0.03).toLong(); hh[b] = (hh[b] ?: 0.0) + cellsIn[k][0] }
                val pk = hh.keys.maxByOrNull { b -> (hh[b - 1] ?: 0.0) + hh[b]!! + (hh[b + 1] ?: 0.0) } ?: continue
                val oc2 = (pk + 0.5) * 0.03
                var sw = 0.0; var so = 0.0
                for ((m, k) in local.withIndex()) if (abs(lo2[m] - oc2) <= 0.07) { sw += cellsIn[k][0]; so += cellsIn[k][0] * lo2[m] }
                if (sw <= 0) continue
                val o = so / sw
                val ts = local.indices.filter { abs(lo2[it] - o) <= 0.08 }
                    .map { m -> val k = local[m]; WallCell(uw.x * cellsIn[k][3] + uw.y * cellsIn[k][4], cellsIn[k][0], cellsIn[k][1] * nw.x + cellsIn[k][2] * nw.y, cellsIn[k][5]) }
                    .sortedBy { it.first }
                // split where the wall line has a gap wider than a doorway (two walls on one line)
                var start = 0
                for (i in 1..ts.size) {
                    if (i == ts.size || ts[i].first - ts[i - 1].first > MAX_DOOR_GAP) {
                        val part = ts.subList(start, i)
                        val w = part.sumOf { it.second }
                        val t0 = part.first().first - settings.cell / 2; val t1 = part.last().first + settings.cell / 2
                        // some of it (not just a stray edge point) has to be seen above furniture height
                        val reaches = !checkTop || part.sumOf { it.top } >= settings.minHighShare * w
                        if (w >= settings.minWallWeight && t1 - t0 >= settings.minWallLength && reaches) {
                            val facing = part.sumOf { it.third }
                            // inward normal: the side the wall was seen from
                            val sgn = if (facing >= 0) 1.0 else -1.0
                            val nIn = nw * sgn
                            val hw = part.sumOf { it.top }
                            out += if (sgn > 0) Wall(nIn, o, t0, t1, w, hw) else Wall(nIn, -o, -t1, -t0, w, hw)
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
            merged[j] = Wall(m.nIn, m.d, minOf(m.t0, a0, a1), maxOf(m.t1, a0, a1), m.weight + w.weight, m.high + w.high)
        }
        // a weak line crossing a much stronger wall at a slant, close to it, is a smear of that wall's depth (blank
        // painted walls seen steeply, owner's room): not a wall of its own
        val kept = ArrayList<Wall>()
        for (w in merged.sortedByDescending { it.weight }) {
            val mid = w.at((w.t0 + w.t1) / 2)
            val smear = kept.any { s ->
                s.weight >= 2.5 * w.weight && (s.nIn dot w.nIn) < cos(Math.toRadians(8.0)) && (s.nIn dot w.nIn) > 0 &&
                    abs((mid dot s.nIn) - s.d) < 0.35 && ((mid - s.p0) dot s.u) in (s.t0 - 0.3)..(s.t1 + 0.3)
            }
            if (!smear) kept += w
        }
        merged.retainAll(kept.toSet())
        // furniture standing out from a wall (a TV, a tall dresser) is seen at the same facing just in front of the
        // wall, but much less of it above furniture height: the wall behind is the wall (owner's room, seated on the bed)
        if (checkTop) {
            val front = merged.filter { w -> merged.any { b -> b !== w && (b.nIn dot w.nIn) > cos(Math.toRadians(5.0)) &&
                b.d < w.d - 0.08 && b.d > w.d - 1.2 && overlap(w, b) >= 0.5 * (w.t1 - w.t0) &&
                w.high / w.weight < 0.5 * (b.high / b.weight) } }
            merged.removeAll(front.toSet())
        }
        // a short, weakly seen piece (corner smear) is not a wall
        val strongest = merged.maxOfOrNull { it.weight } ?: 0.0
        // a wall seen only from outside the room (through a door) faces away from every place the phone was: drop it
        return merged.filter { w -> views.any { (it - w.p0) dot w.nIn > 0 } && !(w.t1 - w.t0 < 0.6 && w.weight < 0.03 * strongest) }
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

    /**
     * The outline from every place the phone has been (2026-12-26: with a bed in the middle, no single spot sees
     * every wall). From each viewpoint, the nearest wall facing it in each 1° direction bounds what that viewpoint
     * sees of the floor; the floor seen from any viewpoint is marked on a 6 cm grid; the edge of that seen floor is
     * followed round, each stretch of edge is given to the wall it lies on, and neighbouring walls meet at a corner
     * (two lines crossing, so the grid size does not limit the corners' accuracy). Where the edge lies on no wall
     * the outline stays open there.
     */
    private fun outline(walls: List<Wall>, views: List<Vec2>, c: Vec2, last: Vec2, floorY: Double?, ceilY: Double?): LiveRoom {
        if (walls.isEmpty()) return LiveRoom(floorY, ceilY, emptyList(), emptyList(), false, 0, c, 0)
        val hits = views.map { v -> DoubleArray(BINS) { b -> nearestHit(walls, v, b) } }
        var x0 = views.minOf { it.x }; var x1 = views.maxOf { it.x }; var z0 = views.minOf { it.y }; var z1 = views.maxOf { it.y }
        for (w in walls) for (q in listOf(w.at(w.t0 - EXTEND), w.at(w.t1 + EXTEND))) { x0 = min(x0, q.x); x1 = max(x1, q.x); z0 = min(z0, q.y); z1 = max(z1, q.y) }
        val cs = max(0.06, max(x1 - x0, z1 - z0) / 400)
        x0 -= 2 * cs; z0 -= 2 * cs
        val gw = ((x1 - x0) / cs).toInt() + 3; val gh = ((z1 - z0) / cs).toInt() + 3
        val inside = BooleanArray(gw * gh)
        for (gz in 0 until gh) for (gx in 0 until gw) {
            val px = x0 + (gx + 0.5) * cs; val pz = z0 + (gz + 0.5) * cs
            for ((vi, v) in views.withIndex()) {
                val dx = px - v.x; val dz = pz - v.y
                val b = (((atan2(dz, dx) + PI) / (2 * PI) * BINS).toInt()).coerceIn(0, BINS - 1)
                val h = hits[vi][b]
                if (h > 0 && dx * dx + dz * dz < (h - 0.03) * (h - 0.03)) { inside[gz * gw + gx] = true; break }
            }
        }
        // the seen floor that holds the phone's latest place (or the nearest seen cell to it)
        fun cellOf(p: Vec2) = (((p.y - z0) / cs).toInt().coerceIn(0, gh - 1)) * gw + ((p.x - x0) / cs).toInt().coerceIn(0, gw - 1)
        var start = cellOf(last)
        if (!inside[start]) start = inside.indices.filter { inside[it] }.minByOrNull { i -> val ddx = (i % gw) * cs + x0 - last.x; val ddz = (i / gw) * cs + z0 - last.y; ddx * ddx + ddz * ddz }
            ?: return LiveRoom(floorY, ceilY, emptyList(), emptyList(), false, 0, c, 0)
        val comp = BooleanArray(gw * gh)
        val stack = ArrayDeque<Int>(); stack.add(start); comp[start] = true
        while (stack.isNotEmpty()) {
            val i = stack.removeLast(); val gx = i % gw; val gz = i / gw
            for ((ddx, ddz) in N4) { val nx = gx + ddx; val nz = gz + ddz
                if (nx in 0 until gw && nz in 0 until gh) { val j = nz * gw + nx; if (inside[j] && !comp[j]) { comp[j] = true; stack.add(j) } } }
        }
        val edge = trace(comp, gw, gh)
        if (edge.size < 8) return LiveRoom(floorY, ceilY, emptyList(), emptyList(), false, 0, c, 0)
        val pts = edge.map { i -> Vec2(x0 + (i % gw + 0.5) * cs, z0 + (i / gw + 0.5) * cs) }
        val ids = IntArray(pts.size) { k ->
            val q = pts[k]; var best = -1; var bd = 0.15 + cs
            for ((wi, w) in walls.withIndex()) {
                val dist = abs((q dot w.nIn) - w.d)
                val along = (q - w.p0) dot w.u
                if (dist < bd && along >= w.t0 - EXTEND && along <= w.t1 + EXTEND) { bd = dist; best = wi }
            }
            best
        }
        val minRun = max(2, (0.15 / cs).toInt())
        cleanShortRuns(ids, minRun)
        val covered0 = ids.count { it >= 0 }
        bridge(ids, max(3, (0.5 / cs).toInt()))
        val closed = ids.all { it >= 0 }
        val usedWalls = ids.filter { it >= 0 }.toSet().size
        val coverDeg = (covered0 * BINS) / ids.size
        if (usedWalls == 0) return LiveRoom(floorY, ceilY, emptyList(), emptyList(), false, 0, c, 0)
        data class Run(val wall: Int, val k0: Int, val k1: Int)
        val n = ids.size
        val runs = ArrayList<Run>()
        val first = (0 until n).firstOrNull { ids[it] != ids[(it - 1 + n) % n] } ?: 0
        var k = 0
        while (k < n) {
            val b = (first + k) % n; val id = ids[b]
            var len = 1
            while (len < n - k && ids[(b + len) % n] == id) len++
            runs += Run(id, b, (b + len - 1) % n)
            k += len
        }
        fun proj(w: Wall, q: Vec2) = w.at((q - w.p0) dot w.u)
        fun corner(a: Wall, b: Wall, q: Vec2): List<Vec2> {
            val cr = a.u cross b.u
            if (abs(cr) < sin(Math.toRadians(20.0))) return listOf(proj(a, q), proj(b, q))   // a jog between parallel walls
            val s = (b.d - (a.p0 dot b.nIn)) / (a.u dot b.nIn)
            return listOf(a.at(s))
        }
        val chains = ArrayList<List<Vec2>>()
        var outlinePts: List<Vec2> = emptyList()
        if (closed && usedWalls >= 3) {
            val out = ArrayList<Vec2>()
            for (i in runs.indices) { val a = runs[i]; val b = runs[(i + 1) % runs.size]; if (a.wall != b.wall) out += corner(walls[a.wall], walls[b.wall], pts[b.k0]) }
            tidy(out)
            val far = 3.0 * settings.maxRange
            if (debugOn) debug = debug + ("runs " + runs.joinToString { "${it.wall}:${it.k0}-${it.k1}" }) + ("pts " + out.joinToString { "(%.2f,%.2f)".format(it.x, it.y) }) +
                ("selfx " + Polygons.firstSelfIntersection(out))
            if (out.size >= 3 && out.all { it.distanceTo(c) < far } && Polygons.firstSelfIntersection(out) == null) {
                outlinePts = out; chains += out + out.first()
            }
        }
        if (outlinePts.isEmpty()) {
            // open: each run of walls between unknown stretches is a chain
            val startAt = runs.indexOfFirst { it.wall < 0 }.let { if (it < 0) 0 else it }
            var cur = ArrayList<Vec2>()
            for (j in runs.indices) {
                val r = runs[(startAt + j) % runs.size]
                if (r.wall < 0) { if (cur.size >= 2) chains += cur; cur = ArrayList(); continue }
                val w = walls[r.wall]
                if (cur.isEmpty()) cur += proj(w, pts[r.k0])
                val next = runs[(startAt + j + 1) % runs.size]
                if (j + 1 < runs.size && next.wall >= 0 && next.wall != r.wall) cur += corner(w, walls[next.wall], pts[next.k0])
                else cur += proj(w, pts[r.k1])
            }
            if (cur.size >= 2) chains += cur
        }
        return LiveRoom(floorY, ceilY, outlinePts, chains, outlinePts.isNotEmpty(), if (outlinePts.isNotEmpty()) BINS else coverDeg, c, usedWalls)
    }

    /** Distance from [v] to the nearest wall facing it in direction [bin], or 0 when none. */
    private fun nearestHit(walls: List<Wall>, v: Vec2, bin: Int): Double {
        val a = (bin + 0.5) / BINS * 2 * PI - PI
        val r = Vec2(cos(a), sin(a))
        var best = Double.MAX_VALUE
        for (w in walls) {
            val den = r dot w.nIn
            if (den >= -1e-6) continue
            if (((v - w.p0) dot w.nIn) <= 0) continue
            val t = (w.d - (v dot w.nIn)) / den
            if (t <= 0.05 || t >= best) continue
            val along = (v + r * t - w.p0) dot w.u
            if (along < w.t0 - EXTEND || along > w.t1 + EXTEND) continue
            best = t
        }
        return if (best == Double.MAX_VALUE) 0.0 else best
    }

    /** Edge cells of [mask] in order round its outside (Moore-neighbour tracing). */
    private fun trace(mask: BooleanArray, gw: Int, gh: Int): List<Int> {
        val s0 = mask.indexOfFirst { it }; if (s0 < 0) return emptyList()
        fun inside(x: Int, z: Int) = x in 0 until gw && z in 0 until gh && mask[z * gw + x]
        val sx = s0 % gw; val sz = s0 / gw
        val out = ArrayList<Int>(); out += s0
        var cx = sx; var cz = sz; var back = 4          // came from the west
        val maxSteps = 4 * (gw + gh) * 8
        for (step in 0 until maxSteps) {
            var moved = false
            for (k in 1..8) {
                val d = (back + k) % 8
                val nx = cx + D8[d].first; val nz = cz + D8[d].second
                if (inside(nx, nz)) {
                    val pd = (back + k - 1) % 8
                    val px = cx + D8[pd].first; val pz = cz + D8[pd].second
                    cx = nx; cz = nz
                    back = D8.indexOf((px - cx) to (pz - cz))
                    moved = true; break
                }
            }
            if (!moved || (cx == sx && cz == sz)) break
            out += cz * gw + cx
        }
        return out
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

    /** Runs of one wall shorter than [minLen] (stray matches) become unknown. Cyclic. */
    private fun cleanShortRuns(ids: IntArray, minLen: Int) {
        val n = ids.size
        if (n == 0) return
        val copy = ids.copyOf()
        val first = (0 until n).firstOrNull { copy[it] != copy[(it - 1 + n) % n] } ?: return
        var k = 0
        while (k < n) {
            val i = (first + k) % n; val id = copy[i]
            var len = 1
            while (len < n - k && copy[(i + len) % n] == id) len++
            if (id >= 0 && len < minLen) for (t in 0 until len) ids[(i + t) % n] = -1
            k += len
        }
    }

    /** Unknown stretches up to [gap] long between walls are shared out to the walls on each side. Cyclic. */
    private fun bridge(ids: IntArray, gap: Int) {
        val n = ids.size
        if (ids.none { it >= 0 } || ids.all { it >= 0 }) return
        val start = (0 until n).first { ids[it] >= 0 }
        var k = 0
        while (k < n) {
            val i = (start + k) % n
            if (ids[i] >= 0) { k++; continue }
            var len = 0
            while (len < n && ids[(i + len) % n] < 0) len++
            if (len <= gap) {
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
        private val IDENTITY = floatArrayOf(1f, 0f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 0f, 1f)
        private const val CEIL_CELL = 0.25
        private const val COFF = 1L shl 20             // 21 bits each way: ±262 km in 25 cm cells
        private val N4 = listOf(1 to 0, -1 to 0, 0 to 1, 0 to -1)
        // grid steps, turning one way round: E, SE, S, SW, W, NW, N, NE
        private val D8 = listOf(1 to 0, 1 to 1, 0 to 1, -1 to 1, -1 to 0, -1 to -1, 0 to -1, 1 to -1)
        private const val EXTEND = 0.3
        // a gap up to this wide in one wall line is bridged (a doorway or a patch with no depth), wider gaps split it
        private const val MAX_DOOR_GAP = 1.2
        private const val HIST_MIN = -8.0
        private const val HIST_BIN = 0.02
        private const val HIST_BINS = 800
        private const val OFF = 1L shl 27
    }
}
