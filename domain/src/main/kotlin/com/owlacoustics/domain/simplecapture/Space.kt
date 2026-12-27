package com.owlacoustics.domain.simplecapture

import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.tan

/**
 * Small 3D helpers for methods 12–14 (floor trace, ceiling trace, 3D box). World coordinates are ARCore's: x, y up,
 * z. Plan points are (x, z), the same as method 11's [com.owlacoustics.domain.livescan.LiveSurfaces]. Matrices are
 * 4×4 column-major, as OpenGL and ARCore give them. Plain Kotlin, so everything here is tested off the phone.
 */
fun plan(v: Vec3) = Vec2(v.x, v.z)
fun at(p: Vec2, y: Double) = Vec3(p.x, y, p.y)

object Mat4 {
    val IDENTITY = DoubleArray(16) { if (it % 5 == 0) 1.0 else 0.0 }

    fun of(f: FloatArray) = DoubleArray(16) { f[it].toDouble() }

    fun mul(a: DoubleArray, b: DoubleArray): DoubleArray {
        val r = DoubleArray(16)
        for (c in 0..3) for (row in 0..3) { var s = 0.0; for (k in 0..3) s += a[k * 4 + row] * b[c * 4 + k]; r[c * 4 + row] = s }
        return r
    }

    fun apply(m: DoubleArray, x: Double, y: Double, z: Double, w: Double): DoubleArray = DoubleArray(4) { r ->
        m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w
    }

    /** General inverse (cofactors); null when the matrix can't be inverted. */
    fun invert(m: DoubleArray): DoubleArray? {
        val inv = DoubleArray(16)
        inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10]
        inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10]
        inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9]
        inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9]
        inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10]
        inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10]
        inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9]
        inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9]
        inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6]
        inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6]
        inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5]
        inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5]
        inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6]
        inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6]
        inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5]
        inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5]
        val det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12]
        if (abs(det) < 1e-18) return null
        return DoubleArray(16) { inv[it] / det }
    }

    /** View matrix of a camera at [eye] looking at [target] with y up (same as android.opengl.Matrix.setLookAtM). */
    fun lookAt(eye: Vec3, target: Vec3, up: Vec3 = Vec3(0.0, 1.0, 0.0)): DoubleArray {
        val f = (target - eye).normalized(); val s = (f cross up).normalized(); val u = s cross f
        return doubleArrayOf(s.x, u.x, -f.x, 0.0, s.y, u.y, -f.y, 0.0, s.z, u.z, -f.z, 0.0,
            -(s dot eye), -(u dot eye), f dot eye, 1.0)
    }

    /** Projection matrix (same as android.opengl.Matrix.perspectiveM). */
    fun perspective(fovYDeg: Double, aspect: Double, near: Double, far: Double): DoubleArray {
        val f = 1.0 / tan(Math.toRadians(fovYDeg) / 2)
        return doubleArrayOf(f / aspect, 0.0, 0.0, 0.0, 0.0, f, 0.0, 0.0, 0.0, 0.0, (far + near) / (near - far), -1.0,
            0.0, 0.0, 2 * far * near / (near - far), 0.0)
    }
}

/** A rigid move (an ARCore anchor's pose): rotation and translation, column-major. */
class Rigid(val m: DoubleArray) {
    fun apply(v: Vec3): Vec3 = Vec3(m[0] * v.x + m[4] * v.y + m[8] * v.z + m[12], m[1] * v.x + m[5] * v.y + m[9] * v.z + m[13],
        m[2] * v.x + m[6] * v.y + m[10] * v.z + m[14])

    /** Rotation transposed, translation turned back. */
    fun inverse(): Rigid {
        val r = DoubleArray(16)
        for (i in 0..2) for (j in 0..2) r[j * 4 + i] = m[i * 4 + j]
        for (i in 0..2) r[12 + i] = -(r[i] * m[12] + r[4 + i] * m[13] + r[8 + i] * m[14])
        r[15] = 1.0
        return Rigid(r)
    }

    companion object {
        val IDENTITY = Rigid(Mat4.IDENTITY)
        fun translation(t: Vec3) = Rigid(Mat4.IDENTITY.copyOf().also { it[12] = t.x; it[13] = t.y; it[14] = t.z })
        /** Turned [rad] about the up axis, then moved by [t]. */
        fun yaw(rad: Double, t: Vec3 = Vec3(0.0, 0.0, 0.0)): Rigid {
            val c = kotlin.math.cos(rad); val s = kotlin.math.sin(rad)
            return Rigid(doubleArrayOf(c, 0.0, -s, 0.0, 0.0, 1.0, 0.0, 0.0, s, 0.0, c, 0.0, t.x, t.y, t.z, 1.0))
        }
    }
}

class Ray(val origin: Vec3, val dir: Vec3) {
    /**
     * Where the ray meets the level plane at height [y], or null when it points away, runs too flat (the hit would
     * jump around with every small shake) or lands farther than [maxM] across the floor.
     */
    fun hitLevel(y: Double, maxM: Double = MAX_REACH_M, minSlope: Double = MIN_SLOPE): Vec3? {
        if (abs(dir.y) < minSlope) return null
        val t = (y - origin.y) / dir.y
        if (t <= 0) return null
        val p = origin + dir * t
        return if (hypot(p.x - origin.x, p.z - origin.z) > maxM) null else p
    }

    /** Point on this ray nearest the upright line through plan point [p]: its height (used to measure the ceiling). */
    fun heightAbove(p: Vec2): Double? {
        val h = Vec2(dir.x, dir.z); val hh = h dot h
        if (hh < 1e-9) return null
        val t = ((p - plan(origin)) dot h) / hh
        if (t <= 0) return null
        return origin.y + dir.y * t
    }

    companion object {
        const val MAX_REACH_M = 9.0
        const val MIN_SLOPE = 0.06   // about 3.5° from level

        /** The ray through a point of the screen in normalised device coordinates (−1…1, y up). */
        fun fromScreen(view: DoubleArray, proj: DoubleArray, ndcX: Double, ndcY: Double): Ray? {
            val inv = Mat4.invert(Mat4.mul(proj, view)) ?: return null
            val a = Mat4.apply(inv, ndcX, ndcY, -1.0, 1.0); val b = Mat4.apply(inv, ndcX, ndcY, 1.0, 1.0)
            if (abs(a[3]) < 1e-12 || abs(b[3]) < 1e-12) return null
            val near = Vec3(a[0] / a[3], a[1] / a[3], a[2] / a[3]); val far = Vec3(b[0] / b[3], b[1] / b[3], b[2] / b[3])
            val d = (far - near).normalized()
            if (d.length < 0.5) return null
            return Ray(near, d)
        }
    }
}

/** 8.1 ft, the owner's wall height (Dec 26), used until it is typed or measured. */
const val OWNER_WALL_HEIGHT_M = 8.1 * 0.3048
