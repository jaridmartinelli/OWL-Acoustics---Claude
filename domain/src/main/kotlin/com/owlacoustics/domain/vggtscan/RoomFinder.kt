package com.owlacoustics.domain.vggtscan

import com.owlacoustics.domain.geometry.Vec2
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/**
 * Finds floor, ceiling and the four main walls in a VGGT point cloud (model units, no real size), then sets real
 * size from the ceiling height the user typed (U-12). Port of `tools/vggt_room/vggt_room.py room_from_points`, with
 * one change: each wall position is refined to the median of the wall points near its histogram peak, so a tiny
 * shift in the points cannot jump a wall by a whole histogram bin.
 *
 * Everything is deterministic for a given [RoomFinder.Settings.seed].
 */
object RoomFinder {

    data class Settings(
        val keepFraction: Double = 0.55,     // most confident share of pixels kept
        val voxel: Double = 0.004,           // × scene scale
        val planeTolerance: Double = 0.008,  // × scene scale
        val planeIterations: Int = 3000,
        val maxPlanes: Int = 10,
        val normalRadius: Double = 0.03,     // × scene scale
        val bin: Double = 0.01,              // × scene scale
        val seed: Int = 0,
    )

    /** VGGT output for one capture. [points] is x,y,z per pixel; [confidence] one value per pixel. */
    class Input(
        val points: FloatArray,
        val confidence: FloatArray,
        /** Camera centres in model coordinates, x,y,z per frame. */
        val cameraCentres: DoubleArray,
        /** Each camera's image "down" direction in model coordinates (R^T · (0,1,0)), x,y,z per frame. */
        val cameraDown: DoubleArray,
    ) {
        init {
            require(points.size == confidence.size * 3) { "points must be 3 values per confidence value" }
            require(cameraCentres.size == cameraDown.size && cameraCentres.size % 3 == 0 && cameraCentres.isNotEmpty())
        }
    }

    enum class Basis { TYPED_CEILING, NONE }

    data class Result(
        val floorFound: Boolean,
        val ceilingFound: Boolean,
        /** Model units. */
        val ceilingMinusFloor: Double?,
        val cameraAboveFloor: Double?,
        val lengthX: Double?,
        val lengthY: Double?,
        /** Wall angle in the horizontal plane (radians) and wall positions along the two axes, model units. */
        val axisAngle: Double,
        val wallsX: Pair<Double?, Double?>,
        val wallsY: Pair<Double?, Double?>,
        val wallPoints: Int,
        val error: String? = null,
        /** Right-angle outline (any number of corners) in the room-aligned plan frame, model units; null if not closed. */
        val outline: List<Vec2>? = null,
        /** Up to [PLAN_SAMPLE] wall points (x, y interleaved) and the camera position, same frame, for drawing. */
        val planPoints: FloatArray = FloatArray(0),
        val planCamera: Vec2? = null,
        /** Directions (of 360, seen from the camera) where walls were found; the outline needs all of them. */
        val outlineDirections: Int = 0,
    ) {
        /** Outline corners in metres from the typed ceiling height, or null. */
        fun outlineMetres(typedCeilingMetres: Double): List<Vec2>? {
            val k = metresPerUnit(typedCeilingMetres) ?: return null
            return outline?.map { it * k }
        }

        /** Metres per model unit from the typed ceiling height; null when floor or ceiling was not found. */
        fun metresPerUnit(typedCeilingMetres: Double): Double? =
            ceilingMinusFloor?.takeIf { it > 0 }?.let { typedCeilingMetres / it }

        fun basis() = if (ceilingMinusFloor != null && ceilingMinusFloor > 0) Basis.TYPED_CEILING else Basis.NONE

        /** Room size in metres, or null with [error]/[basis] explaining why (the app then asks for one wall length). */
        fun sizeMetres(typedCeilingMetres: Double): Pair<Double, Double>? {
            val k = metresPerUnit(typedCeilingMetres) ?: return null
            val a = lengthX ?: return null
            val b = lengthY ?: return null
            return a * k to b * k
        }
    }

