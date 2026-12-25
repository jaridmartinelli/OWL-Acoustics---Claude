package com.owlacoustics.vggtremote

import com.owlacoustics.domain.vggtscan.RawRun
import com.sun.net.httpserver.HttpExchange
import com.sun.net.httpserver.HttpServer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.net.InetSocketAddress

/** The 10D client against a stand-in service on this computer (protocol only; the real service has its own check). */
class VggtRemoteTest {
    private val key = "test-key-0123456789"
    private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
    private val url get() = "http://127.0.0.1:${server.address.port}"
    private val seen = ArrayList<String>()
    private var uploaded = ByteArray(0)

    private fun HttpExchange.answer(status: Int, body: ByteArray, type: String = "application/json", headers: Map<String, String> = emptyMap()) {
        responseHeaders.add("Content-Type", type)
        headers.forEach { (k, v) -> responseHeaders.add(k, v) }
        sendResponseHeaders(status, if (body.isEmpty()) -1 else body.size.toLong())
        if (body.isNotEmpty()) responseBody.use { it.write(body) } else close()
    }

    private fun serve(runFrames: Int = 2, runPhotos: String = "0,3") {
        server.createContext("/") { ex ->
            seen += "${ex.requestMethod} ${ex.requestURI}"
            if (ex.requestHeaders.getFirst("Authorization") != "Bearer $key") {
                ex.answer(401, """{"error": "missing or wrong access key"}""".toByteArray()); return@createContext
            }
            val p = ex.requestURI.path
            when {
                p == "/v1/health" -> ex.answer(200, """{"loaded": true, "device": "cuda", "gpu": "NVIDIA L4", "error": null, "max_photos": 32}""".toByteArray())
                p == "/v1/scans" -> ex.answer(200, """{"scan": "abc123"}""".toByteArray())
                p.startsWith("/v1/scans/abc123/photos/") -> { uploaded = ex.requestBody.readBytes(); ex.answer(200, """{"photos": 1}""".toByteArray()) }
                p == "/v1/scans/abc123/run" -> {
                    val h = 14; val w = 16
                    val raw = RawRun(runFrames, h, w, FloatArray(9 * runFrames) { it * 0.1f }, FloatArray(runFrames * h * w) { 1f + it },
                        FloatArray(runFrames * h * w) { 2f })
                    val body = ByteArrayOutputStream().also { raw.write(it) }.toByteArray()
                    ex.answer(200, body, "application/octet-stream", mapOf("X-OWL-Photos" to runPhotos, "X-OWL-Model-Seconds" to "0.250"))
                }
                p == "/v1/scans/abc123" && ex.requestMethod == "DELETE" -> ex.answer(204, ByteArray(0))
                p == "/v1/moved/v1/health" -> { ex.responseHeaders.add("Location", "http://example.com/v1/health"); ex.answer(302, ByteArray(0)) }
                else -> ex.answer(404, """{"error": "unknown scan (deleted, or idle too long)"}""".toByteArray())
            }
        }
        server.start()
    }

    @After fun stop() = server.stop(0)

    @Test fun scanFlowSendsTheKeyAndReadsTheRawRun() {
        serve()
        val c = VggtRemote(url, key)
        val h = c.health()
        assertTrue(h.loaded); assertEquals("cuda", h.device); assertEquals("NVIDIA L4", h.gpu); assertEquals(null, h.error); assertEquals(32, h.maxPhotos)
        val scan = c.newScan()
        assertEquals("abc123", scan)
        val jpeg = ByteArray(5000) { (it % 251).toByte() }
        c.putPhoto(scan, 3, jpeg)
        assertArrayEquals(jpeg, uploaded)
        val r = c.run(scan, stride = 4)
        assertArrayEquals(intArrayOf(0, 3), r.photos)
        assertEquals(2, r.raw.frames); assertEquals(14, r.raw.height); assertEquals(16, r.raw.width)
        assertEquals(1f, r.raw.depth[0], 0f); assertEquals(0.25, r.modelSeconds, 1e-9)
        c.delete(scan)
        assertEquals(listOf("GET /v1/health", "POST /v1/scans", "PUT /v1/scans/abc123/photos/3", "GET /v1/scans/abc123/run?stride=4",
            "DELETE /v1/scans/abc123"), seen)
    }

    @Test fun wrongKeyGivesTheServiceMessage() {
        serve()
        try { VggtRemote(url, "another-key-012345").health(); fail() } catch (e: VggtRemote.ServiceError) {
            assertEquals(401, e.status); assertTrue(e.message!!, e.message!!.endsWith("missing or wrong access key"))
        }
    }

    @Test fun frameCountMustMatchThePhotoList() {
        serve(runFrames = 2, runPhotos = "0")
        try { VggtRemote(url, key).run("abc123"); fail() } catch (e: VggtRemote.ServiceError) { assertEquals(0, e.status) }
    }

    @Test fun redirectsAreNotFollowedSoTheKeyStaysWithThisService() {
        serve()
        try { VggtRemote("$url/v1/moved", key).health(); fail() } catch (e: VggtRemote.ServiceError) { assertEquals(302, e.status) }
        assertEquals(listOf("GET /v1/moved/v1/health"), seen)
    }

    @Test fun addressMustBeHttp() {
        try { VggtRemote("ftp://example.com", key); fail() } catch (e: IllegalArgumentException) { }
    }
}
