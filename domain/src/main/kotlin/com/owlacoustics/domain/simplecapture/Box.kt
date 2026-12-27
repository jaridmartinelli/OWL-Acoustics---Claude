package com.owlacoustics.domain.simplecapture

import com.owlacoustics.domain.geometry.Vec2
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

/**
 * Method 14 · 3D box: a box standing on the floor whose four sides are pushed out to the walls. Plan coordinates
 * (x, z) in the frame of the anchor it was dropped at; [yaw] turns the box's own x axis from the plan's x axis.
 */
data class BoxRoom(val centre: Vec2, val yaw: Double, val halfA: Double, val halfB: Double) {
    /** The four sides: +A, +B, −A, −B along the box's own axes. */
    enum class Side { A_PLUS, B_PLUS, A_MINUS, B_MINUS;
        val opposite get() = entries[(ordinal + 2) % 4]
    }

    val axisA get() = Vec2(cos(yaw), sin(yaw))
    val axisB get() = axisA.perp()

    fun normal(s: Side): Vec2 = when (s) { Side.A_PLUS -> axisA; Side.B_PLUS -> axisB; Side.A_MINUS -> -axisA; Side.B_MINUS -> -axisB }
    fun half(s: Side) = if (s == Side.A_PLUS || s == Side.A_MINUS) halfA else halfB
    fun mid(s: Side): Vec2 = centre + normal(s) * half(s)

    /** Counter-clockwise from the +A +B corner. */
    fun corners(): List<Vec2> {
        val a = axisA * halfA; val b = axisB * halfB
        return listOf(centre + a + b, centre - a + b, centre - a - b, centre + a - b)
    }

    val sizeA get() = 2 * halfA
    val sizeB get() = 2 * halfB

    /** The side a point beyond the box (or inside it) belongs to: the one it is farthest past, relative to the box's size. */
    fun sideFacing(p: Vec2): Side {
        val d = p - centre
        val a = d dot axisA; val b = d dot axisB
        return if (abs(a) / halfA >= abs(b) / halfB) (if (a >= 0) Side.A_PLUS else Side.A_MINUS) else (if (b >= 0) Side.B_PLUS else Side.B_MINUS)
    }

    /** Moves side [s] (only that side) so it passes through [p]; the opposite side stays where it is. */
    fun moveSideTo(s: Side, p: Vec2): BoxRoom {
        val n = normal(s)
        val far = -half(s.opposite)          // the opposite side, along n from the centre
        val near = ((p - centre) dot n).coerceAtLeast(far + MIN_SIZE_M)
        val newHalf = (near - far) / 2
        val c = centre + n * ((near + far) / 2)
        return if (s == Side.A_PLUS || s == Side.A_MINUS) copy(centre = c, halfA = newHalf) else copy(centre = c, halfB = newHalf)
    }

    fun movedTo(c: Vec2) = copy(centre = c)
    fun turned(rad: Double) = copy(yaw = yaw + rad)

    companion object {
        const val MIN_SIZE_M = 0.3
        const val START_SIZE_M = 2.4
        /** A box dropped at [p], its +B side facing away from a person standing at [from] (so it starts square to the view). */
        fun dropped(p: Vec2, from: Vec2?): BoxRoom {
            val away = from?.let { (p - it).normalized() }?.takeIf { it.length > 0.5 } ?: Vec2(0.0, -1.0)
            val yaw = kotlin.math.atan2(away.y, away.x) - Math.PI / 2
            return BoxRoom(p, yaw, START_SIZE_M / 2, START_SIZE_M / 2)
        }
    }
}