    // ------------------------------------------------------------------ small vector helpers

    private fun dot(a: DoubleArray, b: DoubleArray) = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    private fun cross(a: DoubleArray, b: DoubleArray) =
        doubleArrayOf(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
    private fun unit(a: DoubleArray): DoubleArray { val n = sqrt(dot(a, a)) + 1e-12; return doubleArrayOf(a[0] / n, a[1] / n, a[2] / n) }
    private fun median(v: DoubleArray): Double { if (v.isEmpty()) return 0.0; val s = v.sortedArray(); val m = s.size / 2
        return if (s.size % 2 == 1) s[m] else (s[m - 1] + s[m]) / 2 }
    private fun quantile(v: FloatArray, q: Double): Float { val s = v.sortedArray(); return s[((s.size - 1) * q).toInt().coerceIn(0, s.size - 1)] }

    private data class Plane(val normal: DoubleArray, val height: Double, val count: Int)

    fun find(input: Input, settings: Settings = Settings()): Result {
        val rnd = Random(settings.seed)
        val nPix = input.confidence.size
        val thr = quantile(input.confidence, 1 - settings.keepFraction)
        val S = input.cameraCentres.size / 3
        val cams = Array(S) { doubleArrayOf(input.cameraCentres[3 * it], input.cameraCentres[3 * it + 1], input.cameraCentres[3 * it + 2]) }
        val camC = DoubleArray(3).also { c -> cams.forEach { for (k in 0..2) c[k] += it[k] / S } }

        // confident points
        val kept = ArrayList<DoubleArray>(nPix / 2)
        for (i in 0 until nPix) if (input.confidence[i] > thr) {
            val p = doubleArrayOf(input.points[3 * i].toDouble(), input.points[3 * i + 1].toDouble(), input.points[3 * i + 2].toDouble())
            if (p.all { it.isFinite() }) kept.add(p)
        }
        if (kept.size < 500) return empty("too few confident points")
        val scale = median(DoubleArray(kept.size) { i -> val p = kept[i]; sqrt((p[0] - camC[0]).let { it * it } + (p[1] - camC[1]).let { it * it } + (p[2] - camC[2]).let { it * it }) })
        var up = unit(DoubleArray(3).also { d -> for (f in 0 until S) for (k in 0..2) d[k] -= input.cameraDown[3 * f + k] / S })

        // voxel downsample (mean per occupied cell)
        val Q = voxelDown(kept, settings.voxel * scale)
        val nAll = Q.size

        // horizontal planes by RANSAC
        val planes = ArrayList<Plane>()
        var rest = Q.indices.toMutableList()
        val tol = settings.planeTolerance * scale
        repeat(settings.maxPlanes) {
            if (rest.size < 0.03 * nAll) return@repeat
            val (n, inl) = ransacPlane(Q, rest, tol, settings.planeIterations, rnd) ?: return@repeat
            var nn = n
            if (abs(dot(nn, up)) > 0.95 && inl.size > 0.015 * nAll) {
                if (dot(nn, up) < 0) nn = doubleArrayOf(-nn[0], -nn[1], -nn[2])
                planes.add(Plane(nn, median(DoubleArray(inl.size) { dot(Q[inl[it]], nn) }), inl.size))
            }
            val inSet = inl.toHashSet()
            rest = rest.filterNot { it in inSet }.toMutableList()
        }
        var camH = median(DoubleArray(S) { dot(cams[it], up) })
        val floorP = planes.filter { it.height < camH - 0.05 * scale }.minByOrNull { it.height }
        val ceilP = planes.filter { it.height > camH + 0.05 * scale }.maxByOrNull { it.count }
        (floorP ?: ceilP)?.let { ref ->
            up = ref.normal
            camH = median(DoubleArray(S) { dot(cams[it], up) })
        }
        val hf = floorP?.height
        val hc = ceilP?.height

        // horizontal axes
        val e1 = unit(cross(up, if (abs(up[0]) < 0.9) doubleArrayOf(1.0, 0.0, 0.0) else doubleArrayOf(0.0, 1.0, 0.0)))
        val e2 = cross(up, e1)

        // band of wall above furniture
        val h = DoubleArray(nAll) { dot(Q[it], up) }
        val band: (Double) -> Boolean = when {
            hc != null -> { val H = if (hf != null) hc - hf else (hc - camH) * 2; { x -> x > hc - 0.30 * H && x < hc - 0.025 * H } }
            hf != null -> { val ch = camH - hf; { x -> x > hf + 0.75 * ch && x < hf + 1.6 * ch } }
            else -> { x -> x > camH - 0.1 * scale && x < camH + 0.4 * scale }
        }
        val bandIdx = (0 until nAll).filter { band(h[it]) }
        val normals = estimateNormals(Q, bandIdx, settings.normalRadius * scale)
        val W = ArrayList<DoubleArray>(); val N = ArrayList<DoubleArray>()
        for ((j, i) in bandIdx.withIndex()) { val n = normals[j] ?: continue
            if (abs(dot(n, up)) < 0.25) { W.add(Q[i]); N.add(n) } }
        if (W.size < 200) return Result(floorP != null, ceilP != null, if (hc != null && hf != null) hc - hf else null,
            hf?.let { camH - it }, null, null, 0.0, null to null, null to null, W.size, "too few wall points near the ceiling")

        // dominant wall direction (4-fold symmetric mean of normal angles)
        var sx = 0.0; var sy = 0.0
        val u = DoubleArray(W.size); val v = DoubleArray(W.size); val nu = DoubleArray(W.size); val nv = DoubleArray(W.size)
        for (i in W.indices) { u[i] = dot(W[i], e1); v[i] = dot(W[i], e2); nu[i] = dot(N[i], e1); nv[i] = dot(N[i], e2)
            val a = atan2(nv[i], nu[i]); val w = hypot(nu[i], nv[i]); sx += w * cos(4 * a); sy += w * sin(4 * a) }
        val phi = atan2(sy, sx) / 4
        val c = cos(phi); val s = sin(phi)
        val x = DoubleArray(W.size) { c * u[it] + s * v[it] }
        val y = DoubleArray(W.size) { -s * u[it] + c * v[it] }
        val nx = DoubleArray(W.size) { c * nu[it] + s * nv[it] }
        val ny = DoubleArray(W.size) { -s * nu[it] + c * nv[it] }
        val cx = c * dot(camC, e1) + s * dot(camC, e2)
        val cy = -s * dot(camC, e1) + c * dot(camC, e2)
        val b = settings.bin * scale
        val wx = walls(x, nx, cx, b)
        val wy = walls(y, ny, cy, b)
        val lx = if (wx.first != null && wx.second != null) wx.second!! - wx.first!! else null
        val ly = if (wy.first != null && wy.second != null) wy.second!! - wy.first!! else null
        val fitted = RoomOutlineFit.fit(x, y, cx, cy)
        val stride = maxOf(1, (x.size + PLAN_SAMPLE - 1) / PLAN_SAMPLE)   // at most PLAN_SAMPLE points
        val plan = FloatArray(2 * ((x.size + stride - 1) / stride))
        var k = 0
        for (i in x.indices step stride) { plan[k++] = x[i].toFloat(); plan[k++] = y[i].toFloat() }
        return Result(floorP != null, ceilP != null, if (hc != null && hf != null) hc - hf else null,
            hf?.let { camH - it }, lx, ly, phi, wx, wy, W.size, outline = fitted.corners, planPoints = plan, planCamera = Vec2(cx, cy),
            outlineDirections = fitted.coveredDirections)
    }

    private const val SCORE_SAMPLE = 4000
    const val PLAN_SAMPLE = 4000

    private fun empty(why: String) = Result(false, false, null, null, null, null, 0.0, null to null, null to null, 0, why)

    /** Strongest wall on each side of the camera along one axis; position = median of nearby wall points. */
    internal fun walls(coord: DoubleArray, normalComp: DoubleArray, centre: Double, bin: Double): Pair<Double?, Double?> {
        val vals = coord.indices.filter { abs(normalComp[it]) > 0.85 }.map { coord[it] }.toDoubleArray()
        if (vals.size < 50) return null to null
        val lo = vals.min() - 3 * bin; val hi = vals.max() + 3 * bin
        val nb = max(10, ((hi - lo) / bin).toInt())
        val raw = DoubleArray(nb)
        for (t in vals) raw[((t - lo) / (hi - lo) * nb).toInt().coerceIn(0, nb - 1)] += 1.0
        val k = doubleArrayOf(1.0, 2.0, 3.0, 2.0, 1.0)
        val hist = DoubleArray(nb) { i -> var acc = 0.0; for (j in -2..2) { val q = i + j; if (q in 0 until nb) acc += k[j + 2] * raw[q] }; acc / 9 }
        val mid = { i: Int -> lo + (i + 0.5) * (hi - lo) / nb }
        val peaks = (1 until nb - 1).filter { hist[it] >= hist[it - 1] && hist[it] > hist[it + 1] && hist[it] > 0 }
        fun refine(i: Int?): Double? {
            i ?: return null
            val m = mid(i)
            val near = vals.filter { abs(it - m) <= 1.5 * bin }.toDoubleArray()
            return if (near.isEmpty()) m else median(near)
        }
        val left = peaks.filter { mid(it) < centre }.maxByOrNull { hist[it] }
        val right = peaks.filter { mid(it) > centre }.maxByOrNull { hist[it] }
        return refine(left) to refine(right)
    }

    private fun voxelDown(pts: List<DoubleArray>, cell: Double): List<DoubleArray> {
        val acc = HashMap<Long, DoubleArray>()
        for (p in pts) {
            val key = cellKey(floor(p[0] / cell).toLong(), floor(p[1] / cell).toLong(), floor(p[2] / cell).toLong())
            val a = acc.getOrPut(key) { DoubleArray(4) }
            a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3] += 1.0
        }
        // stable order: sort by key so the same input gives the same list
        return acc.entries.sortedBy { it.key }.map { (_, a) -> doubleArrayOf(a[0] / a[3], a[1] / a[3], a[2] / a[3]) }
    }

