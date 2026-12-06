package com.owlacoustics.vggtrun

/** The phone model's fixed input: 8 frames, 392 × 518 portrait, RGB 0..1, planar (frame, channel, row, column). */
object VggtInput {
    const val FRAMES = 8
    const val H = 518
    const val W = 392
    const val SIZE = FRAMES * 3 * H * W

    /**
     * Centre-crops an upright photo ([rgb] = 0xRRGGBB per pixel, [w] × [h]) to 392:518, resizes it (bilinear, pixel
     * centres) into [out] at frame slot [k], and returns the camera's focal length in model pixels ([focalPx] is the
     * photo's own focal length in its pixels; square pixels, centre of the crop = centre of the photo).
     * Same arithmetic as tools/vggt_room/phone_sim.py pack_like_phone.
     */
    fun pack(rgb: IntArray, w: Int, h: Int, focalPx: Double, out: FloatArray, k: Int): Double {
        require(rgb.size == w * h && out.size == SIZE && k in 0 until FRAMES)
        val r = W.toDouble() / H
        var cw = w; var ch = h
        if (cw.toDouble() / ch > r) cw = (ch * r).toInt() else ch = (cw / r).toInt()
        val x0 = (w - cw) / 2.0; val y0 = (h - ch) / 2.0
        val plane = H * W; val base = k * 3 * plane
        for (v in 0 until H) for (u in 0 until W) {
            val sx = (x0 + (u + 0.5) * cw / W - 0.5).coerceIn(0.0, w - 1.0)
            val sy = (y0 + (v + 0.5) * ch / H - 0.5).coerceIn(0.0, h - 1.0)
            val xa = sx.toInt(); val ya = sy.toInt(); val xb = minOf(xa + 1, w - 1); val yb = minOf(ya + 1, h - 1)
            val fx = sx - xa; val fy = sy - ya
            val c00 = rgb[ya * w + xa]; val c10 = rgb[ya * w + xb]
            val c01 = rgb[yb * w + xa]; val c11 = rgb[yb * w + xb]
            for (ch3 in 0 until 3) {
                val sh = 16 - 8 * ch3
                val a = ((c00 shr sh) and 255) * (1 - fx) + ((c10 shr sh) and 255) * fx
                val b = ((c01 shr sh) and 255) * (1 - fx) + ((c11 shr sh) and 255) * fx
                out[base + ch3 * plane + v * W + u] = ((a * (1 - fy) + b * fy) / 255.0).toFloat()
            }
        }
        return focalPx * H / ch
    }
}
