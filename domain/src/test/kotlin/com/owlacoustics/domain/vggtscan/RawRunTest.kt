package com.owlacoustics.domain.vggtscan

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File

class RawRunTest {
    @Test fun roundTrip() {
        val s = 2; val h = 14; val w = 28
        val r = RawRun(s, h, w, FloatArray(s * 9) { it * 0.1f }, FloatArray(s * h * w) { 1f + it }, FloatArray(s * h * w) { 2f })
        val bytes = ByteArrayOutputStream().also { r.write(it) }.toByteArray()
        val back = RawRun.read(ByteArrayInputStream(bytes))
        assertEquals(h, back.height); assertArrayEquals(r.depth, back.depth, 0f); assertArrayEquals(r.poseEnc, back.poseEnc, 0f)
    }

    @Test fun focalBlockRoundTripAndOldFilesStillRead() {
        val s = 2; val h = 14; val w = 14
        val withFocal = RawRun(s, h, w, FloatArray(s * 9) { 0.1f * it }, FloatArray(s * h * w) { 1f }, FloatArray(s * h * w) { 2f }, floatArrayOf(598.2f, 601f))
        val back = RawRun.read(ByteArrayInputStream(ByteArrayOutputStream().also { withFocal.write(it) }.toByteArray()))
        assertArrayEquals(floatArrayOf(598.2f, 601f), back.focalPx!!, 0f)
        val old = RawRun(s, h, w, withFocal.poseEnc, withFocal.depth, withFocal.conf)
        val backOld = RawRun.read(ByteArrayInputStream(ByteArrayOutputStream().also { old.write(it) }.toByteArray()))
        org.junit.Assert.assertNull(backOld.focalPx)
    }

    /**
     * Parity with the Python room finder on a real run. Runs only when OWL_VGGT_RAW points at a .bin file
     * (from the phone or phone_sim.py); prints the Kotlin result and, if <file>.python.json exists, compares lengths.
     */
    @Test fun realRunParity() {
        val path = System.getenv("OWL_VGGT_RAW")
        assumeTrue("set OWL_VGGT_RAW to a .bin run", path != null && File(path).isFile)
        val run = File(path!!).inputStream().use { RawRun.read(it) }
        val res = RoomFinder.find(run.toRoomInput())
        println("KOTLIN floor=${res.floorFound} ceiling=${res.ceilingFound} H=${res.ceilingMinusFloor} cam=${res.cameraAboveFloor} " +
            "lx=${res.lengthX} ly=${res.lengthY} wallPoints=${res.wallPoints} error=${res.error}")
        println("KOTLIN outline directions=${res.outlineDirections}/360 corners=${res.outline?.size} walls=" + (res.outline?.let { o ->
            o.indices.joinToString { "%.3f".format(o[it].distanceTo(o[(it + 1) % o.size])) } } ?: "none"))
        val py = File("$path.python.json")
        if (py.isFile) {
            val txt = py.readText()
            fun num(k: String) = Regex("\"$k\": ([-0-9.eE]+)").find(txt)?.groupValues?.get(1)?.toDouble()
            val px = num("length_x"); val pyy = num("length_y")
            println("PYTHON lx=$px ly=$pyy H=${num("ceiling_minus_floor")}")
        }
    }
}
