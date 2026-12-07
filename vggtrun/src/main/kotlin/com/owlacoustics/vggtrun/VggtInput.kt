package com.owlacoustics.vggtrun

/**
 * The phone models' fixed inputs: RGB 0..1, planar (frame, channel, row, column), portrait.
 * Method 9/10A/10B: 8 frames at 392 × 518 ([FULL]). Method 10C: 2 frames at 252 × 336 ([PAIR], vggt_w8_pair.onnx).
 */
object VggtInput {
    const val FRAMES = 8
    const val H = 518
    const val W = 392
    const val SIZE = FRAMES * 3 * H * W

    /** One model's input shape. */
    class Shape(val frames: Int, val h: Int, val w: Int) {
        val frameSize get() = 3 * h * w
        val size get() = frames * frameSize
    }
    val FULL = Shape(FRAMES, H, W)
    val PAIR = Shape(2, 336, 252)

    /** [packTo] at the 8-frame model's size. */
    fun pack(rgb: IntArray, w: Int, h: Int, focalPx: Double, out: FloatArray, k: Int): Double {
        require(out.size == SIZE && k in 0 until FRAMES)
        return packTo(rgb, w, h, focalPx, out, k, H, W)
    }

    /**
     * Centre-crops an upright photo ([rgb] = 0xRRGGBB per pixel, [w] × [h]) to [outW]:[outH], resizes it (bilinear,
     * pixel centres) into [out] at slot [k] (slots of 3 × outH × outW floats), and returns the camera's focal length
     * in model pixels ([focalPx] is the photo's own focal length in its pixels; square pixels, centre of the crop =
     * centre of the photo). Same arithmetic as tools/vggt_room/phone_sim.py pack_like_phone.
     */
    fun packTo(rgb: IntArray, w: Int, h: Int, focalPx: Double, out: FloatArray, k: Int, outH: Int, outW: Int): Double {
        val plane = outH * outW
        require(rgb.size == w * h && out.size % (3 * plane) == 0 && k in 0 until out.size / (3 * plane))
        val r = outW.toDouble() / outH
        var cw = w; var ch = h
        if (cw.toDouble() / ch > r) cw = (ch * r).toInt() else ch = (cw / r).toInt()
        val x0 = (w - cw) / 2.0; val y0 = (h - ch) / 2.0
        val base = k * 3 * plane
        for (v in 0 until outH) for (u in 0 until outW) {
            val sx = (x0 + (u + 0.5) * cw / outW - 0.5).coerceIn(0.0, w - 1.0)
            val sy = (y0 + (v + 0.5) * ch / outH - 0.5).coerceIn(0.0, h - 1.0)
            val xa = sx.toInt(); val ya = sy.toInt(); val xb = minOf(xa + 1, w - 1); val yb = minOf(ya + 1, h - 1)
            val fx = sx - xa; val fy = sy - ya
            val c00 = rgb[ya * w + xa]; val c10 = rgb[ya * w + xb]
            val c01 = rgb[yb * w + xa]; val c11 = rgb[yb * w + xb]
            for (ch3 in 0 until 3) {
                val sh = 16 - 8 * ch3
                val a = ((c00 shr sh) and 255) * (1 - fx) + ((c10 shr sh) and 255) * fx
                val b = ((c01 shr sh) and 255) * (1 - fx) + ((c11 shr sh) and 255) * fx
                out[base + ch3 * plane + v * outW + u] = ((a * (1 - fy) + b * fy) / 255.0).toFloat()
            }
        }
        return focalPx * outH / ch
    }
}
