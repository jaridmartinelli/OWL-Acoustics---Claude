package com.owlacoustics.vggtrun

import java.io.File
import java.security.MessageDigest

/**
 * The phone model's files in the app's model folder. The 1.8 GB weights file may arrive whole (from Hugging Face) or
 * as numbered parts (chat attachments are limited to 500 MB): vggt_w8.onnx.data.part1of4 … part4of4. [finish] joins
 * the parts in order and checks both files against the published SHA-256 fingerprints, so a damaged download is
 * reported instead of crashing the model later.
 */
object ModelFiles {
    const val GRAPH = "vggt_w8.onnx"
    const val DATA = "vggt_w8.onnx.data"
    const val GRAPH_SHA256 = "eb83aa180ad4ed7c5724a785fea30def998d95154bf66010a11fcd568505aa3e"
    const val DATA_SHA256 = "bad13edb7988eee398b7a259182bddbaea4afc67a7fe659c284c6202cc2f2870"
    const val DATA_BYTES = 1_808_814_080L
    /**
     * Method 10C's 2-photo graph (2 × 252 × 336). It reads its weights from [DATA] (tools/vggt_room/pack_shared.py);
     * only the picture-size tables are inside it. Shipped inside the app and copied next to [DATA].
     */
    const val PAIR_GRAPH = "vggt_w8_pair.onnx"
    const val PAIR_GRAPH_SHA256 = "43126a8f92a734e1a948d81a32bb5c644821f5d1f5717011635cfa46d7301be8"
    const val PAIR_GRAPH_BYTES = 27_527_042L
    private val PART = Regex("""vggt_w8\.onnx\.data\.part(\d+)of(\d+)""")

    class Status(val ready: Boolean, val message: String)

    /** The name to store an incoming file under, or null if it is not one of the model files. Ignores " (1)" copies. */
    fun acceptedName(displayName: String): String? {
        val n = displayName.replace(Regex("""\s*\(\d+\)"""), "").trim()
        return if (n == GRAPH || n == DATA || PART.matches(n)) n else null
    }

    fun sha256(f: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { inp -> val buf = ByteArray(1 shl 20); while (true) { val r = inp.read(buf); if (r < 0) break; md.update(buf, 0, r) } }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    /** Joins complete parts, checks fingerprints, removes parts once joined. Safe to call repeatedly. */
    fun finish(dir: File, graphSha: String = GRAPH_SHA256, dataSha: String = DATA_SHA256, dataBytes: Long = DATA_BYTES): Status {
        val data = File(dir, DATA)
        val parts = dir.listFiles().orEmpty().mapNotNull { f -> PART.matchEntire(f.name)?.let { m -> Triple(m.groupValues[1].toInt(), m.groupValues[2].toInt(), f) } }
        if (!data.isFile && parts.isNotEmpty()) {
            val total = parts.maxOf { it.second }
            val have = parts.filter { it.second == total }.associate { it.first to it.third }
            val missing = (1..total).filter { it !in have }
            if (missing.isNotEmpty()) return Status(false, "Still need part ${missing.joinToString(", ")} of $total.")
            val tmp = File(dir, "$DATA.joining")
            val md = MessageDigest.getInstance("SHA-256")
            tmp.outputStream().buffered(1 shl 20).use { out ->
                for (i in 1..total) have.getValue(i).inputStream().use { inp ->
                    val buf = ByteArray(1 shl 20); while (true) { val r = inp.read(buf); if (r < 0) break; md.update(buf, 0, r); out.write(buf, 0, r) }
                }
            }
            val got = md.digest().joinToString("") { "%02x".format(it) }
            if (got != dataSha || tmp.length() != dataBytes) {
                tmp.delete()
                return Status(false, "The joined file is damaged (fingerprint does not match). Download the parts again.")
            }
            if (!tmp.renameTo(data)) return Status(false, "Could not save the joined file.")
            have.values.forEach { it.delete() }
        }
        val graph = File(dir, GRAPH)
        if (!graph.isFile) return Status(false, "Still need $GRAPH (4 MB).")
        if (!data.isFile) return Status(false, "Still need the weights: $DATA, or its 4 parts.")
        if (data.length() != dataBytes || sha256(data) != dataSha) { data.delete(); return Status(false, "$DATA is damaged. Download it again.") }
        if (sha256(graph) != graphSha) { graph.delete(); return Status(false, "$GRAPH is damaged. Download it again.") }
        return Status(true, "Model ready.")
    }
}
