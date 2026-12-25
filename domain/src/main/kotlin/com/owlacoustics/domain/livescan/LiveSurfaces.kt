package com.owlacoustics.domain.livescan

import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3
import kotlin.math.ceil

/**
 * What method 11 draws over the camera picture (the owner's panel A): floor, wall and ceiling faces with a
 * one-foot grid on each, plus the corners. World coordinates (ARCore: x, y up, z). Pure geometry, so it can be
 * tested without a phone.
 */
object LiveSurfaces {
    enum class Kind { FLOOR, WALL, CEILING }

    class Face(val kind: Kind, val corners: List<Vec3>)
    class Line(val kind: Kind, val a: Vec3, val b: Vec3, val edge: Boolean)
    class Scene(val faces: List<Face>, val lines: List<Line>, val corners: List<Vec3>)

    const val GRID = 0.3048   // one foot

    fun build(room: LiveRoom): Scene {
        val floorY = room.floorY ?: return Scene(emptyList(), emptyList(), emptyList())
        val topY = room.wallTopY ?: return Scene(emptyList(), emptyList(), emptyList())
        val faces = ArrayList<Face>(); val lines = ArrayList<Line>(); val corners = ArrayList<Vec3>()
        val c = room.centre
        // floor and ceiling regions: the closed outline, or a wedge from the person to each run of walls
        val regions: List<List<Vec2>> = when {
            room.closed -> listOf(room.outline)
            c != null -> room.chains.filter { it.size >= 2 }.map { listOf(c) + it }
            else -> emptyList()
        }
        for (r in regions) {
            faces += Face(Kind.FLOOR, r.map { Vec3(it.x, floorY, it.y) })
            gridIn(r, floorY, Kind.FLOOR, lines)
            if (room.ceilingY != null) {
                faces += Face(Kind.CEILING, r.map { Vec3(it.x, room.ceilingY, it.y) })
                gridIn(r, room.ceilingY, Kind.CEILING, lines)
            }
        }
        val walls = if (room.closed) room.outline.indices.map { room.outline[it] to room.outline[(it + 1) % room.outline.size] }
                    else room.chains.flatMap { ch -> ch.zipWithNext() }
        for ((a, b) in walls) {
            faces += Face(Kind.WALL, listOf(Vec3(a.x, floorY, a.y), Vec3(b.x, floorY, b.y), Vec3(b.x, topY, b.y), Vec3(a.x, topY, a.y)))
            val len = a.distanceTo(b)
            if (len < 1e-6) continue
            val u = (b - a) / len
            var t = GRID
            while (t < len - 1e-6) { val p = a + u * t; lines += Line(Kind.WALL, Vec3(p.x, floorY, p.y), Vec3(p.x, topY, p.y), false); t += GRID }
            var y = floorY + GRID
            while (y < topY - 1e-6) { lines += Line(Kind.WALL, Vec3(a.x, y, a.y), Vec3(b.x, y, b.y), false); y += GRID }
            lines += Line(Kind.FLOOR, Vec3(a.x, floorY, a.y), Vec3(b.x, floorY, b.y), true)
            lines += Line(if (room.ceilingY != null) Kind.CEILING else Kind.WALL, Vec3(a.x, topY, a.y), Vec3(b.x, topY, b.y), true)
        }
        val cornerPts = if (room.closed) room.outline else room.chains.flatten()
        for (p in cornerPts) {
            corners += Vec3(p.x, floorY, p.y)
            if (room.ceilingY != null) corners += Vec3(p.x, room.ceilingY, p.y)
        }
        // upright corner lines where two walls meet
        val inner = if (room.closed) room.outline else room.chains.flatMap { it.drop(1).dropLast(1) }
        for (p in inner) lines += Line(Kind.WALL, Vec3(p.x, floorY, p.y), Vec3(p.x, topY, p.y), true)
        return Scene(faces, lines, corners)
    }

    /** One-foot grid lines (along x and along z) clipped to polygon [p] at height [y]. */
    private fun gridIn(p: List<Vec2>, y: Double, kind: Kind, out: MutableList<Line>) {
        if (p.size < 3) return
        val minX = p.minOf { it.x }; val maxX = p.maxOf { it.x }; val minZ = p.minOf { it.y }; val maxZ = p.maxOf { it.y }
        for (axis in 0..1) {
            val lo = if (axis == 0) minX else minZ; val hi = if (axis == 0) maxX else maxZ
            var k = ceil(lo / GRID).toInt()
            while (k * GRID <= hi && k - ceil(lo / GRID).toInt() < 400) {
                val v = k * GRID
                val hits = ArrayList<Double>()
                for (i in p.indices) {
                    val a = p[i]; val b = p[(i + 1) % p.size]
                    val av = if (axis == 0) a.x else a.y; val bv = if (axis == 0) b.x else b.y
                    if ((av <= v && bv > v) || (bv <= v && av > v)) {
                        val f = (v - av) / (bv - av)
                        hits += if (axis == 0) a.y + f * (b.y - a.y) else a.x + f * (b.x - a.x)
                    }
                }
                hits.sort()
                var i = 0
                while (i + 1 < hits.size) {
                    val s0 = hits[i]; val s1 = hits[i + 1]
                    out += if (axis == 0) Line(kind, Vec3(v, y, s0), Vec3(v, y, s1), false) else Line(kind, Vec3(s0, y, v), Vec3(s1, y, v), false)
                    i += 2
                }
                k++
            }
        }
    }
}
