package com.owlacoustics.capturelab.vggt

import android.graphics.Bitmap
import android.graphics.Color
import com.owlacoustics.vggtrun.VggtInput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Camera frames arrive in sensor orientation; the live VGGT methods must hand VGGT upright pictures. A red block in
 * the sensor picture's top-left corner must end up in the upright picture's top-right corner after a 90° clockwise
 * turn (the usual back-camera case). JVM (Robolectric native graphics), not a phone.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class PackBitmapTest {
    private fun red(images: FloatArray, u: Int, v: Int) = images[0 * VggtInput.H * VggtInput.W + v * VggtInput.W + u]
    private fun green(images: FloatArray, u: Int, v: Int) = images[1 * VggtInput.H * VggtInput.W + v * VggtInput.W + u]

    @Test fun sensorPictureIsTurnedUprightBeforeVggt() {
        // 1280 × 960 landscape sensor picture (like a 4:3 back camera), green background, red block at the top-left
        val src = Bitmap.createBitmap(1280, 960, Bitmap.Config.ARGB_8888)
        src.eraseColor(Color.GREEN)
        for (y in 0 until 160) for (x in 0 until 160) src.setPixel(x, y, Color.RED)
        val images = FloatArray(VggtInput.SIZE)
        val f = LiveCapture.packBitmap(src, 90, 1000.0, images, 0)
        // upright picture is 960 × 1280; the red block is now at the top-right
        assertTrue("top-right should be red", red(images, VggtInput.W - 5, 5) > 0.9f && green(images, VggtInput.W - 5, 5) < 0.1f)
        assertTrue("top-left should be green", green(images, 5, 5) > 0.9f && red(images, 5, 5) < 0.1f)
        assertTrue("bottom-right should be green", green(images, VggtInput.W - 5, VggtInput.H - 5) > 0.9f)
        // focal length follows the picture: scaled to 777 × 1036, then a 4:3 picture is a little narrower than the
        // model's 392:518, so the crop keeps the full width and int(777 / (392/518)) = 1026 of the 1036 rows
        val scaledFocal = 1000.0 * 1036 / 1280; val cropRows = (777 / (VggtInput.W.toDouble() / VggtInput.H)).toInt()
        assertEquals(1026, cropRows)
        assertEquals(scaledFocal * VggtInput.H / cropRows, f, 1e-6)
    }

    @Test fun uprightPictureIsLeftAsItIs() {
        val src = Bitmap.createBitmap(960, 1280, Bitmap.Config.ARGB_8888)
        src.eraseColor(Color.GREEN)
        for (y in 0 until 160) for (x in 0 until 160) src.setPixel(x, y, Color.RED)
        val images = FloatArray(VggtInput.SIZE)
        LiveCapture.packBitmap(src, 0, 1000.0, images, 0)
        assertTrue("top-left should be red", red(images, 5, 5) > 0.9f)
        assertTrue("top-right should be green", green(images, VggtInput.W - 5, 5) > 0.9f)
    }
}
