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
               val blank: Set<Int> = emptySet(), val ceilingBlank: Boolean = true, val boxes: List<Box> = emptyList())

    private val W = 72; private val H = 96
    private val BEND = 0.04   // size of the simulated AI depth bend (4 %)

    /** Returns the depth along the optical axis (dir has forward component 1) and whether that surface has texture. */
    private fun cast(room: Room, c: DoubleArray, d: DoubleArray): Pair<Double, Boolean> {
        var best = Double.MAX_VALUE; var tex = false
        if (d[1] < -1e-9) { val t = (room.floorY - c[1]) / d[1]; if (t < best) { best = t; tex = true } }
        if (d[1] > 1e-9) { val t = (room.ceilY - c[1]) / d[1]; if (t < best) { best = t; tex = !room.ceilingBlank } }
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

    @Test fun nothingSeenGivesNothing() {
        val r = LiveShape().room()
        assertFalse(r.closed); assertTrue(r.chains.isEmpty())
    }
}
