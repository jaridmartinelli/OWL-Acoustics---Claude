package com.owlacoustics.domain.vggtscan

import kotlin.math.sqrt
import kotlin.math.tan

/**
 * Turns VGGT's raw outputs into world points and cameras, matching `vggt.utils.pose_enc.pose_encoding_to_extri_intri`
 * and `vggt.utils.geometry.unproject_depth_map_to_point_map`.
 *
 * pose encoding per frame: translation (3), quaternion x, y, z, w (real part last), field of view height, width.
 * Extrinsic [R | t] maps world → camera; the principal point is the image centre; pixel (u, v) uses integer
 * coordinates 0..W-1, 0..H-1 as in VGGT.
 */
object VggtGeometry {

    class Camera(val r: DoubleArray /* row-major 3×3 */, val t: DoubleArray, val fx: Double, val fy: Double, val cx: Double, val cy: Double) {
        /** Camera centre in world coordinates: −Rᵀ t. */
        fun centre() = DoubleArray(3) { j -> -(r[j] * t[0] + r[3 + j] * t[1] + r[6 + j] * t[2]) }
        /** Image "down" (camera +y) in world coordinates: Rᵀ (0, 1, 0). */
        fun down() = doubleArrayOf(r[3], r[4], r[5])
    }

    fun camera(poseEnc: FloatArray, offset: Int, height: Int, width: Int): Camera {
        val t = DoubleArray(3) { poseEnc[offset + it].toDouble() }
        var x = poseEnc[offset + 3].toDouble(); var y = poseEnc[offset + 4].toDouble()
        var z = poseEnc[offset + 5].toDouble(); var w = poseEnc[offset + 6].toDouble()
        val n = sqrt(x * x + y * y + z * z + w * w); x /= n; y /= n; z /= n; w /= n
        val r = doubleArrayOf(
            1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
            2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
            2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y))
        val fovH = poseEnc[offset + 7].toDouble(); val fovW = poseEnc[offset + 8].toDouble()
        val fy = (height / 2.0) / tan(fovH / 2); val fx = (width / 2.0) / tan(fovW / 2)
        return Camera(r, t, fx, fy, width / 2.0, height / 2.0)
    }

    /** World point for pixel (u, v) at [depth]. */
    fun unproject(c: Camera, u: Int, v: Int, depth: Double): DoubleArray {
        val xc = (u - c.cx) / c.fx * depth; val yc = (v - c.cy) / c.fy * depth; val zc = depth
        val px = xc - c.t[0]; val py = yc - c.t[1]; val pz = zc - c.t[2]
        return DoubleArray(3) { j -> c.r[j] * px + c.r[3 + j] * py + c.r[6 + j] * pz }
    }

    /**
     * As [camera], but with the phone's real focal length [focalPx] (model pixels, square pixels, centred) instead of
     * VGGT's guess. VGGT misjudges the field of view of tall (portrait) images: on Hypersim test rooms it guessed the
     * sideways focal length 20 % short and the up-down one 6.5 % long, which squashed the room vertically by about 6 %
     * (tools/vggt_room/results/hypersim_*.json). The camera's own value removes that.
     */
    fun cameraWithFocal(poseEnc: FloatArray, offset: Int, height: Int, width: Int, focalPx: Double): Camera {
        val c = camera(poseEnc, offset, height, width)
        return Camera(c.r, c.t, focalPx, focalPx, width / 2.0, height / 2.0)
    }

    /**
     * Builds the [RoomFinder.Input] from one model run.
     * @param poseEnc [S × 9]; @param depth [S × H × W]; @param conf [S × H × W]
     * @param focalPx the phone's focal length per frame in model pixels; null = VGGT's own guess
     */
    fun toRoomInput(poseEnc: FloatArray, depth: FloatArray, conf: FloatArray, frames: Int, height: Int, width: Int,
                    focalPx: DoubleArray? = null): RoomFinder.Input {
        val plane = height * width
        require(poseEnc.size == frames * 9 && depth.size == frames * plane && conf.size == frames * plane)
        require(focalPx == null || (focalPx.size == frames && focalPx.all { it > 0 && it.isFinite() }))
        val pts = FloatArray(frames * plane * 3)
        val centres = DoubleArray(frames * 3); val downs = DoubleArray(frames * 3)
        for (f in 0 until frames) {
            val c = if (focalPx != null) cameraWithFocal(poseEnc, f * 9, height, width, focalPx[f]) else camera(poseEnc, f * 9, height, width)
            c.centre().copyInto(centres, f * 3); c.down().copyInto(downs, f * 3)
            for (v in 0 until height) for (u in 0 until width) {
                val i = f * plane + v * width + u
                val p = unproject(c, u, v, depth[i].toDouble())
                pts[3 * i] = p[0].toFloat(); pts[3 * i + 1] = p[1].toFloat(); pts[3 * i + 2] = p[2].toFloat()
            }
        }
        return RoomFinder.Input(pts, conf.copyOf(), centres, downs)
    }
}
