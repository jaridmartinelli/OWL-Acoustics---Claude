package com.owlacoustics.vggtrun

import ai.onnxruntime.OrtEnvironment
import com.owlacoustics.domain.vggtscan.RawRun
import com.owlacoustics.domain.vggtscan.RoomFinder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import javax.imageio.ImageIO
import kotlin.math.abs

/**
 * Runs the Capture Lab's own model code ([VggtInput.pack] + [VggtSession], the same calls the app makes) with the real
 * 1.8 GB phone model on a computer, then the app's room finder. Needs ~9 GB, so it is skipped unless pointed at the
 * files, and is best run in its own JVM (gradle :vggtrun:writeTestClasspath, then java ... JUnitCore):
 *   OWL_VGGT_MODEL   packed phone model (vggt_w8.onnx, with vggt_w8.onnx.data next to it)
 *   OWL_VGGT_FRAMES  folder with 8 photos (taken in name order)
 *   OWL_VGGT_FOCAL   the photos' focal length in their own pixels (optional; else VGGT's guess is used)
 *   OWL_VGGT_COMPARE a .bin written by tools/vggt_room (Python, same model and photos) to compare with (optional)
 *   OWL_VGGT_OUT     where to write this run's .bin (optional)
 * Evidence level: the app's code on a desktop JVM with desktop ONNX Runtime, not on Android.
 */
class VggtRealModelCheck {
    @Test fun appCodeRunsTheRealPhoneModel() {
        val model = System.getenv("OWL_VGGT_MODEL"); val frames = System.getenv("OWL_VGGT_FRAMES")
        assumeTrue("set OWL_VGGT_MODEL and OWL_VGGT_FRAMES", model != null && frames != null && File(model).isFile)
        val photos = File(frames!!).listFiles().orEmpty().filter { it.extension.lowercase() in setOf("png", "jpg", "jpeg") }.sortedBy { it.name }
        assertTrue("need 8 photos", photos.size >= VggtInput.FRAMES)
        val focalIn = System.getenv("OWL_VGGT_FOCAL")?.toDouble()
        val images = FloatArray(VggtInput.SIZE)
        val focals = DoubleArray(VggtInput.FRAMES)
        val step = photos.size.toDouble() / VggtInput.FRAMES
        for (k in 0 until VggtInput.FRAMES) {
            val img = ImageIO.read(photos[(k * step).toInt()])
            val rgb = img.getRGB(0, 0, img.width, img.height, null, 0, img.width)
            focals[k] = VggtInput.pack(rgb, img.width, img.height, focalIn ?: 1.0, images, k)
        }
        val env = OrtEnvironment.getEnvironment().also { runCatching { it.setTelemetry(false) } }
        val t0 = System.nanoTime()
        val out = VggtSession.open(env, model!!, 4).use { s ->
            println("REAL-MODEL load %.1f s".format((System.nanoTime() - t0) / 1e9))
            s.run(images)
        }
        println("REAL-MODEL run %.1f s".format(out.seconds))
        val run = RawRun(VggtInput.FRAMES, VggtInput.H, VggtInput.W, out.poseEnc, out.depth, out.conf,
            focalIn?.let { FloatArray(VggtInput.FRAMES) { k -> focals[k].toFloat() } })
        System.getenv("OWL_VGGT_OUT")?.let { p -> File(p).outputStream().use { run.write(it) } }
        val g0 = System.nanoTime()
        val room = RoomFinder.find(run.toRoomInput())
        println("REAL-MODEL room finder %.1f s: floor=%s ceiling=%s H=%s lx=%s ly=%s outline=%s directions=%d error=%s".format(
            (System.nanoTime() - g0) / 1e9, room.floorFound, room.ceilingFound, room.ceilingMinusFloor, room.lengthX, room.lengthY,
            room.outline?.size, room.outlineDirections, room.error))
        assertTrue("depth must be finite and positive", out.depth.all { it.isFinite() && it > 0f })
        System.getenv("OWL_VGGT_COMPARE")?.let { p ->
            val ref = File(p).inputStream().use { RawRun.read(it) }
            val rel = out.depth.indices.filter { ref.conf[it] > 1.5f }.map { abs(out.depth[it] - ref.depth[it]) / maxOf(ref.depth[it], 1e-6f) }.sorted()
            val poseDiff = out.poseEnc.indices.maxOf { abs(out.poseEnc[it] - ref.poseEnc[it]) }
            println("REAL-MODEL vs Python run: depth relative difference median %.2e, p99 %.2e; pose max abs difference %.2e".format(
                rel[rel.size / 2], rel[(rel.size * 0.99).toInt()], poseDiff))
            assertTrue("depth must match the Python run (median rel diff ${rel[rel.size / 2]})", rel[rel.size / 2] < 1e-3)
            assertEquals("pose must match the Python run", 0.0, poseDiff.toDouble(), 1e-2)
        }
    }
}
