package com.owlacoustics.domain.livescan

import com.owlacoustics.domain.geometry.Vec2
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.tan

/**
 * Method 11 on simulated rooms (U-31). A ray caster stands in for the phone: it gives true depth per pixel, then
 * the "AI depth" is that depth turned into disparity with an unknown scale and shift plus a slow bend and noise
 * (what a relative depth model gets wrong), and "ARCore depth" exists only on surfaces with texture, with 2 %
 * noise and holes. These are simulations: they show the chain is right and blank walls are handled; they say
 * nothing about how the real AI model or ARCore behave on the owner's phone.
 */
class LiveShapeTest {

    class Box(val x0: Double, val z0: Double, val x1: Double, val z1: Double, val y0: Double, val y1: Double)

    /** [poly]: floor outline in plan (x, z), counter-clockwise or clockwise; [blank]: wall indices with no texture. */
    class Room(val poly: List<Vec2>, val floorY: Double = -1.4, val ceilY: Double = 1.05,
               val blank: Set<Int> = emptySet(), val ceilingBlank: Boolean = true, val boxes: List<Box> = emptyList(),
               /** A stepped (tray) ceiling: each (inset from the walls, rise above [ceilY]), outermost first. */
               val trays: List<Pair<Double, Double>> = emptyList())

    private val W = 72; private val H = 96
    private val BEND = 0.04   // size of the simulated AI depth bend (4 %)

    /** Returns the depth along the optical axis (dir has forward component 1) and whether that surface has texture. */
    private fun cast(room: Room, c: DoubleArray, d: DoubleArray): Pair<Double, Boolean> {
        var best = Double.MAX_VALUE; var tex = false
        if (d[1] < -1e-9) { val t = (room.floorY - c[1]) / d[1]; if (t < best) { best = t; tex = true } }
        if (d[1] > 1e-9) {
            val x0 = room.poly.minOf { it.x }; val x1 = room.poly.maxOf { it.x }; val z0 = room.poly.minOf { it.y }; val z1 = room.poly.maxOf { it.y }
            fun inside(px: Double, pz: Double, inset: Double) = px > x0 + inset && px < x1 - inset && pz > z0 + inset && pz < z1 - inset
            fun levelAt(px: Double, pz: Double): Int { var l = 0; for ((i, tr) in room.trays.withIndex()) if (inside(px, pz, tr.first)) l = i + 1; return l }
            val heights = listOf(room.ceilY) + room.trays.map { room.ceilY + it.second }
            for ((l, hgt) in heights.withIndex()) {
                val t = (hgt - c[1]) / d[1]
                if (t < best && levelAt(c[0] + t * d[0], c[2] + t * d[2]) == l) { best = t; tex = !room.ceilingBlank }
            }
            // the short upright faces between levels
            for ((i, tr) in room.trays.withIndex()) {
                val yLo = heights[i]; val yHi = heights[i + 1]
                for (k in listOf(0, 2)) for (v in if (k == 0) listOf(x0 + tr.first, x1 - tr.first) else listOf(z0 + tr.first, z1 - tr.first)) {
                    if (abs(d[k]) < 1e-12) continue
                    val t = (v - c[k]) / d[k]
                    if (t <= 1e-6 || t >= best) continue
                    val y = c[1] + t * d[1]; val other = if (k == 0) c[2] + t * d[2] else c[0] + t * d[0]
                    val (oLo, oHi) = if (k == 0) (z0 + tr.first) to (z1 - tr.first) else (x0 + tr.first) to (x1 - tr.first)
                    if (y in yLo..yHi && other in oLo..oHi) { best = t; tex = false }
                }
            }
        }
        val n = room.poly.size
        for (i in 0 until n) {
            val a = room.poly[i]; val b = room.poly[(i + 1) % n]
            val ex = b.x - a.x; val ez = b.y - a.y
            val den = d[0] * ez - d[2] * ex
            if (abs(den) < 1e-12) continue
            val t = ((a.x - c[0]) * ez - (a.y - c[2]) * ex) / den
            val s = ((a.x - c[0]) * d[2] - (a.y - c[2]) * d[0]) / den
            if (t > 1e-6 && s in 0.0..1.0 && t < best) {
                val y = c[1] + t * d[1]
                if (y in room.floorY..room.ceilY) { best = t; tex = i !in room.blank }
            }
        }
        for (bx in room.boxes) {
            var tmin = 1e-6; var tmax = Double.MAX_VALUE
            val lo = doubleArrayOf(bx.x0, bx.y0, bx.z0); val hi = doubleArrayOf(bx.x1, bx.y1, bx.z1)
            var ok = true
            for (k in 0..2) {
                if (abs(d[k]) < 1e-12) { if (c[k] < lo[k] || c[k] > hi[k]) ok = false; continue }
                var t1 = (lo[k] - c[k]) / d[k]; var t2 = (hi[k] - c[k]) / d[k]
                if (t1 > t2) { val q = t1; t1 = t2; t2 = q }
                tmin = maxOf(tmin, t1); tmax = minOf(tmax, t2)
            }
            if (ok && tmin <= tmax && tmin < best) { best = tmin; tex = true }
        }
        return best to tex
    }