    private fun cellKey(x: Long, y: Long, z: Long): Long =
        ((x + 0x100000) and 0x1FFFFF) or (((y + 0x100000) and 0x1FFFFF) shl 21) or (((z + 0x100000) and 0x1FFFFF) shl 42)

    /** RANSAC plane: candidates scored on a fixed random sample (speed on phones), inliers taken from all points. */
    private fun ransacPlane(Q: List<DoubleArray>, idx: List<Int>, tol: Double, iters: Int, rnd: Random): Pair<DoubleArray, List<Int>>? {
        if (idx.size < 3) return null
        val sample = if (idx.size <= SCORE_SAMPLE) idx else List(SCORE_SAMPLE) { idx[rnd.nextInt(idx.size)] }
        var bestN: DoubleArray? = null; var bestD = 0.0; var bestCount = -1
        repeat(iters) {
            val a = Q[idx[rnd.nextInt(idx.size)]]; val b = Q[idx[rnd.nextInt(idx.size)]]; val c = Q[idx[rnd.nextInt(idx.size)]]
            val n0 = cross(doubleArrayOf(b[0] - a[0], b[1] - a[1], b[2] - a[2]), doubleArrayOf(c[0] - a[0], c[1] - a[1], c[2] - a[2]))
            val len = sqrt(dot(n0, n0)); if (len < 1e-12) return@repeat
            val n = doubleArrayOf(n0[0] / len, n0[1] / len, n0[2] / len); val d = dot(n, a)
            var cnt = 0
            for (i in sample) if (abs(dot(Q[i], n) - d) < tol) cnt++
            if (cnt > bestCount) { bestCount = cnt; bestN = n; bestD = d }
        }
        val n = bestN ?: return null
        return n to idx.filter { abs(dot(Q[it], n) - bestD) < tol }
    }

