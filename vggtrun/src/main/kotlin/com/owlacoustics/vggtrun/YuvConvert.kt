package com.owlacoustics.vggtrun

/**
 * Camera YUV 4:2:0 (Android YUV_420_888 planes copied to arrays) → upright RGB pixels (0xFFRRGGBB), turning the
 * picture clockwise by [rotationDeg] (0, 90, 180, 270) as the camera's sensor orientation requires. Full-range
 * BT.601 (JFIF) conversion. Returns the pixels and the upright width and height.
 */
object YuvConvert {
    class Upright(val rgb: IntArray, val w: Int, val h: Int)

    fun upright(y: ByteArray, yRowStride: Int, u: ByteArray, v: ByteArray, uvRowStride: Int, uvPixelStride: Int,
                w: Int, h: Int, rotationDeg: Int): Upright {
        require(rotationDeg % 90 == 0)
        val rot = ((rotationDeg % 360) + 360) % 360
        val uw = if (rot % 180 == 0) w else h
        val uh = if (rot % 180 == 0) h else w
        val out = IntArray(uw * uh)
        for (row in 0 until h) for (col in 0 until w) {
            val yy = (y[row * yRowStride + col].toInt() and 255).toFloat()
            val ci = (row / 2) * uvRowStride + (col / 2) * uvPixelStride
            val uu = (u[ci].toInt() and 255) - 128f
            val vv = (v[ci].toInt() and 255) - 128f
            val r = (yy + 1.402f * vv).toInt().coerceIn(0, 255)
            val g = (yy - 0.344136f * uu - 0.714136f * vv).toInt().coerceIn(0, 255)
            val b = (yy + 1.772f * uu).toInt().coerceIn(0, 255)
            // clockwise turn: (col, row) in the sensor picture → upright position
            val (ux, uy) = when (rot) {
                90 -> (h - 1 - row) to col
                180 -> (w - 1 - col) to (h - 1 - row)
                270 -> row to (w - 1 - col)
                else -> col to row
            }
            out[uy * uw + ux] = (0xFF shl 24) or (r shl 16) or (g shl 8) or b
        }
        return Upright(out, uw, uh)
    }
}
