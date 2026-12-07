package com.owlacoustics.domain.vggtscan

import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Option C (lab method 10C): VGGT on two photos at a time while the person turns, joined into one room as the photos
 * arrive, so the room grows step by step instead of appearing after one long run.
 *
 * Window w holds photos (w−1, w). Each window has its own coordinates (photo w−1's camera) and its own unit of length.
 * Joined coordinates are photo 0's camera (VGGT convention: x right, y down, z forward) in window 1's unit.
 *  - Turn and shift from photo w−1 to photo w come from the window's two cameras.
 *  - The unit change between windows comes from the photo they share: the median ratio of its two depth maps over
 *    pixels that are confident in both.
 *  - The closing window (last photo, photo 0) measures what is left over after a full turn (turn, unit and position
 *    error) and spreads it evenly along the chain, photo by photo, when it is small enough to be drift rather than
 *    a failed window ([ClosureLimits]).
 * Each photo's 3D points come from one window: photo 0 from window 1, photo k from window k.
 */
class PairChain(val height: Int, val width: Int) {

    /** One VGGT run on photos [a] and [b]: pose encoding 2 × 9, depth and confidence 2 × height × width. */
    class Window(val a: Int, val b: Int, val poseEnc: FloatArray, val depth: FloatArray, val conf: FloatArray,
                 /** The phone's focal length for the two photos in model pixels; null = VGGT's own guess. */
                 val focalPx: DoubleArray? = null)

    /** Photo k in joined coordinates: rotation camera → joined (row-major 3 × 3), camera centre, and the factor from
     *  its depth map's unit to the joined unit. */
    class Pose(val rot: DoubleArray, val centre: DoubleArray, val scale: Double) {
        /** Image "down" (camera +y) in joined coordinates. */
        fun down() = doubleArrayOf(rot[1], rot[4], rot[7])
    }

    class ClosureLimits(val maxTurnDeg: Double = 20.0, val maxUnitChange: Double = 0.25)

    /** What the closing window found: leftover turn (degrees), unit ratio, position error (joined units); applied or not. */
    class Closure(val turnDeg: Double, val unitRatio: Double, val shift: Double, val applied: Boolean, val why: String)

    private val plane = height * width
    private val windows = ArrayList<Window>()
    private val rel = ArrayList<Pair<DoubleArray, DoubleArray>>()   // window w: rotation and shift of photo b in photo a's camera
    private val unit = ArrayList<Double>()                           // window w's unit in joined units
    private var closing: Window? = null
    var closure: Closure? = null; private set
    /** Steps that fell back to an assumption (shown with the result). */
    val warnings = ArrayList<String>()
    private var poses: List<Pose> = emptyList()

    /** Number of photos joined so far. */
    val photos get() = if (windows.isEmpty()) 0 else windows.size + 1

    init { require(height > 0 && width > 0) }

    /** Adds the next window (photos k−1, k). Window 1 must be (0, 1). */
    fun add(w: Window) {
        require(closing == null) { "chain already closed" }
        require(w.a == windows.size && w.b == windows.size + 1) { "expected window (${windows.size}, ${windows.size + 1}), got (${w.a}, ${w.b})" }
        check(w)
        val (r, t) = relative(w)
        var s = if (windows.isEmpty()) 1.0 else unit.last() * depthRatio(windows.last(), 1, w, 0)
        if (!s.isFinite() || s <= 0) {                    // no shared confident pixels: keep the previous unit
            s = unit.lastOrNull() ?: 1.0
            warnings += "photos ${w.a + 1} and ${w.b + 1}: unit change not measurable, previous unit kept"
        }
        windows += w; rel += r to t; unit += s
        poses = chain(unit, null)
    }

    /** Adds the closing window (last photo, photo 0) and spreads the leftover error if [limits] allow. */
    fun close(w: Window, limits: ClosureLimits = ClosureLimits()) {
        require(closing == null) { "chain already closed" }
        require(photos >= 3 && w.a == photos - 1 && w.b == 0) { "expected closing window (${photos - 1}, 0)" }
        check(w)
        closing = w
        val n = photos
        val (rc, tc) = relative(w)
        val sc = unit.last() * depthRatio(windows.last(), 1, w, 0)
        // unit error round the loop: photo 0's depth through the chain vs its first depth
        val g = depthRatio(windows.first(), 0, w, 1) / sc
        val raw = chain(unit, null)
        val turn = mul(raw[n - 1].rot, rc)
        val turnDeg = Math.toDegrees(angle(turn))
        val end = add3(raw[n - 1].centre, scale3(mulV(raw[n - 1].rot, tc), sc))
        val shift = norm(end)
        val unitChange = abs(g - 1.0)
        if (turnDeg > limits.maxTurnDeg || unitChange > limits.maxUnitChange || !g.isFinite()) {
            closure = Closure(turnDeg, g, shift, false,
                if (!g.isFinite()) "closing window had no shared confident pixels"
                else if (turnDeg > limits.maxTurnDeg) "turn left over after the full circle %.1f° is too large to be drift".format(turnDeg)
                else "unit change round the loop %.0f %% is too large to be drift".format(100 * unitChange))
            return
        }
        // 1. unit: each of the n links round the loop gets g^(1/n)
        val fixedUnit = ArrayList<Double>(unit.size)
        for (i in unit.indices) fixedUnit += unit[i] * exp(ln(g) * i / n)
        val scFixed = sc * exp(ln(g) * (n - 1) / n)
        // 2. turn: photo k gets k/n of the leftover turn taken back
        val axis = axisOf(turn)
        val fixRot = { k: Int -> rotation(axis, -angle(turn) * k / n) }
        val turned = chain(fixedUnit, fixRot)
        // 3. position: what is left at the end of the loop, spread linearly
        val end2 = add3(turned[n - 1].centre, scale3(mulV(turned[n - 1].rot, tc), scFixed))
        poses = turned.mapIndexed { k, p -> Pose(p.rot, add3(p.centre, scale3(end2, -k.toDouble() / n)), p.scale) }
        closure = Closure(turnDeg, g, shift, true, "spread over ${n} links")
    }

    fun poses(): List<Pose> = poses

    /** Joined points of every photo, for [RoomFinder]. */
    fun roomInput(): RoomFinder.Input {
        val n = photos
        require(n >= 2)
        val pts = FloatArray(n * plane * 3); val conf = FloatArray(n * plane)
        val centres = DoubleArray(n * 3); val downs = DoubleArray(n * 3)
        for (k in 0 until n) {
            val p = poses[k]
            p.centre.copyInto(centres, k * 3); p.down().copyInto(downs, k * 3)
            val (w, slot) = source(k)
            val c = camera(w, slot)
            val base = slot * plane
            for (v in 0 until height) for (u in 0 until width) {
                val i = v * width + u
                val d = w.depth[base + i].toDouble() * p.scale
                val x = (u - c.cx) / c.fx * d; val y = (v - c.cy) / c.fy * d
                val o = (k * plane + i) * 3
                pts[o] = (p.rot[0] * x + p.rot[1] * y + p.rot[2] * d + p.centre[0]).toFloat()
                pts[o + 1] = (p.rot[3] * x + p.rot[4] * y + p.rot[5] * d + p.centre[1]).toFloat()
                pts[o + 2] = (p.rot[6] * x + p.rot[7] * y + p.rot[8] * d + p.centre[2]).toFloat()
                conf[k * plane + i] = w.conf[base + i]
            }
        }
        return RoomFinder.Input(pts, conf, centres, downs)
    }

    /**
     * Wire mesh for display: a grid every [step] pixels over each photo's depth map, joined to its right and lower
     * neighbours unless the depth jumps by more than [maxJump] (an edge between objects) or a point is not confident
     * (below the photo's median confidence). Returns segment end points x, y, z, x, y, z in joined coordinates.
     */
    fun wire(step: Int = 12, maxJump: Double = 0.12): FloatArray {
        val out = ArrayList<Float>()
        for (k in 0 until photos) {
            val p = poses[k]
            val (w, slot) = source(k)
            val c = camera(w, slot)
            val base = slot * plane
            val thr = median(FloatArray(plane) { w.conf[base + it] })
            val cols = (width - 1) / step + 1; val rows = (height - 1) / step + 1
            val g = arrayOfNulls<DoubleArray>(cols * rows); val dg = DoubleArray(cols * rows)
            for (r in 0 until rows) for (q in 0 until cols) {
                val u = minOf(width - 1, step / 2 + q * step); val v = minOf(height - 1, step / 2 + r * step)
                val i = v * width + u
                val d = w.depth[base + i].toDouble()
                if (d <= 0 || !d.isFinite() || w.conf[base + i] < thr) continue
                val ds = d * p.scale
                val x = (u - c.cx) / c.fx * ds; val y = (v - c.cy) / c.fy * ds
                g[r * cols + q] = doubleArrayOf(p.rot[0] * x + p.rot[1] * y + p.rot[2] * ds + p.centre[0],
                    p.rot[3] * x + p.rot[4] * y + p.rot[5] * ds + p.centre[1], p.rot[6] * x + p.rot[7] * y + p.rot[8] * ds + p.centre[2])
                dg[r * cols + q] = d
            }
            fun join(i: Int, j: Int) {
                val a = g[i] ?: return; val b = g[j] ?: return
                if (abs(dg[i] - dg[j]) > maxJump * minOf(dg[i], dg[j])) return
                for (x in a) out += x.toFloat(); for (x in b) out += x.toFloat()
            }
            for (r in 0 until rows) for (q in 0 until cols) {
                if (q + 1 < cols) join(r * cols + q, r * cols + q + 1)
                if (r + 1 < rows) join(r * cols + q, (r + 1) * cols + q)
            }
        }
        return out.toFloatArray()
    }

    // ---- internals ----

    private fun check(w: Window) {
        require(w.poseEnc.size == 18 && w.depth.size == 2 * plane && w.conf.size == 2 * plane) { "window sizes do not match ${height}×${width}" }
        require(w.focalPx == null || (w.focalPx.size == 2 && w.focalPx.all { it > 0 && it.isFinite() }))
    }

    private fun camera(w: Window, slot: Int) =
        if (w.focalPx != null) VggtGeometry.cameraWithFocal(w.poseEnc, slot * 9, height, width, w.focalPx[slot])
        else VggtGeometry.camera(w.poseEnc, slot * 9, height, width)

    /** Window [k] or window 1 for photo 0, and the slot holding the photo. */
    private fun source(k: Int): Pair<Window, Int> = if (k == 0) windows[0] to 0 else windows[k - 1] to 1

    /** Photo b's camera in photo a's camera: rotation R_a R_bᵀ and shift t_a − R_a R_bᵀ t_b (window units). */
    private fun relative(w: Window): Pair<DoubleArray, DoubleArray> {
        val ca = VggtGeometry.camera(w.poseEnc, 0, height, width); val cb = VggtGeometry.camera(w.poseEnc, 9, height, width)
        val r = mul(ca.r, transpose(cb.r))
        val t = DoubleArray(3) { ca.t[it] } .also { val rt = mulV(r, cb.t); for (i in 0..2) it[i] -= rt[i] }
        return r to t
    }

    /** Median of depth(w1, s1) / depth(w2, s2) over pixels confident (top half) in both: the same photo in two windows. */
    private fun depthRatio(w1: Window, s1: Int, w2: Window, s2: Int): Double {
        val b1 = s1 * plane; val b2 = s2 * plane
        val t1 = median(FloatArray(plane) { w1.conf[b1 + it] }); val t2 = median(FloatArray(plane) { w2.conf[b2 + it] })
        val r = ArrayList<Double>(plane / 2)
        for (i in 0 until plane) {
            val d1 = w1.depth[b1 + i]; val d2 = w2.depth[b2 + i]
            if (w1.conf[b1 + i] >= t1 && w2.conf[b2 + i] >= t2 && d1 > 0 && d2 > 0 && d1.isFinite() && d2.isFinite()) r += d1.toDouble() / d2
        }
        if (r.size < 50) return Double.NaN
        r.sort()
        return r[r.size / 2]
    }

    /** Joined poses from window turns and shifts; [fix] (photo index → rotation) is applied on the joined side. */
    private fun chain(units: List<Double>, fix: ((Int) -> DoubleArray)?): List<Pose> {
        val out = ArrayList<Pose>()
        var a = identity(); var o = DoubleArray(3)
        out += Pose(a, o, 1.0)
        for (w in rel.indices) {
            val (r, t) = rel[w]
            val aFixed = fix?.let { mul(it(w), a) } ?: a              // photo w (= this window's a) as corrected
            o = add3(o, scale3(mulV(aFixed, t), units[w]))
            a = mul(a, r)
            val b = w + 1
            out += Pose(fix?.let { mul(it(b), a) } ?: a, o, units[w])
        }
        return out
    }

    companion object {
        internal fun identity() = doubleArrayOf(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0)
        internal fun transpose(m: DoubleArray) = doubleArrayOf(m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8])
        internal fun mul(a: DoubleArray, b: DoubleArray) = DoubleArray(9) { i -> val r = i / 3; val c = i % 3
            a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c] }
        internal fun mulV(a: DoubleArray, v: DoubleArray) = DoubleArray(3) { r -> a[3 * r] * v[0] + a[3 * r + 1] * v[1] + a[3 * r + 2] * v[2] }
        private fun add3(a: DoubleArray, b: DoubleArray) = DoubleArray(3) { a[it] + b[it] }
        private fun scale3(a: DoubleArray, s: Double) = DoubleArray(3) { a[it] * s }
        private fun norm(a: DoubleArray) = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])
        private fun median(v: FloatArray): Float { val s = v.sortedArray(); return s[s.size / 2] }

        /** Rotation angle of [m] (radians). */
        internal fun angle(m: DoubleArray) = acos(((m[0] + m[4] + m[8] - 1) / 2).coerceIn(-1.0, 1.0))

        /** Unit rotation axis of [m] (any unit vector when the angle is ~0). */
        internal fun axisOf(m: DoubleArray): DoubleArray {
            val v = doubleArrayOf(m[7] - m[5], m[2] - m[6], m[3] - m[1])
            val n = norm(v)
            return if (n < 1e-12) doubleArrayOf(0.0, 0.0, 1.0) else scale3(v, 1 / n)
        }

        /** Rodrigues: rotation by [theta] radians about unit [k]. */
        internal fun rotation(k: DoubleArray, theta: Double): DoubleArray {
            val c = cos(theta); val s = sin(theta); val v = 1 - c
            val (x, y, z) = Triple(k[0], k[1], k[2])
            return doubleArrayOf(
                c + x * x * v, x * y * v - z * s, x * z * v + y * s,
                y * x * v + z * s, c + y * y * v, y * z * v - x * s,
                z * x * v - y * s, z * y * v + x * s, c + z * z * v)
        }
    }
}
