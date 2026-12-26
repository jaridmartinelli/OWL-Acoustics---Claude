package com.owlacoustics.capturelab.live

import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.core.content.FileProvider
import com.owlacoustics.domain.livescan.FrameInfo
import com.owlacoustics.domain.livescan.LiveRoom
import java.io.BufferedWriter
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.atan2

/**
 * A small text log of one method 11 run (one line per processed frame: where the phone was, which anchor, how the
 * depth fitted, what shape came out), so a drift on the owner's phone can be traced afterwards (Dec 26). No pictures,
 * nothing sent anywhere: it stays in the app's own folder until the owner shares it with Test > Share log (U-14).
 */
class RunLog(private val ctx: Context) {
    private var file: File? = null
    private var out: BufferedWriter? = null
    val open get() = out != null

    @Synchronized fun start(mode: String, square: Boolean) {
        close()
        val dir = File(ctx.getExternalFilesDir(null) ?: ctx.filesDir, "runs").apply { mkdirs() }
        // keep the newest 10 logs
        dir.listFiles { f -> f.name.startsWith("live-") }?.sortedBy { it.name }?.dropLast(9)?.forEach { it.delete() }
        val name = "live-" + SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date()) + ".jsonl"
        file = File(dir, name)
        out = file!!.bufferedWriter()
        line("""{"start":"$name","mode":"$mode","square":$square}""")
    }

    @Synchronized fun frame(g: Grab, info: FrameInfo, room: LiveRoom, anchors: Int, modelMs: Long) {
        if (out == null) return
        val p = g.pose
        val yaw = Math.toDegrees(atan2(-p[8].toDouble(), -p[10].toDouble()))
        val corners = room.outline.joinToString(",") { "[%.3f,%.3f]".format(Locale.US, it.x, it.y) }
        line(String.format(Locale.US,
            """{"t":%d,"x":%.3f,"y":%.3f,"z":%.3f,"yaw":%.1f,"key":%d,"anchors":%d,"src":"%s","fit":%d,"arOk":%d,"floorOk":%d,"pts":%d,"ms":%d,"floor":%s,"ceil":%s,"walls":%d,"dirs":%d,"closed":%b,"corners":[%s]}""",
            g.timeNs / 1_000_000, p[12], p[13], p[14], yaw, g.keyId, anchors, info.source.name, info.fitSamples, info.arcoreAgreeing,
            info.floorAgreeing, info.points, modelMs, room.floorY?.let { "%.3f".format(Locale.US, it) } ?: "null",
            room.ceilingY?.let { "%.3f".format(Locale.US, it) } ?: "null", room.wallCount, room.coveredDirections, room.closed, corners))
    }

    private fun line(s: String) { runCatching { out?.apply { write(s); newLine() } } }

    @Synchronized fun close() { runCatching { out?.close() }; out = null }

    /** Opens the share sheet with the newest log. */
    fun share() {
        val f = synchronized(this) { runCatching { out?.flush() }; file }
        if (f == null || !f.exists()) { Toast.makeText(ctx, "No log yet: scan for a moment first.", Toast.LENGTH_SHORT).show(); return }
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"; putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, "OWL method 11 log ${f.name}"); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        ctx.startActivity(Intent.createChooser(send, "Share log").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}