    /** Surface normal per point from the smallest principal direction of its neighbours (null if < 6 neighbours). */
    private fun estimateNormals(Q: List<DoubleArray>, idx: List<Int>, radius: Double): Array<DoubleArray?> {
        val grid = HashMap<Long, MutableList<Int>>()
        for (i in idx) { val p = Q[i]; grid.getOrPut(cellKey(floor(p[0] / radius).toLong(), floor(p[1] / radius).toLong(), floor(p[2] / radius).toLong())) { ArrayList() }.add(i) }
        val r2 = radius * radius
        return Array(idx.size) { j ->
            val p = Q[idx[j]]
            val gx = floor(p[0] / radius).toLong(); val gy = floor(p[1] / radius).toLong(); val gz = floor(p[2] / radius).toLong()
            val nb = ArrayList<DoubleArray>()
            for (dx in -1..1) for (dy in -1..1) for (dz in -1..1) grid[cellKey(gx + dx, gy + dy, gz + dz)]?.forEach { q ->
                val o = Q[q]; val ddx = o[0] - p[0]; val ddy = o[1] - p[1]; val ddz = o[2] - p[2]
                if (ddx * ddx + ddy * ddy + ddz * ddz <= r2) nb.add(o) }
            if (nb.size < 6) null else smallestEigenvector(covariance(nb.take(30)))
        }
    }

