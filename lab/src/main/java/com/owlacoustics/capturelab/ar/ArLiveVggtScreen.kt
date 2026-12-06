package com.owlacoustics.capturelab.ar

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.google.ar.core.TrackingState
import com.owlacoustics.capturelab.LabResult
import com.owlacoustics.capturelab.LabStore
import com.owlacoustics.capturelab.Method
import com.owlacoustics.capturelab.P
import com.owlacoustics.capturelab.vggt.CaptureRing
import com.owlacoustics.capturelab.vggt.LiveCapture
import com.owlacoustics.capturelab.vggt.Run
import com.owlacoustics.capturelab.vggt.RunResult
import com.owlacoustics.capturelab.vggt.VggtRunner
import com.owlacoustics.capturelab.vggt.runVggtPipeline
import com.owlacoustics.capturelab.vggt.shareRun
import com.owlacoustics.domain.vggtscan.ScaleCheck
import com.owlacoustics.domain.vggtscan.VggtGeometry
import com.owlacoustics.vggtrun.ModelFiles
import com.owlacoustics.vggtrun.VggtInput
import com.owlacoustics.vggtrun.YuvConvert
import java.io.File
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.atan2

private fun sensorOrientation(ctx: Context, cameraId: String?): Int = runCatching {
    val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as CameraManager
    cm.getCameraCharacteristics(cameraId ?: return 90).get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90
}.getOrDefault(90)

/**
 * Option A (lab method 10A): ARCore's live planes as the wire mesh while the person turns; 8 photos are taken
 * automatically from ARCore's camera image with ARCore's calibrated lens; after the turn VGGT measures the room.
 * ARCore also tracks the phone in metres, which gives a second real-size estimate shown next to the typed ceiling.
 */
