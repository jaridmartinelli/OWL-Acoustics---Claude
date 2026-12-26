package com.owlacoustics.capturelab.live

import com.owlacoustics.domain.livescan.Anchor
import com.owlacoustics.domain.livescan.ShapeFrame

/**
 * Where a pixel of ARCore's camera picture (sensor orientation, [sw] × [sh]) lands in the upright picture that the
 * depth model sees, and in the model's [gw] × [gh] grid. The turn is the same as [com.owlacoustics.vggtrun.YuvConvert]
 * (clockwise by the sensor orientation), so the grid, the model input and the rays agree.
 */
class GridMap(val sw: Int, val sh: Int, rotationDeg: Int, val gw: Int, val gh: Int) {
    val rot = ((rotationDeg % 360) + 360) % 360
    val uw = if (rot % 180 == 0) sw else sh
    val uh = if (rot % 180 == 0) sh else sw

    /** Upright position of sensor pixel (col, row). */
    fun upright(col: Double, row: Double): Pair<Double, Double> = when (rot) {
        90 -> (sh - 1 - row) to col
        180 -> (sw - 1 - col) to (sh - 1 - row)
        270 -> row to (sw - 1 - col)
        else -> col to row
    }

    /** Sensor pixel of upright position (ux, uy). */
    fun sensor(ux: Double, uy: Double): Pair<Double, Double> = when (rot) {
        90 -> uy to (sh - 1 - ux)
        180 -> (sw - 1 - ux) to (sh - 1 - uy)
        270 -> (sw - 1 - uy) to ux
        else -> ux to uy
    }

    /** Upright position of grid cell (gx, gy), sampled the way DepthEstimator samples the picture. */
    fun uprightOfGrid(gx: Int, gy: Int): Pair<Double, Double> = (gx.toDouble() * uw / gw) to (gy.toDouble() * uh / gh)

    /** Grid cell holding sensor pixel (col, row), or null when outside. */
    fun gridOfSensor(col: Double, row: Double): Pair<Int, Int>? {
        val (ux, uy) = upright(col, row)
        val gx = (ux * gw / uw).toInt(); val gy = (uy * gh / uh).toInt()
        return if (gx in 0 until gw && gy in 0 until gh) gx to gy else null
    }
}

/**
 * Everything taken from one ARCore frame on the drawing thread, copied so the frame can be released at once. The
 * slow work (colour conversion, depth model, shape update) happens later on a worker thread.
 */
class Grab(
    val yuv: Array<ByteArray>, val yRowStride: Int, val uvRowStride: Int, val uvPixelStride: Int,
    val imgW: Int, val imgH: Int,
    /** Lens values of the CPU picture: fx, fy, cx, cy. */
    val intr: DoubleArray,
    /** Camera pose, column-major 4×4 (world = M · camera); ARCore camera looks along −z, y up. */
    val pose: FloatArray,
    val rawDepthMm: ShortArray?, val rawConf: ByteArray?, val depthW: Int, val depthH: Int,
    /** ARCore feature points: x, y, z, confidence (world). */
    val points: FloatArray?,
    val floorY: Double?,
    val timeNs: Long,
    /** The ARCore anchor this frame belongs to, and ARCore's current poses of every anchor (column-major 4×4). */
    val keyId: Int = 0, val keyPoses: Map<Int, FloatArray> = emptyMap(),
)

object FrameBuild {
    /** World ray per grid cell, scaled so the part along the optical axis is 1. */
    fun rays(g: Grab, map: GridMap): FloatArray {
        val out = FloatArray(3 * map.gw * map.gh)
        val (fx, fy, cx, cy) = listOf(g.intr[0], g.intr[1], g.intr[2], g.intr[3])
        val m = g.pose
        for (gy in 0 until map.gh) for (gx in 0 until map.gw) {
            val (ux, uy) = map.uprightOfGrid(gx, gy)
            val (col, row) = map.sensor(ux, uy)
            // ARCore camera frame: x right, y up, looking along −z
            val x = (col - cx) / fx; val y = -(row - cy) / fy; val z = -1.0
            val i = 3 * (gy * map.gw + gx)
            out[i] = (m[0] * x + m[4] * y + m[8] * z).toFloat()
            out[i + 1] = (m[1] * x + m[5] * y + m[9] * z).toFloat()
            out[i + 2] = (m[2] * x + m[6] * y + m[10] * z).toFloat()
        }
        return out
    }

    /** ARCore depth on the grid (NaN where none) and its confidence 0..1. */
    fun arDepth(g: Grab, map: GridMap): Pair<FloatArray, FloatArray>? {
        val d = g.rawDepthMm ?: return null
        val n = map.gw * map.gh
        val z = FloatArray(n) { Float.NaN }; val conf = FloatArray(n)
        for (dv in 0 until g.depthH) for (du in 0 until g.depthW) {
            val mm = d[dv * g.depthW + du].toInt() and 0xFFFF
            if (mm == 0) continue
            val c = g.rawConf?.let { (it[dv * g.depthW + du].toInt() and 0xFF) / 255f } ?: 1f
            val col = (du + 0.5) * g.imgW / g.depthW; val row = (dv + 0.5) * g.imgH / g.depthH
            val cell = map.gridOfSensor(col, row) ?: continue
            val i = cell.second * map.gw + cell.first
            if (c >= conf[i]) { z[i] = mm / 1000f; conf[i] = c }
        }
        return z to conf
    }

    /** ARCore feature points that fall in the picture, as depth samples on the grid. */
    fun anchors(g: Grab, map: GridMap): List<Anchor> {
        val p = g.points ?: return emptyList()
        val m = g.pose
        val out = ArrayList<Anchor>()
        val (fx, fy, cx, cy) = listOf(g.intr[0], g.intr[1], g.intr[2], g.intr[3])
        var k = 0
        while (k + 3 < p.size) {
            val dx = p[k] - m[12]; val dy = p[k + 1] - m[13]; val dz = p[k + 2] - m[14]
            // camera = Rᵀ (world − t)
            val x = m[0] * dx + m[1] * dy + m[2] * dz
            val y = m[4] * dx + m[5] * dy + m[6] * dz
            val z = m[8] * dx + m[9] * dy + m[10] * dz
            val conf = p[k + 3]
            k += 4
            if (z >= -0.1f) continue
            val depth = -z.toDouble()
            val col = fx * (x / depth) + cx; val row = fy * (-y / depth) + cy
            val cell = map.gridOfSensor(col, row) ?: continue
            out += Anchor(cell.first, cell.second, depth, (0.5 + conf).coerceAtMost(1.5).toDouble())
        }
        return out
    }

    fun frame(g: Grab, map: GridMap, disparity: FloatArray?, useAr: Boolean): ShapeFrame {
        val ar = if (useAr) arDepth(g, map) else null
        return ShapeFrame(map.gw, map.gh, doubleArrayOf(g.pose[12].toDouble(), g.pose[13].toDouble(), g.pose[14].toDouble()), rays(g, map),
            disparity = disparity, arDepth = ar?.first, arConfidence = ar?.second,
            anchors = if (useAr) anchors(g, map) else emptyList(), floorHintY = g.floorY,
            keyId = g.keyId, keyPose = g.keyPoses[g.keyId])
    }
}
