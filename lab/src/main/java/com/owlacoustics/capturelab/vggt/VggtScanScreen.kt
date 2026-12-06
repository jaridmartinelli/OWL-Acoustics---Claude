package com.owlacoustics.capturelab.vggt

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Bitmap
import android.os.BatteryManager
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PointMode
import androidx.compose.ui.graphics.drawscope.Stroke
import com.owlacoustics.domain.geometry.Polygons
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import com.owlacoustics.capturelab.CameraFeed
import com.owlacoustics.capturelab.FeetField
import com.owlacoustics.capturelab.LabResult
import com.owlacoustics.capturelab.LabStore
import com.owlacoustics.capturelab.Method
import com.owlacoustics.capturelab.OutlineDrawing
import com.owlacoustics.capturelab.P
import com.owlacoustics.capturelab.UprightFrame
import com.owlacoustics.capturelab.ft
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.vggtscan.RoomFinder
import com.owlacoustics.domain.vggtscan.VggtGeometry
import com.owlacoustics.vggtrun.ModelFiles
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.DataOutputStream
import java.io.File
import java.util.UUID
import java.util.concurrent.atomic.AtomicReference

internal const val FT = 0.3048

/** Result of one on-device run, kept on screen so the ceiling height can be changed afterwards. */
internal class Run(val room: RoomFinder.Result, val loadS: Double, val runS: Double, val geomS: Double,
                  val peakMb: Long, val tempBefore: Double?, val tempAfter: Double?, val savedTo: File?,
                  /** Which focal length built the 3D points, for the screen. */
                  val lens: String = "")

private fun batteryC(ctx: Context): Double? =
    ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Int.MIN_VALUE)
        ?.takeIf { it != Int.MIN_VALUE }?.let { it / 10.0 }

/**
 * One run folder for checking on a computer: run.bin (header frames, H, W, then pose, depth, confidence as float32,
 * the format of RawRun / phone_sim.py), the 8 photos exactly as the model saw them, and info.json.
 */