@Composable
fun ArLiveVggtScreen(store: LabStore, onDone: () -> Unit) = ArGate(onDone) {
    val ctx = LocalContext.current
    val c = remember { ArController(ctx, depthWanted = false) }
    val ok = remember { c.create() }
    val s by c.snap.collectAsState()
    val cap = remember { LiveCapture() }
    val positions = remember { arrayOfNulls<DoubleArray>(VggtInput.FRAMES) }
    val modelOk = remember { File(VggtRunner.modelDir(ctx), ModelFiles.GRAPH).isFile && File(VggtRunner.modelDir(ctx), ModelFiles.DATA).isFile }
    var run by remember { mutableStateOf<Run?>(null) }
    var running by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    val capturing = remember { AtomicBoolean(true) }
    val started = remember { System.currentTimeMillis() }
    DisposableEffect(c) { onDispose { cap.close() } }

    DisposableEffect(c, ok) {
        var lastQ: FloatArray? = null; var lastT = 0L; var rotation: Int? = null
        c.frameTap = tap@{ frame ->
            val cam = frame.camera
            if (!capturing.get() || !modelOk || cam.trackingState != TrackingState.TRACKING) return@tap
            val pose = cam.pose
            val fwd = pose.getTransformedAxis(2, -1f)                 // ARCore cameras look along −z
            val heading = Math.toDegrees(atan2(-fwd[2].toDouble(), fwd[0].toDouble()))
            val q = floatArrayOf(pose.qx(), pose.qy(), pose.qz(), pose.qw()); val t = frame.timestamp
            var rate = 999.0
            lastQ?.let { p ->
                val dot = abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3]).coerceAtMost(1f)
                val dt = (t - lastT) / 1e9
                if (dt > 0) rate = Math.toDegrees(2 * acos(dot.toDouble())) / dt
            }
            lastQ = q; lastT = t
            val rot = rotation ?: sensorOrientation(ctx, c.session?.cameraConfig?.cameraId).also { rotation = it }
            cap.offerGrab(heading, rate) { k ->
                val img = try { frame.acquireCameraImage() } catch (e: Exception) { return@offerGrab null }
                try {
                    val w = img.width; val h = img.height
                    val pl = img.planes
                    fun bytes(i: Int) = pl[i].buffer.let { b -> b.rewind(); ByteArray(b.remaining()).also { b.get(it) } }
                    val y = bytes(0); val u = bytes(1); val v = bytes(2)
                    val yStride = pl[0].rowStride; val uvStride = pl[1].rowStride; val uvPix = pl[1].pixelStride
                    val fl = cam.imageIntrinsics.focalLength
                    val focal = (fl[0] + fl[1]) / 2.0
                    val tr = pose.translation
                    positions[k] = doubleArrayOf(tr[0].toDouble(), tr[1].toDouble(), tr[2].toDouble())
                    return@offerGrab {
                        val up = YuvConvert.upright(y, yStride, u, v, uvStride, uvPix, w, h, rot)
                        VggtInput.pack(up.rgb, up.w, up.h, focal, cap.images, k) to "arcore"
                    }
                } finally { img.close() }
            }
        }
        onDispose { c.frameTap = null }
    }

    LaunchedEffect(cap.packed) {
        if (modelOk && cap.packed == VggtRunner.FRAMES && run == null && !running) {
            running = true; capturing.set(false)
            runCatching { c.session?.pause() }
            runCatching { runVggtPipeline(ctx, cap.images, cap.focals, cap.lensSources, "10A ARCore live + VGGT") { status = it } }
                .onSuccess { r ->
                    val model = (0 until VggtRunner.FRAMES).map { VggtGeometry.camera(r.poseEnc, it * 9, VggtRunner.H, VggtRunner.W).centre() }
                    val metric = positions.toList()
                    val check = if (metric.all { it != null }) ScaleCheck.fromPositions(model, metric.map { it!! }) else null
                    run = if (check != null) r.withExtraScale("ARCore (phone moved %.0f cm)".format(check.spreadM * 100), check.metresPerUnit)
                          else r.withNote("ARCore scale check not available: the phone moved less than 10 cm while turning.")
                    status = ""
                }
                .onFailure { status = "VGGT failed: " + (it.message ?: it.javaClass.simpleName) }
            running = false
        }
    }

    Box(Modifier.fillMaxSize()) {
        if (!ok) { Column(Modifier.padding(16.dp)) { Text("AR session failed: ${c.error}"); TextButton(onDone) { Text("Back") } }; return@Box }
        ArView(c, Modifier.fillMaxSize())
        // live wire mesh: every plane ARCore tracks (green = wall, white = floor/ceiling)
        Canvas(Modifier.fillMaxSize()) {
            for (p in s.planes) {
                val pts = p.outline.mapNotNull { project(s, it, size.width, size.height) }
                if (pts.size < 3) continue
                val path = Path().apply { pts.forEachIndexed { i, o -> if (i == 0) moveTo(o.x, o.y) else lineTo(o.x, o.y) }; close() }
                drawPath(path, if (p.vertical) Color(0x3332CD32) else Color(0x22FFFFFF))
                drawPath(path, if (p.vertical) Color(0xFF32CD32) else Color(0xCCFFFFFF), style = Stroke(3f))
                for (o in pts) drawCircle(if (p.vertical) Color(0xFF32CD32) else Color.White, 4f, o)
            }
        }
        Column(Modifier.align(Alignment.TopStart).safeDrawingPadding().padding(8.dp)) {
            Text(when {
                !s.tracking -> "Move the phone slowly to start ARCore tracking… ${s.trackingReason}"
                else -> "ARCore: ${s.planes.count { it.vertical }} wall(s), ${s.planes.count { !it.vertical }} floor/ceiling surface(s)"
            }, color = Color.White)
            TextButton(onDone) { Text("Close") }
        }
        Column(Modifier.align(Alignment.BottomCenter).safeDrawingPadding().padding(bottom = 24.dp)) {
            if (!modelOk) Text("Import the VGGT model first (method 9 → Import model files). The live mesh still works.",
                color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(8.dp))
            else if (run == null) CaptureRing(cap, status, onRestart =
                if (cap.error != null || status.startsWith("VGGT failed")) ({
                    status = ""; cap.reset(); positions.fill(null); capturing.set(true); runCatching { c.session?.resume() }
                }) else null)
        }
        run?.let { r ->
            Surface(Modifier.fillMaxSize()) {
                Column(Modifier.fillMaxSize().safeDrawingPadding().padding(8.dp)) {
                    Text("10A · VGGT result after the ARCore live scan", style = MaterialTheme.typography.titleMedium)
                    RunResult(r, Modifier.weight(1f).fillMaxWidth(),
                        onSave = { corners, note ->
                            store.addResult(LabResult(UUID.randomUUID().toString(), Method.LIVE_A, System.currentTimeMillis(),
                                System.currentTimeMillis() - started, 0, corners.map { P(it.x, it.y) }, note = note))
                            onDone()
                        },
                        onShare = { dir -> runCatching { shareRun(ctx, dir) } },
                        onNewScan = {
                            run = null; cap.reset(); positions.fill(null); capturing.set(true)
                            runCatching { c.session?.resume() }
                        })
                }
            }
        }
    }
}
