package com.owlacoustics.vggtremote

import com.owlacoustics.domain.vggtscan.RoomFinder
import com.owlacoustics.vggtrun.VggtInput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.awt.image.BufferedImage
import java.io.ByteArrayOutputStream
import java.io.File
import javax.imageio.IIOImage
import javax.imageio.ImageIO
import javax.imageio.ImageWriteParam

/**
 * The 10D client against a real OWL VGGT service (server/owl_vggt). Skipped unless pointed at one:
 *   OWL_VGGT_SERVICE_URL  e.g. http://127.0.0.1:8765
 *   OWL_VGGT_SERVICE_KEY  its access key
 *   OWL_VGGT_FRAMES       folder with photos (name order); OWL_VGGT_SERVICE_PHOTOS how many to send (default 2)
 * Photos are cropped and scaled with the app's own code (VggtInput.packTo at 392 × 518) and sent as JPEG.
 */
class VggtServiceCheck {
    @Test fun clientRunsTheRealService() {
        val url = System.getenv("OWL_VGGT_SERVICE_URL"); val key = System.getenv("OWL_VGGT_SERVICE_KEY"); val dir = System.getenv("OWL_VGGT_FRAMES")
        assumeTrue("set OWL_VGGT_SERVICE_URL, OWL_VGGT_SERVICE_KEY and OWL_VGGT_FRAMES", url != null && key != null && dir != null)
        val n = System.getenv("OWL_VGGT_SERVICE_PHOTOS")?.toInt() ?: 2
        val files = File(dir!!).listFiles().orEmpty().filter { it.extension.lowercase() in setOf("png", "jpg", "jpeg") }.sortedBy { it.name }
        assertTrue("need $n photos", files.size >= n)
        val c = VggtRemote(url!!, key!!)
        val h = c.health()
        println("SERVICE health: loaded=${h.loaded} device=${h.device} gpu=${h.gpu}")
        val scan = c.newScan()
        try {
            for (k in 0 until n) {
                val img = ImageIO.read(files[(k * files.size) / n])
                val planes = FloatArray(VggtInput.FULL.frameSize)
                VggtInput.packTo(img.getRGB(0, 0, img.width, img.height, null, 0, img.width), img.width, img.height, 1.0, planes, 0, VggtInput.H, VggtInput.W)
                val jpeg = jpeg(planes, quality = 0.92f)
                val t0 = System.nanoTime()
                c.putPhoto(scan, k, jpeg)
                val live = c.run(scan, stride = 4)
                println("SERVICE photo ${k + 1}: %d KB sent; live result %d × %d × %d (%d KB), model %.1f s, round trip %.1f s".format(
                    jpeg.size / 1024, live.raw.frames, live.raw.height, live.raw.width, live.bytes / 1024, live.modelSeconds, (System.nanoTime() - t0) / 1e9))
                assertEquals(k + 1, live.raw.frames)
                assertEquals((VggtInput.H + 3) / 4, live.raw.height); assertEquals(VggtInput.W / 4, live.raw.width)
            }
            val full = c.run(scan, stride = 1)
            assertEquals(n, full.raw.frames); assertEquals(VggtInput.H, full.raw.height); assertEquals(VggtInput.W, full.raw.width)
            assertTrue("depth must be finite and positive", full.raw.depth.all { it.isFinite() && it > 0f })
            val room = RoomFinder.find(full.raw.toRoomInput(usePhoneLens = false))
            println("SERVICE final %d × %d × %d (%d KB); room finder: floor=%s ceiling=%s error=%s".format(full.raw.frames, full.raw.height,
                full.raw.width, full.bytes / 1024, room.floorFound, room.ceilingFound, room.error))
        } finally {
            c.delete(scan)
        }
    }

    /** One packed 392 × 518 photo (float RGB planes) as JPEG, the way the phone will send it. */
    private fun jpeg(planes: FloatArray, quality: Float): ByteArray {
        val h = VggtInput.H; val w = VggtInput.W; val plane = h * w
        val img = BufferedImage(w, h, BufferedImage.TYPE_INT_RGB)
        for (y in 0 until h) for (x in 0 until w) {
            fun c(ch: Int) = (planes[ch * plane + y * w + x] * 255f + 0.5f).toInt().coerceIn(0, 255)
            img.setRGB(x, y, (c(0) shl 16) or (c(1) shl 8) or c(2))
        }
        val out = ByteArrayOutputStream()
        val writer = ImageIO.getImageWritersByFormatName("jpeg").next()
        ImageIO.createImageOutputStream(out).use { ios ->
            writer.output = ios
            val p = writer.defaultWriteParam.apply { compressionMode = ImageWriteParam.MODE_EXPLICIT; compressionQuality = quality }
            writer.write(null, IIOImage(img, null, null), p)
        }
        writer.dispose()
        return out.toByteArray()
    }
}
