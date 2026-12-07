package com.owlacoustics.vggtremote

import com.owlacoustics.domain.vggtscan.RawRun
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI

/**
 * Client for the OWL VGGT service (`server/owl_vggt`), Capture Lab method 10D: the phone sends each photo as it is
 * taken (upright, cropped to 392 × 518 like method 9) and asks for VGGT's result on all photos so far. The answer is the
 * lab's raw-run format, so the wire mesh and the room finder run on the phone exactly as for method 9.
 *
 * Blocking calls: use a background thread. The access key goes in the Authorization header only, never in the address.
 */
class VggtRemote(
    baseUrl: String,
    private val accessKey: String,
    private val connectTimeoutMs: Int = 10_000,
    private val readTimeoutMs: Int = 180_000,
) {
    private val base = baseUrl.trim().trimEnd('/')

    init {
        require(base.startsWith("https://") || base.startsWith("http://")) { "The address must start with https:// or http://" }
        require(accessKey.isNotBlank()) { "No access key" }
    }

    class Health(val loaded: Boolean, val device: String, val gpu: String?, val error: String?, val maxPhotos: Int)

    /** [photos][i] = the photo index of frame i in [raw]. */
    class Run(val photos: IntArray, val raw: RawRun, val modelSeconds: Double, val bytes: Int)

    /** The service answered with an error status (0 = no usable answer). */
    class ServiceError(val status: Int, message: String) : IOException(message)

    fun health(): Health {
        val j = String(request("GET", "/v1/health").second)
        return Health(bool(j, "loaded"), str(j, "device") ?: "?", str(j, "gpu"), str(j, "error"), int(j, "max_photos") ?: 0)
    }

    fun newScan(): String = str(String(request("POST", "/v1/scans").second), "scan")
        ?: throw ServiceError(0, "The service did not return a scan id")

    /** [image]: JPEG or PNG, exactly 392 wide × 518 high, upright. Sending index [k] again replaces that photo. */
    fun putPhoto(scan: String, k: Int, image: ByteArray, contentType: String = "image/jpeg") {
        request("PUT", "/v1/scans/$scan/photos/$k", image, contentType)
    }

    /** VGGT on all photos so far; depth and confidence keep every [stride]-th pixel (1, 2, 4 or 8). */
    fun run(scan: String, stride: Int = 1): Run {
        require(stride in setOf(1, 2, 4, 8)) { "stride must be 1, 2, 4 or 8" }
        val (headers, body) = request("GET", "/v1/scans/$scan/run?stride=$stride")
        val raw = RawRun.read(body.inputStream())
        val photos = headers["x-owl-photos"].orEmpty().split(',').filter { it.isNotBlank() }.map { it.trim().toInt() }.toIntArray()
        if (photos.size != raw.frames) throw ServiceError(0, "The service returned ${raw.frames} frames for ${photos.size} photos")
        return Run(photos, raw, headers["x-owl-model-seconds"]?.toDoubleOrNull() ?: Double.NaN, body.size)
    }

    /** Deletes the scan's photos on the service. */
    fun delete(scan: String) {
        request("DELETE", "/v1/scans/$scan")
    }

    private fun request(method: String, path: String, body: ByteArray? = null, contentType: String? = null): Pair<Map<String, String>, ByteArray> {
        val c = URI(base + path).toURL().openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = connectTimeoutMs
            c.readTimeout = readTimeoutMs
            c.useCaches = false
            c.instanceFollowRedirects = false   // the key must not follow a redirect to another host
            c.setRequestProperty("Authorization", "Bearer $accessKey")
            if (body != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", contentType ?: "application/octet-stream")
                c.setFixedLengthStreamingMode(body.size)
                c.outputStream.use { it.write(body) }
            }
            val status = c.responseCode
            val data = (if (status in 200..299) c.inputStream else c.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
            if (status !in 200..299) {
                val text = String(data)
                throw ServiceError(status, "The service answered $status: " + (str(text, "error") ?: text.take(200)))
            }
            val headers = c.headerFields.filterKeys { it != null }.mapKeys { it.key.lowercase() }.mapValues { it.value.joinToString(",") }
            return headers to data
        } finally {
            c.disconnect()
        }
    }

    companion object {
        private fun key(k: String) = "\"" + Regex.escape(k) + "\"\\s*:\\s*"
        internal fun str(json: String, k: String): String? =
            Regex(key(k) + "\"((?:[^\"\\\\]|\\\\.)*)\"").find(json)?.groupValues?.get(1)?.replace("\\\"", "\"")?.replace("\\\\", "\\")
        internal fun bool(json: String, k: String) = Regex(key(k) + "true").containsMatchIn(json)
        internal fun int(json: String, k: String) = Regex(key(k) + "(-?\\d+)").find(json)?.groupValues?.get(1)?.toInt()
    }
}
