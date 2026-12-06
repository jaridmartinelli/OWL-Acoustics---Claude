package com.owlacoustics.capturelab.vggt

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.owlacoustics.capturelab.LabResult
import com.owlacoustics.capturelab.LabStore
import com.owlacoustics.capturelab.Method
import com.owlacoustics.capturelab.P
import com.owlacoustics.capturelab.trace.SensorTraceFeed
import com.owlacoustics.capturelab.trace.TraceContent
import com.owlacoustics.capturelab.trace.TraceController
import com.owlacoustics.capturelab.trace.TraceDraftStore
import com.owlacoustics.capturelab.trace.resultOf
import com.owlacoustics.domain.geometry.Vec3
import com.owlacoustics.domain.trace.CameraPose
import com.owlacoustics.vggtrun.ModelFiles
import java.io.File
import java.util.UUID
import kotlin.math.atan2

/**
 * Option B (lab method 10B): method 8's live floor/wall/ceiling mesh while the person turns; meanwhile 8 photos are
 * taken automatically (no taps), and after the turn VGGT runs on them and gives the measured room.
 * The live mesh is method 8's (fast, rougher); the final numbers are VGGT's.
 */
@Composable
fun LiveMeshVggtScreen(store: LabStore, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val c = remember { TraceController(TraceDraftStore(ctx.applicationContext)) }
    val feed = remember { SensorTraceFeed(c.settings.widestLens) }
    val cap = remember { LiveCapture() }
    DisposableEffect(Unit) { onDispose { cap.close() } }
    val modelOk = remember { File(VggtRunner.modelDir(ctx), ModelFiles.GRAPH).isFile && File(VggtRunner.modelDir(ctx), ModelFiles.DATA).isFile }
    var run by remember { mutableStateOf<Run?>(null) }
    var running by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    val started = remember { System.currentTimeMillis() }

    LaunchedEffect(cap.packed) {
        if (modelOk && cap.packed == VggtRunner.FRAMES && run == null && !running) {
            running = true
            runCatching { runVggtPipeline(ctx, cap.images, cap.focals, cap.lensSources, "10B live mesh + VGGT") { status = it } }
                .onSuccess { run = it; status = "" }
                .onFailure { status = "VGGT failed: " + (it.message ?: it.javaClass.simpleName) }
            running = false
        }
    }

    Box(Modifier.fillMaxSize()) {
        TraceContent(c, feed, onClose = onDone,
            onSave = { resultOf(c, started)?.let { store.addResult(it.copy(note = "10B live mesh (method 8 outline) · " + it.note)); onDone() } },
            tap = { f ->
                if (modelOk && run == null && !running && f.poseOk) {
                    val h = CameraPose(f.rot, Vec3(0.0, 0.0, 0.0)).heading()
                    val heading = Math.toDegrees(atan2(h.y, h.x))
                    f.retain()
                    val kept = cap.offer(heading, f.turnRate) { k ->
                        try {
                            LiveCapture.packBitmap(f.bitmap, f.rotationDeg, f.k.f, cap.images, k) to (if (f.lensGuessed) "assumed" else "focal+sensor")
                        } finally { f.release() }
                    }
                    if (!kept) f.release()
                }
            })
        Column(Modifier.align(Alignment.BottomCenter).safeDrawingPadding().padding(bottom = 132.dp)) {
            if (!modelOk) Text("Import the VGGT model first (method 9 → Import model files). The live mesh still works.",
                color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(8.dp))
            else if (run == null) CaptureRing(cap, status, onRestart =
                if (cap.error != null || status.startsWith("VGGT failed")) ({ status = ""; cap.reset() }) else null)
        }
        run?.let { r ->
            Surface(Modifier.fillMaxSize()) {
                Column(Modifier.fillMaxSize().safeDrawingPadding().padding(8.dp)) {
                    Text("10B · VGGT result after the live scan", style = MaterialTheme.typography.titleMedium)
                    RunResult(r, Modifier.weight(1f),
                        onSave = { corners, note ->
                            store.addResult(LabResult(UUID.randomUUID().toString(), Method.LIVE_B, System.currentTimeMillis(),
                                System.currentTimeMillis() - started, 0, corners.map { P(it.x, it.y) }, note = note))
                            onDone()
                        },
                        onShare = { dir -> runCatching { shareRun(ctx, dir) } },
                        onNewScan = { run = null; cap.reset() })
                }
            }
        }
    }
}