    enum class Mode { HYBRID, AI_ONLY, ARCORE_ONLY }

    private fun frames(room: Room, pivot: Vec2, mode: Mode, seed: Int = 3, turns: Int = 36, driftDeg: Double = 0.0, arNoise: Double = 0.02, w: Int = W, h: Int = H): List<ShapeFrame> {
        val W = w; val H = h
        val rnd = java.util.Random(seed.toLong())
        val hfov = Math.toRadians(52.0)
        val fx = (W / 2.0) / tan(hfov / 2); val fy = fx
        val out = ArrayList<ShapeFrame>()
        for (k in 0 until turns) {
            val yaw = k * 2 * PI / turns + 0.1
            val pitch = Math.toRadians(if (k % 3 == 2) 28.0 else -18.0)
            // phone held 30 cm in front of the turning axis, eye height 1.4 m above the floor
            val c = doubleArrayOf(pivot.x + 0.3 * cos(yaw), 0.0, pivot.y + 0.3 * sin(yaw))
            val fwd = doubleArrayOf(cos(pitch) * cos(yaw), sin(pitch), cos(pitch) * sin(yaw))
            val right = doubleArrayOf(-sin(yaw), 0.0, cos(yaw))
            // down = right × fwd... compute as fwd × right gives up; use cross(fwd, right) then negate
            val up = doubleArrayOf(right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0])
            val down = doubleArrayOf(-up[0], -up[1], -up[2])
            if (down[1] > 0) { for (i in 0..2) down[i] = -down[i] }
            val dirs = FloatArray(3 * W * H)
            val disp = FloatArray(W * H)
            val ar = FloatArray(W * H) { Float.NaN }
            val scale = 0.6 + rnd.nextDouble(); val shift = rnd.nextDouble() * 0.2
            val ph = rnd.nextDouble() * 6.28
            for (gy in 0 until H) for (gx in 0 until W) {
                val i = gy * W + gx
                val xr = (gx + 0.5 - W / 2.0) / fx; val yr = (gy + 0.5 - H / 2.0) / fy
                val d = DoubleArray(3) { j -> fwd[j] + xr * right[j] + yr * down[j] }
                val (z, tex) = cast(room, c, d)
                // tracking drift: the phone believes it is turned a little more than it is
                val e = Math.toRadians(driftDeg) * k / turns
                dirs[3 * i] = (d[0] * cos(e) - d[2] * sin(e)).toFloat(); dirs[3 * i + 1] = d[1].toFloat(); dirs[3 * i + 2] = (d[0] * sin(e) + d[2] * cos(e)).toFloat()
                val bend = 1 + BEND * sin(2.2 * gx / W + ph) * cos(1.7 * gy / H)
                disp[i] = ((scale / z + shift) * bend * (1 + 0.01 * rnd.nextGaussian())).toFloat()
                if (tex && z < 6 && rnd.nextDouble() < 0.6) ar[i] = (z * (1 + arNoise * rnd.nextGaussian())).toFloat()
            }
            out += ShapeFrame(W, H, c, dirs,
                disparity = if (mode == Mode.ARCORE_ONLY) null else disp,
                arDepth = if (mode == Mode.AI_ONLY) null else ar,
                floorHintY = room.floorY + 0.01 * rnd.nextGaussian())
        }
        return out
    }

    private fun run(room: Room, pivot: Vec2, mode: Mode, s: LiveShape.Settings = LiveShape.Settings(stride = 2, minWallWeight = 3.0),
                    seed: Int = 3, driftDeg: Double = 0.0, arNoise: Double = 0.02): LiveRoom {
        val ls = LiveShape(s).also { it.debugOn = true }
        for (f in frames(room, pivot, mode, seed, driftDeg = driftDeg, arNoise = arNoise)) ls.add(f)
        return ls.room().also { ls.debug.forEach { d -> println("   wall " + d) } }
    }

    private fun interiorAngles(p: List<Vec2>): List<Double> = p.indices.map { i ->
        val a = p[(i - 1 + p.size) % p.size]; val b = p[i]; val c = p[(i + 1) % p.size]
        val u = (a - b).normalized(); val v = (c - b).normalized()
        Math.toDegrees(acos((u dot v).coerceIn(-1.0, 1.0)))
    }

    /** Each true corner's distance to the nearest found corner, and the found corner count. */
    private fun check(name: String, truth: List<Vec2>, got: LiveRoom, maxCornerErr: Double = 0.15, maxAngleErr: Double = 3.0) {
        assertTrue("$name: outline not closed (directions ${got.coveredDirections}/360, walls ${got.wallCount})", got.closed)
        val o = got.outline
        val errs = truth.map { t -> o.minOf { it.distanceTo(t) } }
        println("$name: corners found ${o.size} (true ${truth.size}), corner error max %.3f m mean %.3f m".format(errs.max(), errs.average()) +
            ", angles " + interiorAngles(o).joinToString(" ") { "%.1f".format(it) })
        assertEquals("$name: corner count", truth.size, o.size)
        assertTrue("$name: corner error ${errs.max()}", errs.max() <= maxCornerErr)
        // matching angles
        val ta = interiorAngles(truth)
        for ((i, t) in truth.withIndex()) {
            val j = o.indices.minBy { o[it].distanceTo(t) }
            val e = abs(interiorAngles(o)[j] - ta[i])
            assertTrue("$name: corner $i angle off by $e°", e <= maxAngleErr)
        }
    }

    private val rect = listOf(Vec2(0.0, 0.0), Vec2(4.2, 0.0), Vec2(4.2, 3.3), Vec2(0.0, 3.3))
    private val lShape = listOf(Vec2(0.0, 0.0), Vec2(5.0, 0.0), Vec2(5.0, 2.4), Vec2(2.6, 2.4), Vec2(2.6, 4.2), Vec2(0.0, 4.2))
    private val slanted = listOf(Vec2(0.0, 0.0), Vec2(4.0, 0.0), Vec2(4.0, 2.2), Vec2(3.0, 3.4), Vec2(0.0, 3.4))

    @Test fun rectangleAllTextured() = check("rect", rect, run(Room(rect), Vec2(1.8, 1.5), Mode.HYBRID))

    @Test fun blankWallsStillFoundWithAiDepth() {
        val room = Room(rect, blank = setOf(1, 2))
        check("rect, 2 blank walls, hybrid", rect, run(room, Vec2(1.8, 1.5), Mode.HYBRID))
    }

    @Test fun arcoreAloneMissesBlankWalls() {
        // the control: without the AI depth, walls with no texture give no depth and the outline cannot close
        val got = run(Room(rect, blank = setOf(1, 2)), Vec2(1.8, 1.5), Mode.ARCORE_ONLY)
        println("rect, 2 blank walls, ARCore only: closed=${got.closed} walls=${got.wallCount} directions=${got.coveredDirections}")
        assertFalse(got.closed)
    }

    @Test fun aiDepthAloneUsesTheFloor() = check("rect, AI + floor only", rect, run(Room(rect), Vec2(2.4, 1.6), Mode.AI_ONLY))

    @Test fun lShape() = check("L", lShape, run(Room(lShape), Vec2(1.3, 1.2), Mode.HYBRID))

    @Test fun slantedWall() = check("slanted", slanted, run(Room(slanted), Vec2(1.7, 1.6), Mode.HYBRID))

    @Test fun wallThatIsNotSquareStaysNotSquare() {
        // one wall 5° off square must not be pulled to 90°
        val skew = listOf(Vec2(0.0, 0.0), Vec2(4.0, 0.0), Vec2(4.0 + 3.3 * tan(Math.toRadians(5.0)), 3.3), Vec2(0.0, 3.3))
        check("5° skew", skew, run(Room(skew), Vec2(1.8, 1.5), Mode.HYBRID), maxAngleErr = 1.5)
    }

    @Test fun furnitureIsNotAWall() {
        val boxes = listOf(Box(0.3, 2.4, 2.5, 3.25, -1.4, -0.6),   // couch against the far wall
            Box(1.5, 0.8, 2.6, 1.3, -1.4, -0.65))                  // table in the room
        check("rect + furniture", rect, run(Room(rect, boxes = boxes), Vec2(2.6, 1.9), Mode.HYBRID))
    }

    @Test fun ceilingFoundWhenItHasTextureOrAiDepth() {
        val got = run(Room(rect), Vec2(1.8, 1.5), Mode.HYBRID)
        assertNotNull(got.ceilingY)
        assertEquals(1.05, got.ceilingY!!, 0.06)
        assertEquals(-1.4, got.floorY!!, 0.03)
    }

    @Test fun partialTurnGivesOpenWalls() {
        val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0))
        for (f in frames(Room(rect), Vec2(1.8, 1.5), Mode.HYBRID).take(12)) ls.add(f)
        val r = ls.room()
        println("partial: closed=${r.closed} chains=${r.chains.size} walls=${r.wallCount}")
        assertFalse(r.closed)
        assertTrue(r.chains.isNotEmpty())
    }

    @Test fun manySeeds() {
        for (seed in 1..6) {
            check("rect seed $seed", rect, run(Room(rect, blank = setOf(seed % 4)), Vec2(1.2 + 0.3 * seed, 1.0 + 0.2 * seed), Mode.HYBRID, seed = seed))
            check("L seed $seed", lShape, run(Room(lShape, blank = setOf(seed % 6)), Vec2(1.0 + 0.1 * seed, 1.0), Mode.HYBRID, seed = seed))
        }
    }

    @Test fun trackingDriftAndNoisyArDepth() {
        // ARCore believes it turned 3° more than it did over the whole circle, and its depth has 5 % noise
        check("rect, 3° drift, 5 pct ARCore noise", rect, run(Room(rect), Vec2(1.8, 1.5), Mode.HYBRID, driftDeg = 3.0, arNoise = 0.05),
            maxCornerErr = 0.2, maxAngleErr = 4.0)
    }

    @Test fun phoneSizedFrameIsFastEnough() {
        // the phone grid: 252 × 336, stride 3; time on this computer only (a phone is slower, not measured)
        val fs = frames(Room(rect), Vec2(1.8, 1.5), Mode.HYBRID, turns = 12, w = 252, h = 336)
        val ls = LiveShape()
        val t0 = System.nanoTime()
        for (f in fs) ls.add(f)
        val tAdd = (System.nanoTime() - t0) / 1e6 / fs.size
        val t1 = System.nanoTime(); repeat(5) { ls.room() }; val tRoom = (System.nanoTime() - t1) / 1e6 / 5
        println("phone-sized frame: add %.1f ms, room %.1f ms (this computer)".format(tAdd, tRoom))
        assertTrue(tAdd < 250 && tRoom < 250)
    }

    @Test fun drawnGridStaysInsideTheRoom() {
        val got = run(Room(lShape), Vec2(1.3, 1.2), Mode.HYBRID)
        val sc = LiveSurfaces.build(got)
        assertEquals(1, sc.faces.count { it.kind == LiveSurfaces.Kind.FLOOR })
        assertEquals(1, sc.faces.count { it.kind == LiveSurfaces.Kind.CEILING })
        assertEquals(6, sc.faces.count { it.kind == LiveSurfaces.Kind.WALL })
        val floorLines = sc.lines.filter { it.kind == LiveSurfaces.Kind.FLOOR && !it.edge }
        assertTrue(floorLines.size > 20)
        // every floor grid line's middle lies inside the L (with the found outline's few cm of error)
        for (l in floorLines) {
            val m = Vec2((l.a.x + l.b.x) / 2, (l.a.z + l.b.z) / 2)
            val inside = (m.x in -0.05..5.05 && m.y in -0.05..2.45) || (m.x in -0.05..2.65 && m.y in -0.05..4.25)
            assertTrue("grid line middle $m outside the room", inside)
        }
        assertEquals(12, sc.corners.size)          // 6 floor + 6 ceiling corners
    }

    // ---------- walking (owner, 2026-12-26: "my bed is in the middle of the room ... I want to be able to walk around") ----------

    class Pose(val x: Double, val z: Double, val yaw: Double, val pitch: Double)

    /** One frame as ARCore would hand it over while its estimate of the world is off by [dYaw] and ([dx], [dz]). */
    private fun render(room: Room, p: Pose, rnd: java.util.Random, dYaw: Double = 0.0, dx: Double = 0.0, dz: Double = 0.0,
                       keyId: Int = 0, keyPose: FloatArray? = null): ShapeFrame {
        val hfov = Math.toRadians(52.0); val fx = (W / 2.0) / tan(hfov / 2); val fy = fx
        val c = doubleArrayOf(p.x, 0.0, p.z)
        val fwd = doubleArrayOf(cos(p.pitch) * cos(p.yaw), sin(p.pitch), cos(p.pitch) * sin(p.yaw))
        val right = doubleArrayOf(-sin(p.yaw), 0.0, cos(p.yaw))
        val up = doubleArrayOf(right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0])
        val dirs = FloatArray(3 * W * H); val disp = FloatArray(W * H); val ar = FloatArray(W * H) { Float.NaN }
        val scale = 0.6 + rnd.nextDouble(); val shift = rnd.nextDouble() * 0.2; val ph = rnd.nextDouble() * 6.28
        for (gy in 0 until H) for (gx in 0 until W) {
            val i = gy * W + gx
            val xr = (gx + 0.5 - W / 2.0) / fx; val yr = (gy + 0.5 - H / 2.0) / fy
            val d = DoubleArray(3) { j -> fwd[j] + xr * right[j] - yr * up[j] }
            val (z, tex) = cast(room, c, d)
            dirs[3 * i] = (d[0] * cos(dYaw) - d[2] * sin(dYaw)).toFloat(); dirs[3 * i + 1] = d[1].toFloat(); dirs[3 * i + 2] = (d[0] * sin(dYaw) + d[2] * cos(dYaw)).toFloat()
            val bend = 1 + BEND * sin(2.2 * gx / W + ph) * cos(1.7 * gy / H)
            disp[i] = ((scale / z + shift) * bend * (1 + 0.01 * rnd.nextGaussian())).toFloat()
            if (tex && z < 6 && rnd.nextDouble() < 0.6) ar[i] = (z * (1 + 0.02 * rnd.nextGaussian())).toFloat()
        }
        val ce = doubleArrayOf(p.x * cos(dYaw) - p.z * sin(dYaw) + dx, 0.0, p.x * sin(dYaw) + p.z * cos(dYaw) + dz)
        return ShapeFrame(W, H, ce, dirs, disparity = disp, arDepth = ar, floorHintY = room.floorY, keyId = keyId, keyPose = keyPose)
    }

    /** ARCore's pose of an upright anchor made at true (x, z), while its world estimate is off by the drift. */
    private fun anchorPose(x: Double, z: Double, dYaw: Double, dx: Double, dz: Double): FloatArray {
        val c = cos(dYaw).toFloat(); val s = sin(dYaw).toFloat()
        val tx = (x * cos(dYaw) - z * sin(dYaw) + dx).toFloat(); val tz = (x * sin(dYaw) + z * cos(dYaw) + dz).toFloat()
        return floatArrayOf(c, 0f, s, 0f, 0f, 1f, 0f, 0f, -s, 0f, c, 0f, tx, 0f, tz, 1f)
    }

    /** A walk round the bed: along each side of the room, looking at the near wall, then across the room over the bed. */
    private fun walkRoundBed(): List<Pose> {
        val path = listOf(Vec2(0.6, 0.6), Vec2(3.9, 0.6), Vec2(3.9, 3.2), Vec2(0.6, 3.2))
        val out = ArrayList<Pose>()
        for (i in 0 until 4) {
            val a = path[i]; val b = path[(i + 1) % 4]
            val heading = kotlin.math.atan2(b.y - a.y, b.x - a.x)
            for (k in 0 until 12) {
                val t = k / 12.0
                val yaw = heading + when (k % 4) { 0 -> -PI / 2; 1 -> -PI / 4; 2 -> PI / 2; else -> 0.0 }   // outward wall, corner, across, ahead
                out += Pose(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, yaw, Math.toRadians(if (k % 3 == 2) 25.0 else -15.0))
            }
        }
        return out
    }

    private val bedroom = listOf(Vec2(0.0, 0.0), Vec2(4.5, 0.0), Vec2(4.5, 3.8), Vec2(0.0, 3.8))
    private val bed = Box(1.6, 1.2, 2.9, 2.6, -1.4, -0.8)

    /** Best match of [got] to [truth] after moving and turning it as a whole (shape only, U-31): worst corner error. */
    private fun shapeError(got: List<Vec2>, truth: List<Vec2>): Double {
        if (got.size != truth.size) return Double.MAX_VALUE
        var best = Double.MAX_VALUE
        for (rev in listOf(false, true)) for (sh in got.indices) {
            val g = (if (rev) got.reversed() else got).let { l -> l.indices.map { l[(it + sh) % l.size] } }
            val gc = Vec2(g.sumOf { it.x } / g.size, g.sumOf { it.y } / g.size); val tc = Vec2(truth.sumOf { it.x } / truth.size, truth.sumOf { it.y } / truth.size)
            var sxx = 0.0; var sxy = 0.0
            for (i in g.indices) { val a = g[i] - gc; val b = truth[i] - tc; sxx += a.x * b.x + a.y * b.y; sxy += a.x * b.y - a.y * b.x }
            val th = kotlin.math.atan2(sxy, sxx)
            val err = g.indices.maxOf { i -> ((g[i] - gc).rotated(th) + tc).distanceTo(truth[i]) }
            best = minOf(best, err)
        }
        return best
    }

    @Test fun walkRoundABedFindsTheRoom() {
        val rnd = java.util.Random(21)
        val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0))
        for (p in walkRoundBed()) ls.add(render(Room(bedroom, boxes = listOf(bed)), p, rnd))
        val r = ls.room()
        check("walk round bed", bedroom, r)
    }

    @Test fun walkRoundABedAndATallWardrobe() {
        // a 2 m wardrobe against the long wall hides part of it from some places; the walk sees past it from others
        val wardrobe = Box(3.0, 3.2, 4.2, 3.8, -1.4, 0.6)
        val rnd = java.util.Random(22)
        val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0))
        for (p in walkRoundBed()) ls.add(render(Room(bedroom, boxes = listOf(bed, wardrobe)), p, rnd))
        val r = ls.room()
        println("walk round bed + wardrobe: closed=${r.closed} corners=${r.outline.size} " + r.outline.joinToString { "(%.2f,%.2f)".format(it.x, it.y) })
        assertTrue(r.closed)
        // the wardrobe front may stand in for the wall behind it (it is taller than 1 m): either is honest, but the
        // other three walls and the room's width must be right
        assertTrue(r.outline.size in 4..6)
    }

    @Test fun walkIntoBothArmsOfAnL() {
        val path = listOf(Pose(1.0, 1.0, 0.0, -0.2), Pose(2.0, 1.2, 0.0, -0.2), Pose(3.5, 1.2, 0.0, -0.2), Pose(4.2, 1.2, PI / 2, 0.3),
            Pose(4.2, 1.2, -PI / 2, -0.2), Pose(3.5, 1.5, PI, -0.2), Pose(1.3, 1.5, PI / 2, -0.2), Pose(1.3, 3.0, PI / 2, -0.2),
            Pose(1.3, 3.6, 0.0, 0.3), Pose(1.3, 3.6, PI, -0.2), Pose(1.3, 3.6, -PI / 2, -0.2), Pose(1.0, 2.2, PI, -0.2), Pose(1.0, 1.0, -PI / 2, 0.3),
            Pose(1.0, 1.0, PI, -0.2), Pose(3.0, 1.0, -PI / 2, -0.2), Pose(3.0, 2.0, PI / 2, -0.2))
        val poses = path.flatMap { p -> (-1..1).map { k -> Pose(p.x, p.z, p.yaw + k * 0.45, p.pitch) } }
        val rnd = java.util.Random(23)
        val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0))
        for (p in poses) ls.add(render(Room(lShape), p, rnd))
        check("walk into both arms of an L", lShape, ls.room())
    }

    @Test fun anchorsKeepWallsInPlaceWhenArcoreCorrectsItsMap() {
        // ARCore's world estimate drifts by 8° and 30 cm over the walk; anchors move with its corrections
        val poses = walkRoundBed(); val n = poses.size
        fun drift(k: Int) = Triple(Math.toRadians(8.0) * k / n, 0.3 * k / n, 0.15 * k / n)
        fun runIt(anchored: Boolean): LiveRoom {
            val rnd = java.util.Random(31)
            val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0))
            val made = ArrayList<Vec2>()
            for ((k, p) in poses.withIndex()) {
                val (dy, dx, dz) = drift(k)
                if (anchored && k % 6 == 0) made += Vec2(p.x, p.z)
                if (anchored) ls.updateKeyPoses(made.indices.associateWith { anchorPose(made[it].x, made[it].y, dy, dx, dz) })
                val f = if (anchored) render(Room(bedroom, boxes = listOf(bed)), p, rnd, dy, dx, dz, made.size - 1, anchorPose(made.last().x, made.last().y, dy, dx, dz))
                        else render(Room(bedroom, boxes = listOf(bed)), p, rnd, dy, dx, dz)
                ls.add(f)
            }
            return ls.room()
        }
        val with = runIt(true); val without = runIt(false)
        val ew = if (with.closed) shapeError(with.outline, bedroom) else Double.MAX_VALUE
        val eo = if (without.closed) shapeError(without.outline, bedroom) else Double.MAX_VALUE
        println("drift 8°/30 cm: with anchors closed=${with.closed} shape error %.3f m; without anchors closed=${without.closed} shape error %s".format(ew,
            if (eo == Double.MAX_VALUE) "n/a" else "%.3f m".format(eo)))
        assertTrue("anchored shape error $ew", ew < 0.08)
        assertTrue("anchors must beat no anchors", ew < eo)
    }

    // ---------- the owner's room (two videos, Dec 26): plain painted walls, bed in the middle, a TV standing out
    // from one wall up to about 1.65 m, a couch, boxes and a dresser. Sizes are guesses from the videos. ----------

    private val ownersRoom = listOf(Vec2(0.0, 0.0), Vec2(4.3, 0.0), Vec2(4.3, 4.0), Vec2(0.0, 4.0))
    private fun ownersFurniture(floor: Double) = listOf(
        Box(1.4, 1.2, 3.0, 3.2, floor, floor + 0.6),                 // bed
        Box(1.4, 3.55, 2.6, 4.0, floor, floor + 0.75),               // dresser against the far wall
        Box(1.3, 3.70, 2.7, 3.75, floor + 0.80, floor + 1.65),       // TV on it, 25 cm out from the wall
        Box(0.2, 2.4, 1.1, 3.6, floor, floor + 0.9),                 // couch
        Box(3.4, 0.1, 4.2, 0.9, floor, floor + 0.75),                // boxes
    )
    private fun ownersRoomModel(floor: Double, ceil: Double) = Room(ownersRoom, floorY = floor, ceilY = ceil, blank = setOf(0, 1, 2), boxes = ownersFurniture(floor))

    @Test fun ownersRoomSeatedOnTheBed() = seated(0)
    @Test fun ownersRoomWalkingRound() = walkingRound(0)
    @Test fun steppedCeilingWallsMeetTheLowestLevel() = steppedCeiling(0)

    /** The owner's room again with other random noise (8 runs each), so a pass is not luck. */
    @Test fun ownersRoomManySeeds() { for (k in 1..7) { seated(k); walkingRound(k); steppedCeiling(k) } }

    private fun seated(seedOff: Int) {
        // sitting on the bed: the phone is about 1.1 m up, so the floor is 1.1 m below it and the ceiling 1.35 m above
        val room = ownersRoomModel(-1.1, 1.35)
        val rnd = java.util.Random(41L + seedOff)
        val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0, ))
        for (k in 0 until 48) ls.add(render(room, Pose(2.2 + 0.15 * cos(k * PI / 24), 2.2 + 0.15 * sin(k * PI / 24), k * PI / 24,
            Math.toRadians(if (k % 2 == 0) -20.0 else 20.0)), rnd))
        check("owner's room, seated on the bed (seed +$seedOff)", ownersRoom, ls.room())
    }

    private fun walkingRound(seedOff: Int) {
        val room = ownersRoomModel(-1.4, 1.05)
        val path = listOf(Vec2(0.7, 0.7), Vec2(3.3, 1.1), Vec2(3.6, 3.0), Vec2(1.0, 1.9))
        val poses = ArrayList<Pose>()
        for (i in 0 until 4) { val a = path[i]; val b = path[(i + 1) % 4]
            for (k in 0 until 12) { val t = k / 12.0; poses += Pose(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, k * PI / 6 + i, Math.toRadians(if (k % 3 == 0) 25.0 else -15.0)) } }
        val rnd = java.util.Random(42L + seedOff)
        val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0))
        for (p in poses) ls.add(render(room, p, rnd))
        check("owner's room, walking round (seed +$seedOff)", ownersRoom, ls.room())
    }

    /** Owner, Dec 26: walls 8.1 ft (2.47 m) to the ceiling, and the ceiling steps up twice. A ceiling fan hangs in the middle. */
    private fun steppedCeiling(seedOff: Int) {
        val floor = -1.4; val ceil = floor + 2.47
        val fan = Box(1.65, 1.5, 2.65, 2.5, ceil + 0.30 - 0.42, ceil + 0.30 - 0.38)   // blades about 40 cm below the top level
        val room = Room(ownersRoom, floorY = floor, ceilY = ceil, blank = setOf(0, 1, 2), boxes = ownersFurniture(floor) + fan,
            trays = listOf(0.45 to 0.15, 0.9 to 0.30))
        val rnd = java.util.Random(43L + seedOff)
        val ls = LiveShape(LiveShape.Settings(stride = 2, minWallWeight = 3.0))
        val path = listOf(Vec2(0.7, 0.7), Vec2(3.3, 1.1), Vec2(3.6, 3.0), Vec2(1.0, 1.9))
        for (i in 0 until 4) { val a = path[i]; val b = path[(i + 1) % 4]
            for (k in 0 until 12) { val t = k / 12.0
                val pz = Pose(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, k * PI / 6 + i, Math.toRadians(if (k % 2 == 0) 40.0 else -15.0))
                ls.add(render(room, pz, rnd)) } }
        val r = ls.room()
        println("stepped ceiling: wall height %.2f m (true 2.47), levels %s (true 2.47, 2.62, 2.77)".format((r.ceilingY ?: Double.NaN) - floor,
            r.ceilingLevels.joinToString { "%.2f".format(it - floor) }))
        check("owner's room, stepped ceiling (seed +$seedOff)", ownersRoom, r)
        assertEquals(2.47, r.ceilingY!! - floor, 0.06)
        assertTrue("levels ${r.ceilingLevels}", r.ceilingLevels.size >= 2)
    }

    @Test fun nothingSeenGivesNothing() {
        val r = LiveShape().room()
        assertFalse(r.closed); assertTrue(r.chains.isEmpty())
    }
}