private fun saveRun(root: File, images: FloatArray, out: VggtRunner.Output, info: String, focals: FloatArray?): File {
    val dir = File(root, "vggt-run-${System.currentTimeMillis()}").apply { mkdirs() }
    DataOutputStream(File(dir, "run.bin").outputStream().buffered()).use { d ->
        d.writeInt(VggtRunner.FRAMES); d.writeInt(VggtRunner.H); d.writeInt(VggtRunner.W)
        for (a in listOfNotNull(out.poseEnc, out.depth, out.conf, focals)) { d.writeInt(a.size); a.forEach { d.writeFloat(it) } }
    }
    val plane = VggtRunner.H * VggtRunner.W
    for (k in 0 until VggtRunner.FRAMES) {
        val px = IntArray(plane) { i ->
            fun c(ch: Int) = (images[k * 3 * plane + ch * plane + i] * 255f + 0.5f).toInt().coerceIn(0, 255)
            (0xFF shl 24) or (c(0) shl 16) or (c(1) shl 8) or c(2)
        }
        val bmp = Bitmap.createBitmap(px, VggtRunner.W, VggtRunner.H, Bitmap.Config.ARGB_8888)
        File(dir, "frame-${k + 1}.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        bmp.recycle()
    }
    File(dir, "info.json").writeText(info)
    return dir
}

private fun shareRun(ctx: Context, dir: File) {
    val uris = ArrayList(dir.listFiles().orEmpty().sortedBy { it.name }.map {
        FileProvider.getUriForFile(ctx, ctx.packageName + ".files", it)
    })
    val send = Intent(Intent.ACTION_SEND_MULTIPLE).apply {
        type = "*/*"; putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
        putExtra(Intent.EXTRA_SUBJECT, "OWL method 9 run ${dir.name}"); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    ctx.startActivity(Intent.createChooser(send, "Share run"))
}

@Composable
fun VggtScanScreen(store: LabStore, back: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val latest = remember { AtomicReference<UprightFrame?>(null) }
    val images = remember { FloatArray(VggtRunner.FRAMES * 3 * VggtRunner.H * VggtRunner.W) }
    val focals = remember { DoubleArray(VggtRunner.FRAMES) }
    val lensSources = remember { Array(VggtRunner.FRAMES) { "" } }
    var taken by remember { mutableIntStateOf(0) }
    var status by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var run by remember { mutableStateOf<Run?>(null) }
    val started = remember { System.currentTimeMillis() }
    var modelOk by remember { mutableStateOf(File(VggtRunner.modelDir(ctx), ModelFiles.GRAPH).isFile && File(VggtRunner.modelDir(ctx), ModelFiles.DATA).isFile) }
    val importer = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@rememberLauncherForActivityResult
        busy = true; status = "Copying model files…"
        scope.launch {
            val msg = withContext(Dispatchers.IO) {
                runCatching {
                    val dir = VggtRunner.modelDir(ctx).apply { mkdirs() }
                    val copied = ArrayList<String>()
                    for (u in uris) {
                        val shown = ctx.contentResolver.query(u, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                            ?.use { c -> if (c.moveToFirst()) c.getString(0) else null } ?: continue
                        val name = ModelFiles.acceptedName(shown) ?: continue
                        val tmp = File(dir, "$name.copying")
                        ctx.contentResolver.openInputStream(u)!!.use { inp -> tmp.outputStream().use { inp.copyTo(it, 1 shl 20) } }
                        File(dir, name).delete()
                        if (!tmp.renameTo(File(dir, name))) error("could not save $name")
                        copied += name
                    }
                    withContext(Dispatchers.Main) { status = "Checking the model files (about a minute)…" }
                    val st = ModelFiles.finish(dir)
                    (if (copied.isEmpty()) "None of the chosen files is a model file. " else "") + st.message
                }.getOrElse { "Copy failed: " + (it.message ?: it.javaClass.simpleName) }
            }
            modelOk = File(VggtRunner.modelDir(ctx), ModelFiles.GRAPH).isFile && File(VggtRunner.modelDir(ctx), ModelFiles.DATA).isFile
            busy = false; status = msg
        }
    }

    Column(Modifier.fillMaxSize().safeDrawingPadding().padding(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("9 · VGGT scan", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
            TextButton(back) { Text("Back") }
        }
        if (!modelOk) {
            Text("Model files are not on this phone yet.", color = MaterialTheme.colorScheme.error)
            Text("Download vggt_w8.onnx and the weights: either vggt_w8.onnx.data (1.8 GB) or its 4 parts " +
                "(vggt_w8.onnx.data.part1of4 … part4of4). Then tap Import and select them all; you can also import them in " +
                "several goes. The parts are joined and checked here. Needs about 4 GB free while joining.",
                style = MaterialTheme.typography.bodySmall)
            Button({ importer.launch(arrayOf("*/*")) }, enabled = !busy) { Text("Import model files") }
            Text("The app keeps its own copy (about 1.8 GB); the downloads can be deleted afterwards.", style = MaterialTheme.typography.labelSmall)
            if (status.isNotEmpty()) Text(status, style = MaterialTheme.typography.bodySmall)
            return@Column
        }
        val r = run
        if (r == null) {
            Box(Modifier.fillMaxWidth().weight(1f)) {
                CameraFeed(Modifier.fillMaxSize(), step = 1) { latest.set(it) }
            }
            Text(if (taken < VggtRunner.FRAMES)
                "Photo ${taken + 1} of ${VggtRunner.FRAMES}: hold the phone upright with the ceiling line in view. Turn about 45° between photos so each overlaps the last."
            else "8 photos taken. Run the model (takes a while; the phone may get warm).", style = MaterialTheme.typography.bodySmall)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Button({
                    val f = latest.get()
                    if (f == null) status = "No camera frame yet" else {
                        focals[taken] = VggtRunner.pack(f, images, taken); lensSources[taken] = f.lensSource; taken++; status = ""
                    }
                }, enabled = !busy && taken < VggtRunner.FRAMES) { Text("Take photo") }
                OutlinedButton({ if (taken > 0) taken-- }, enabled = !busy && taken > 0) { Text("Undo photo") }
                Button({
                    busy = true; status = "Loading model…"
                    scope.launch {
                        val res = runCatching {
                            withContext(Dispatchers.Default) {
                                val tB = batteryC(ctx)
                                val t0 = System.nanoTime()
                                VggtRunner.open(ctx).use { m ->
                                    val loadS = (System.nanoTime() - t0) / 1e9
                                    withContext(Dispatchers.Main) { status = "Running model on 8 photos…" }
                                    val out = m.run(images)
                                    val tA = batteryC(ctx)
                                    val g0 = System.nanoTime()
                                    // the phone's own lens values when it reports them (VGGT misjudges tall images' field of view)
                                    val phoneLens = lensSources.all { it == "calibration" || it == "focal+sensor" }
                                    val lensUsed = if (phoneLens) "phone ${lensSources.first()} (f = %.0f px)".format(focals.average())
                                                   else "VGGT's own guess (phone lens unknown)"
                                    val input = VggtGeometry.toRoomInput(out.poseEnc, out.depth, out.conf, VggtRunner.FRAMES, VggtRunner.H, VggtRunner.W,
                                        if (phoneLens) focals.copyOf() else null)
                                    val room = RoomFinder.find(input)
                                    val geomS = (System.nanoTime() - g0) / 1e9
                                    val info = """{"app":"0.4.6-lab","frames":${VggtRunner.FRAMES},"height":${VggtRunner.H},"width":${VggtRunner.W},""" +
                                        """"load_s":$loadS,"model_s":${out.seconds},"geometry_s":$geomS,"peak_native_mb":${out.peakNativeMb},""" +
                                        """"battery_c_before":${tB ?: "null"},"battery_c_after":${tA ?: "null"},""" +
                                        """"floor_found":${room.floorFound},"ceiling_found":${room.ceilingFound},""" +
                                        """"ceiling_minus_floor":${room.ceilingMinusFloor},"length_x":${room.lengthX},"length_y":${room.lengthY},""" +
                                        """"error":${room.error?.let { "\"" + it.replace("\"", "'") + "\"" } ?: "null"},""" +
                                        """"lens":"$lensUsed","focal_px":[${focals.joinToString(",") { "%.2f".format(it) }}],""" +
                                        """"device":"${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}","android":${android.os.Build.VERSION.SDK_INT}}"""
                                    val saved = runCatching {
                                        saveRun(File(ctx.getExternalFilesDir(null), "runs"), images, out, info,
                                            if (phoneLens) FloatArray(focals.size) { focals[it].toFloat() } else null)
                                    }.getOrNull()
                                    Run(room, loadS, out.seconds, geomS, out.peakNativeMb, tB, tA, saved, lensUsed)
                                }
                            }
                        }
                        busy = false
                        res.onSuccess { run = it; status = "" }.onFailure { status = "Failed: " + (it.message ?: it.javaClass.simpleName) }
                    }
                }, enabled = !busy && taken == VggtRunner.FRAMES) { Text("Run") }
            }
        } else {
            RunResult(r, Modifier.weight(1f),
                onSave = { corners, note ->
                    store.addResult(LabResult(UUID.randomUUID().toString(), Method.VGGT_SCAN, System.currentTimeMillis(),
                        System.currentTimeMillis() - started, VggtRunner.FRAMES, corners.map { P(it.x, it.y) }, note = note))
                    back()
                },
                onShare = { dir -> runCatching { shareRun(ctx, dir) }.onFailure { status = "Share failed: ${it.message}" } },
                onNewScan = { run = null; taken = 0 })
        }
        if (status.isNotEmpty()) Text(status, style = MaterialTheme.typography.bodySmall)
    }
}

/** Result of one run; the ceiling height can be changed afterwards and the outline rescales. */
@Composable
internal fun RunResult(r: Run, modifier: Modifier, onSave: (List<Vec2>, String) -> Unit, onShare: (File) -> Unit, onNewScan: () -> Unit) {
    var ceilingM by remember { mutableStateOf<Double?>(8 * FT) }
    var wallM by remember { mutableStateOf<Double?>(null) }
    Column(modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        val room = r.room
        Text("Load %.1f s · model %.1f s · geometry %.1f s · peak native memory %d MB".format(r.loadS, r.runS, r.geomS, r.peakMb),
            style = MaterialTheme.typography.bodySmall)
        Text("Battery " + (r.tempBefore?.let { "%.1f".format(it) } ?: "?") + " → " + (r.tempAfter?.let { "%.1f °C".format(it) } ?: "?"),
            style = MaterialTheme.typography.bodySmall)
        Text("Floor " + (if (room.floorFound) "found" else "not found") + " · ceiling " + (if (room.ceilingFound) "found" else "not found") +
            " · ${room.wallPoints} wall points", style = MaterialTheme.typography.bodySmall)
        if (r.lens.isNotEmpty()) Text("Lens: ${r.lens}", style = MaterialTheme.typography.bodySmall)
        room.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        FeetField("Ceiling height (measured or typed)", "8 0") { m, _ -> ceilingM = m }
        // metres per model unit: from the typed ceiling, or (no ceiling found) from one typed wall
        var k: Double? = ceilingM?.let { room.metresPerUnit(it) }
        var basis = "ceiling ${ceilingM?.let { ft(it) } ?: "?"}"
        val longestUnits: Double? = room.outline?.let { o -> o.indices.maxOf { o[it].distanceTo(o[(it + 1) % o.size]) } }
            ?: if (room.lengthX != null && room.lengthY != null) maxOf(room.lengthX!!, room.lengthY!!) else null
        if (k == null && longestUnits != null) {
            Text("No ceiling scale: enter the length of the longest wall instead.", color = MaterialTheme.colorScheme.error)
            FeetField("Longest wall (tape)", "") { m, _ -> wallM = m }
            wallM?.let { w -> k = w / longestUnits; basis = "wall ${ft(w)}" }
        }
        Text(if (room.outline != null) "Outline: ${room.outline!!.size} walls (walls seen all the way round)."
             else "Walls seen in ${room.outlineDirections} of 360 directions: turn all the way round for an outline " +
                  "with more than 4 walls. Showing the main rectangle.", style = MaterialTheme.typography.bodySmall)
        PlanView(room, Modifier.fillMaxWidth().height(220.dp))
        val kk = k
        val corners: List<Vec2>? = kk?.let { m ->
            room.outline?.map { it * m }
                ?: if (room.lengthX != null && room.lengthY != null) {
                    val a = room.lengthX!! * m; val b = room.lengthY!! * m
                    listOf(Vec2(0.0, 0.0), Vec2(a, 0.0), Vec2(a, b), Vec2(0.0, b))
                } else null
        }
        if (corners != null) {
            val sqft = Polygons.area(corners) / (0.3048 * 0.3048)
            Text("Room: ${corners.size} walls · %.0f sq ft  (scale from $basis)".format(sqft), style = MaterialTheme.typography.titleMedium)
            OutlineDrawing(corners, Modifier.fillMaxWidth().height(240.dp))
            room.cameraAboveFloor?.let { h -> kk?.let { m -> Text("Phone height ${ft(h * m)}", style = MaterialTheme.typography.labelSmall) } }
            Button({ onSave(corners, "scale: $basis; ${corners.size} walls; model %.0f s; peak %d MB".format(r.runS, r.peakMb)) }) {
                Text("Save result")
            }
        } else if (longestUnits == null) {
            Text("Walls were not found on both sides. Try again with more of the walls and ceiling line in view.")
        }
        r.savedTo?.let { dir ->
            Text("Run saved for checking: ${dir.name} (model output + the 8 photos)", style = MaterialTheme.typography.labelSmall)
            OutlinedButton({ onShare(dir) }) { Text("Share run") }
        }
        OutlinedButton(onNewScan) { Text("New scan") }
    }
}

/** Top view of what the model found: wall points (grey), fitted outline (teal), phone position (orange). Not to scale with feet. */
@Composable
private fun PlanView(room: RoomFinder.Result, modifier: Modifier) {
    val pts = room.planPoints
    if (pts.size < 4) return
    Canvas(modifier.padding(8.dp)) {
        var minX = Float.MAX_VALUE; var maxX = -Float.MAX_VALUE; var minY = Float.MAX_VALUE; var maxY = -Float.MAX_VALUE
        for (i in pts.indices step 2) { minX = minOf(minX, pts[i]); maxX = maxOf(maxX, pts[i]); minY = minOf(minY, pts[i + 1]); maxY = maxOf(maxY, pts[i + 1]) }
        val sc = minOf((size.width - 16) / (maxX - minX).coerceAtLeast(1e-6f), (size.height - 16) / (maxY - minY).coerceAtLeast(1e-6f))
        fun map(x: Float, y: Float) = Offset(8 + (x - minX) * sc, size.height - 8 - (y - minY) * sc)
        drawPoints(List(pts.size / 2) { map(pts[2 * it], pts[2 * it + 1]) }, PointMode.Points, Color(0x88707070), strokeWidth = 3f)
        room.outline?.let { o ->
            val path = Path().apply { o.forEachIndexed { i, p -> val q = map(p.x.toFloat(), p.y.toFloat()); if (i == 0) moveTo(q.x, q.y) else lineTo(q.x, q.y) }; close() }
            drawPath(path, Color(0xFF1F7A72), style = Stroke(4f))
        }
        room.planCamera?.let { c -> drawCircle(Color(0xFFE07B22), 7f, map(c.x.toFloat(), c.y.toFloat())) }
    }
}
