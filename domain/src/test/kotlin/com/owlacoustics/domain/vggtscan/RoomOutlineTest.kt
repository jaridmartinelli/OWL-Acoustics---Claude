package com.owlacoustics.domain.vggtscan

import com.owlacoustics.domain.geometry.Polygons
import com.owlacoustics.domain.geometry.Vec2
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * Synthetic rooms with right-angle corners, in VGGT-style coordinates (y down, unknown scale, walls turned 17°),
 * 0.5 cm noise, a cabinet and low-confidence junk. The camera stands where it can see every wall (as a person
 * turning on the spot near the middle would). Checks the geometry code only, not VGGT.
 */
class RoomOutlineTest {
    private val H = 2.44
    private val unitsPerMetre = 0.41
    private val turn = Math.toRadians(17.0)

    private fun inside(p: Vec2, poly: List<Vec2>): Boolean {
        var c = false
        for (i in poly.indices) {
            val a = poly[i]; val b = poly[(i + 1) % poly.size]
            if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c
        }
        return c
    }

    /** Room [poly] in metres (plan, x/z), camera at [cam] (plan) 1.5 m above the floor. */
    private fun scan(poly: List<Vec2>, cam: Vec2, seed: Int = 3): RoomFinder.Input {
        val r = Random(seed)
        val pts = ArrayList<Double>(); val conf = ArrayList<Float>()
        fun add(px: Double, h: Double, pz: Double) {
            val n = { (r.nextDouble() - 0.5) * 0.01 }
            val x = px - cam.x + n(); val z = pz - cam.y + n(); val hh = h + n()
            val xr = cos(turn) * x - sin(turn) * z; val zr = sin(turn) * x + cos(turn) * z
            pts += xr * unitsPerMetre; pts += (1.5 - hh) * unitsPerMetre; pts += zr * unitsPerMetre
            conf += 1f + r.nextFloat()
        }
        val per = poly.indices.map { poly[it].distanceTo(poly[(it + 1) % poly.size]) }
        val total = per.sum()
        repeat(90000) {
            var d = r.nextDouble() * total; var i = 0
            while (d > per[i]) { d -= per[i]; i++ }
            val a = poly[i]; val b = poly[(i + 1) % poly.size]
            val p = a + (b - a) * (d / per[i])
            add(p.x, r.nextDouble() * H, p.y)
        }
        val minX = poly.minOf { it.x }; val maxX = poly.maxOf { it.x }; val minY = poly.minOf { it.y }; val maxY = poly.maxOf { it.y }
        var fl = 0; var ce = 0
        while (fl < 40000 || ce < 30000) {
            val p = Vec2(minX + r.nextDouble() * (maxX - minX), minY + r.nextDouble() * (maxY - minY))
            if (!inside(p, poly)) continue
            if (fl < 40000) { add(p.x, 0.0, p.y); fl++ } else { add(p.x, H, p.y); ce++ }
        }
        // cabinet 1.0 × 0.5 × 0.8 m against the first wall (polygon edge 0 runs along x at y = minY)
        repeat(6000) { add(poly[0].x + 0.4 + r.nextDouble(), 0.8, poly[0].y + r.nextDouble() * 0.5) }
        repeat(20000) { pts += (r.nextDouble() - 0.5) * 3; pts += (r.nextDouble() - 0.5) * 3; pts += (r.nextDouble() - 0.5) * 3; conf += 0.1f }
        val S = 8
        val centres = DoubleArray(S * 3) { i -> if (i % 3 == 0) 0.04 * (i / 3) * unitsPerMetre else 0.0 }
        val down = DoubleArray(S * 3) { i -> if (i % 3 == 1) 1.0 else 0.02 }
        return RoomFinder.Input(FloatArray(pts.size) { pts[it].toFloat() }, conf.toFloatArray(), centres, down)
    }

    private fun wallLengths(c: List<Vec2>) = c.indices.map { c[it].distanceTo(c[(it + 1) % c.size]) }

    @Test fun rectangleGivesFourWalls() {
        val poly = listOf(Vec2(0.0, 0.0), Vec2(4.6, 0.0), Vec2(4.6, 3.4), Vec2(0.0, 3.4))
        val res = RoomFinder.find(scan(poly, Vec2(2.1, 1.6)))
        val o = assertNotNullAnd(res.outlineMetres(H))
        assertEquals(4, o.size)
        val got = wallLengths(o).sorted(); val want = wallLengths(poly).sorted()
        for (i in got.indices) assertEquals(want[i], got[i], 0.03 * want[i])
        assertEquals(Polygons.area(poly), Polygons.area(o), 0.04 * Polygons.area(poly))
    }

    @Test fun lShapeGivesSixWalls() {
        // 6.0 × 4.5 m with a 2.0 × 1.5 m corner cut out; camera in the part that sees both legs
        val poly = listOf(Vec2(0.0, 0.0), Vec2(6.0, 0.0), Vec2(6.0, 3.0), Vec2(4.0, 3.0), Vec2(4.0, 4.5), Vec2(0.0, 4.5))
        val res = RoomFinder.find(scan(poly, Vec2(2.5, 2.2)))
        val o = assertNotNullAnd(res.outlineMetres(H))
        assertEquals("corners", 6, o.size)
        val got = wallLengths(o).sorted(); val want = wallLengths(poly).sorted()
        for (i in got.indices) assertEquals("wall ${i}", want[i], got[i], maxOf(0.05, 0.03 * want[i]))
        assertEquals(Polygons.area(poly), Polygons.area(o), 0.05 * Polygons.area(poly))
    }

    @Test fun alcoveGivesEightWalls() {
        // 5.0 × 4.0 m with a 1.6 m wide, 0.9 m deep alcove in the far wall
        val poly = listOf(Vec2(0.0, 0.0), Vec2(5.0, 0.0), Vec2(5.0, 4.0), Vec2(3.3, 4.0), Vec2(3.3, 4.9),
            Vec2(1.7, 4.9), Vec2(1.7, 4.0), Vec2(0.0, 4.0))
        val res = RoomFinder.find(scan(poly, Vec2(2.5, 2.3)))
        val o = assertNotNullAnd(res.outlineMetres(H))
        assertEquals("corners", 8, o.size)
        assertEquals(Polygons.area(poly), Polygons.area(o), 0.05 * Polygons.area(poly))
    }

    @Test fun planPointsAreProvidedForDrawing() {
        val poly = listOf(Vec2(0.0, 0.0), Vec2(4.0, 0.0), Vec2(4.0, 3.0), Vec2(0.0, 3.0))
        val res = RoomFinder.find(scan(poly, Vec2(2.0, 1.5)))
        assertTrue(res.planPoints.size in 2..(2 * RoomFinder.PLAN_SAMPLE + 2))
        assertNotNull(res.planCamera)
    }

    private fun <T> assertNotNullAnd(v: T?): T { assertNotNull("no outline", v); return v!! }
}