    private fun covariance(pts: List<DoubleArray>): DoubleArray {
        val m = DoubleArray(3); pts.forEach { for (k in 0..2) m[k] += it[k] / pts.size }
        val c = DoubleArray(9)
        for (p in pts) for (a in 0..2) for (b in 0..2) c[a * 3 + b] += (p[a] - m[a]) * (p[b] - m[b])
        return c
    }

    /** Jacobi eigen-decomposition of a symmetric 3×3 matrix; returns the eigenvector of the smallest eigenvalue. */
    internal fun smallestEigenvector(m: DoubleArray): DoubleArray {
        val a = m.copyOf(); val v = doubleArrayOf(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0)
        repeat(30) {
            var p = 0; var q = 1; var big = abs(a[1])
            if (abs(a[2]) > big) { p = 0; q = 2; big = abs(a[2]) }
            if (abs(a[5]) > big) { p = 1; q = 2; big = abs(a[5]) }
            if (big < 1e-15) return@repeat
            val app = a[p * 3 + p]; val aqq = a[q * 3 + q]; val apq = a[p * 3 + q]
            val theta = 0.5 * atan2(2 * apq, aqq - app)
            val cs = cos(theta); val sn = sin(theta)
            for (k in 0..2) { val akp = a[k * 3 + p]; val akq = a[k * 3 + q]
                a[k * 3 + p] = cs * akp - sn * akq; a[k * 3 + q] = sn * akp + cs * akq }
            for (k in 0..2) { val apk = a[p * 3 + k]; val aqk = a[q * 3 + k]
                a[p * 3 + k] = cs * apk - sn * aqk; a[q * 3 + k] = sn * apk + cs * aqk }
            for (k in 0..2) { val vkp = v[k * 3 + p]; val vkq = v[k * 3 + q]
                v[k * 3 + p] = cs * vkp - sn * vkq; v[k * 3 + q] = sn * vkp + cs * vkq }
        }
        val i = (0..2).minByOrNull { a[it * 3 + it] }!!
        return unit(doubleArrayOf(v[i], v[3 + i], v[6 + i]))
    }
}
