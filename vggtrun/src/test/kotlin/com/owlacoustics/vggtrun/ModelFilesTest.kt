package com.owlacoustics.vggtrun

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files
import java.security.MessageDigest

class ModelFilesTest {
    private fun sha(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b).joinToString("") { "%02x".format(it) }
    private val graph = ByteArray(1000) { (it * 7).toByte() }
    private val data = ByteArray(10_000) { (it * 13 + 5).toByte() }

    private fun dir() = Files.createTempDirectory("model").toFile()
    private fun finish(d: File) = ModelFiles.finish(d, sha(graph), sha(data), data.size.toLong())
    private fun parts(d: File, n: Int, skip: Int? = null, damage: Int? = null) {
        val size = (data.size + n - 1) / n
        for (i in 1..n) {
            if (i == skip) continue
            val chunk = data.copyOfRange((i - 1) * size, minOf(i * size, data.size))
            if (i == damage) chunk[0] = (chunk[0] + 1).toByte()
            File(d, "vggt_w8.onnx.data.part${i}of$n").writeBytes(chunk)
        }
    }

    @Test fun partsAreJoinedCheckedAndRemoved() {
        val d = dir(); File(d, ModelFiles.GRAPH).writeBytes(graph); parts(d, 4)
        val s = finish(d)
        assertTrue(s.message, s.ready)
        assertTrue(File(d, ModelFiles.DATA).readBytes().contentEquals(data))
        assertTrue(d.listFiles()!!.none { "part" in it.name })
        assertTrue(finish(d).ready)          // calling again is fine
    }

    @Test fun missingPartIsNamed() {
        val d = dir(); File(d, ModelFiles.GRAPH).writeBytes(graph); parts(d, 4, skip = 3)
        val s = finish(d)
        assertFalse(s.ready); assertEquals("Still need part 3 of 4.", s.message)
    }

    @Test fun damagedPartIsCaughtAndNothingIsKept() {
        val d = dir(); File(d, ModelFiles.GRAPH).writeBytes(graph); parts(d, 4, damage = 2)
        val s = finish(d)
        assertFalse(s.ready); assertTrue(s.message, "damaged" in s.message)
        assertFalse(File(d, ModelFiles.DATA).exists())
    }

    @Test fun wholeFilesWorkAndDamagedGraphIsCaught() {
        val d = dir(); File(d, ModelFiles.DATA).writeBytes(data); File(d, ModelFiles.GRAPH).writeBytes(graph)
        assertTrue(finish(d).ready)
        File(d, ModelFiles.GRAPH).writeBytes(graph.copyOf().also { it[5] = 0 })
        val s = finish(d); assertFalse(s.ready); assertTrue(s.message, "damaged" in s.message)
    }

    @Test fun downloadCopyNamesAreAccepted() {
        assertEquals("vggt_w8.onnx", ModelFiles.acceptedName("vggt_w8.onnx (1)"))
        assertEquals("vggt_w8.onnx", ModelFiles.acceptedName("vggt_w8 (1).onnx"))
        assertEquals("vggt_w8.onnx.data.part2of4", ModelFiles.acceptedName("vggt_w8.onnx.data.part2of4 (1)"))
        assertEquals("vggt_w8.onnx.data", ModelFiles.acceptedName("vggt_w8.onnx.data"))
        assertNull(ModelFiles.acceptedName("holiday.jpg"))
    }
}
