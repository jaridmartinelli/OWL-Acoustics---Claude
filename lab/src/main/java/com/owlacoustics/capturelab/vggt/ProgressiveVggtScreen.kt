package com.owlacoustics.capturelab.vggt

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Paint
import android.os.Debug
import android.os.Handler
import android.os.Looper
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.owlacoustics.capturelab.LabResult
import com.owlacoustics.capturelab.LabStore
import com.owlacoustics.capturelab.Method
import com.owlacoustics.capturelab.OrtEnv
import com.owlacoustics.capturelab.P
import com.owlacoustics.capturelab.trace.SensorTraceFeed
import com.owlacoustics.capturelab.trace.TraceColors
import com.owlacoustics.capturelab.trace.TraceFrame
import com.owlacoustics.capturelab.trace.frameImage
import com.owlacoustics.domain.geometry.Vec3
import com.owlacoustics.domain.trace.CameraPose
import com.owlacoustics.domain.trace.Mat3
import com.owlacoustics.domain.vggtscan.PairChain
import com.owlacoustics.domain.vggtscan.PairRun
import com.owlacoustics.domain.vggtscan.RoomFinder
import com.owlacoustics.vggtrun.ModelFiles
import com.owlacoustics.vggtrun.VggtInput
import com.owlacoustics.vggtrun.VggtSession
import kotlinx.coroutines.launch
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.atan2

/** Wire mesh in world coordinates (z up, VGGT units, origin at the first photo's camera): segment end points and
 *  one colour class per segment (0 floor, 1 wall, 2 ceiling, by height). */
internal class Wire(val pts: FloatArray, val cls: ByteArray) { companion object { val EMPTY = Wire(FloatArray(0), ByteArray(0)) } }

/**
 * The work behind method 10C, on one background thread: load the 2-photo model while the person gets ready, then for
 * each new photo run VGGT on (previous photo, this photo), join the pair into [PairChain] and publish the wire mesh;
 * after photo 8 run the closing pair (8, 1), measure the room and save the run folder.
 */
internal class Progressive(private val ctx: Context) {
    val shape = VggtInput.PAIR
    private val n = VggtInput.FRAMES
    val small = FloatArray(n * shape.frameSize)
    val smallFocal = DoubleArray(n)
    val lensKnown = BooleanArray(n)
    @Volatile var rot0: Mat3? = null
    var status by mutableStateOf("")
    var steps by mutableIntStateOf(0)
    var lastStepS by mutableDoubleStateOf(0.0)
    var wire by mutableStateOf(Wire.EMPTY)
    var result by mutableStateOf<Run?>(null)
    var failed by mutableStateOf<String?>(null)
    private val exec = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private var session: VggtSession? = null
    private var chain = PairChain(shape.h, shape.w)
    private val windows = ArrayList<PairChain.Window>()
    private var submitted = 0
    @Volatile private var generation = 0
    private var loadS = 0.0; private var runS = 0.0; private var peakMb = 0L; private var tempBefore: Double? = null

    private fun post(gen: Int, f: () -> Unit) = main.post { if (gen == generation) f() }

    fun start() {
        val gen = generation
        exec.execute { openIfNeeded(gen) }
    }

    private fun openIfNeeded(gen: Int) {
        if (session != null) return
        try {
            post(gen) { status = "Loading the 2-photo model (photos are still taken)…" }
            val graph = PairModel.ensure(ctx) ?: error("this app build has no 2-photo model")
            tempBefore = batteryC(ctx)
            val t0 = System.nanoTime()
            session = withPeak { VggtSession.open(OrtEnv.env, graph.absolutePath, Runtime.getRuntime().availableProcessors()) }
            loadS = (System.nanoTime() - t0) / 1e9
            post(gen) { status = "2-photo model ready (loaded in %.0f s)".format(loadS) }
        } catch (e: Throwable) {
            post(gen) { failed = "2-photo model could not load: " + (e.message ?: e.javaClass.simpleName) }
        }
    }

    /** Photos 0 until [packed] are ready (called on the main thread whenever the count grows). */
    fun photosReady(packed: Int) {
        val gen = generation
        while (submitted < packed) {
            val k = submitted++
            exec.execute { if (gen == generation) runCatching { step(k, gen) }.onFailure { e ->
                post(gen) { failed = "VGGT step failed: " + (e.message ?: e.javaClass.simpleName) } } }
        }
    }

    private fun window(a: Int, b: Int): PairChain.Window {
        val s = session ?: error("2-photo model not loaded")
        val fs = shape.frameSize
        val input = FloatArray(2 * fs)
        System.arraycopy(small, a * fs, input, 0, fs); System.arraycopy(small, b * fs, input, fs, fs)
        val out = withPeak { s.run(input, shape) }
        runS += out.seconds
        val gen = generation
        post(gen) { lastStepS = out.seconds }
        return PairChain.Window(a, b, out.poseEnc, out.depth, out.conf,
            if (lensKnown[a] && lensKnown[b]) doubleArrayOf(smallFocal[a], smallFocal[b]) else null)
    }

    private fun step(k: Int, gen: Int) {
        openIfNeeded(gen)
        if (session == null || k == 0) return
        post(gen) { status = "VGGT: joining photos $k and ${k + 1}…" }
        val w = window(k - 1, k)
        chain.add(w); windows += w
        publish(gen)
        if (k == n - 1) finish(gen)
    }

    private fun finish(gen: Int) {
        post(gen) { status = "VGGT: closing the circle (photos $n and 1)…" }
        val c = window(n - 1, 0)
        chain.close(c); windows += c
        publish(gen)
        session?.close(); session = null                       // frees memory for an optional full run
        val tA = batteryC(ctx)
        val g0 = System.nanoTime()
        val room = RoomFinder.find(chain.roomInput())
        val geomS = (System.nanoTime() - g0) / 1e9
        val cl = chain.closure
        val closing = if (cl == null) "no closing pair" else if (cl.applied)
            "circle closed: %.1f° turn and %.1f %% size left over, spread over the 8 steps".format(cl.turnDeg, 100 * (cl.unitRatio - 1))
            else "circle not closed (${cl.why}); open chain used"
        val lens = if (lensKnown.all { it }) "phone focal+sensor (f = %.0f px at 252 × 336)".format(smallFocal.average())
                   else "VGGT's own guess (phone lens unknown)"
        val note = "2-photo VGGT at 252 × 336, 8 steps; $closing" + chain.warnings.joinToString("") { "; $it" }
        val saved = runCatching { save(room, geomS, tA, lens, note) }.getOrNull()
        val r = Run(room, loadS, runS, geomS, peakMb, tempBefore, tA, saved, lens, note = note)
        post(gen) { result = r; status = "" }
    }

    /** Wire mesh of the chain so far, turned into world coordinates with photo 1's rotation sensor reading. */
    private fun publish(gen: Int) {
        val seg = chain.wire(step = 12)
        val r = rot0
        val pts = FloatArray(seg.size)
        for (i in seg.indices step 3) {
            val p = Vec3(seg[i].toDouble(), seg[i + 1].toDouble(), seg[i + 2].toDouble())
            val q = r?.times(p) ?: p
            pts[i] = q.x.toFloat(); pts[i + 1] = q.y.toFloat(); pts[i + 2] = q.z.toFloat()
        }
        val zs = FloatArray(pts.size / 3) { pts[3 * it + 2] }.sortedArray()
        val cls = ByteArray(pts.size / 6)
        if (zs.isNotEmpty()) {
            val lo = zs[(zs.size * 0.05).toInt()]; val hi = zs[(zs.size * 0.95).toInt().coerceAtMost(zs.size - 1)]
            for (s in cls.indices) {
                val z = (pts[6 * s + 2] + pts[6 * s + 5]) / 2
                val t = if (hi > lo) (z - lo) / (hi - lo) else 0.5f
                cls[s] = if (r == null) 1 else if (t < 0.15f) 0 else if (t > 0.85f) 2 else 1
            }
        }
        val done = chain.photos - 1 + (if (chain.closure != null) 1 else 0)
        post(gen) { wire = Wire(pts, cls); steps = done }
    }

    private fun <T> withPeak(f: () -> T): T {
        val peak = AtomicLong(Debug.getNativeHeapAllocatedSize())
        val running = AtomicBoolean(true)
        val sampler = Thread { while (running.get()) { peak.accumulateAndGet(Debug.getNativeHeapAllocatedSize(), ::maxOf); Thread.sleep(200) } }
            .apply { isDaemon = true; start() }
        try { return f() } finally { running.set(false); sampler.join(500); peakMb = maxOf(peakMb, peak.get() / (1024 * 1024)) }
    }

    private fun save(room: RoomFinder.Result, geomS: Double, tA: Double?, lens: String, note: String): File {
        val dir = File(File(ctx.getExternalFilesDir(null), "runs"), "vggt-pairs-${System.currentTimeMillis()}").apply { mkdirs() }
        File(dir, "pairs.bin").outputStream().use { PairRun(shape.h, shape.w, windows.toList(), chain.closure != null).write(it) }
        val plane = shape.h * shape.w
        for (k in 0 until n) {
            val px = IntArray(plane) { i ->
                fun c(ch: Int) = (small[k * 3 * plane + ch * plane + i] * 255f + 0.5f).toInt().coerceIn(0, 255)
                (0xFF shl 24) or (c(0) shl 16) or (c(1) shl 8) or c(2)
            }
            val bmp = Bitmap.createBitmap(px, shape.w, shape.h, Bitmap.Config.ARGB_8888)
            File(dir, "photo-${k + 1}.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
            bmp.recycle()
        }
        val app = runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull() ?: "?"
        val cl = chain.closure
        File(dir, "info.json").writeText("""{"app":"$app","method":"10C progressive 2-photo VGGT","height":${shape.h},"width":${shape.w},""" +
            """"load_s":$loadS,"model_s":$runS,"geometry_s":$geomS,"peak_native_mb":$peakMb,""" +
            """"battery_c_before":${tempBefore ?: "null"},"battery_c_after":${tA ?: "null"},""" +
            """"closure":${cl?.let { """{"turn_deg":${it.turnDeg},"unit_ratio":${it.unitRatio},"shift":${it.shift},"applied":${it.applied}}""" } ?: "null"},""" +
            """"floor_found":${room.floorFound},"ceiling_found":${room.ceilingFound},"ceiling_minus_floor":${room.ceilingMinusFloor},""" +
            """"length_x":${room.lengthX},"length_y":${room.lengthY},"error":${room.error?.let { "\"" + it.replace("\"", "'") + "\"" } ?: "null"},""" +
            """"lens":"$lens","note":"${note.replace("\"", "'")}","focal_px":[${smallFocal.joinToString(",") { "%.2f".format(it) }}],""" +
            """"device":"${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}","android":${android.os.Build.VERSION.SDK_INT}}""")
        return dir
    }

    /** Back to the start (keeps the model loaded if it still is). */
    fun reset() {
        generation++
        val gen = generation
        exec.execute { if (gen == generation) { chain = PairChain(shape.h, shape.w); windows.clear(); runS = 0.0; peakMb = 0L } }
        submitted = 0; rot0 = null; lensKnown.fill(false)
        steps = 0; wire = Wire.EMPTY; result = null; failed = null; status = ""
        start()
    }

    fun close() { generation++; exec.execute { session?.close(); session = null }; exec.shutdown() }
}

/** Live wire drawn over the camera picture with the phone's current rotation (no ARCore). */
private fun DrawScope.drawWire(w: Wire, f: TraceFrame, left: Float, top: Float, s: Float, paints: Array<Paint>) {
    if (w.pts.isEmpty()) return
    val k = f.k
    val c0 = f.rot.col(0); val c1 = f.rot.col(1); val c2 = f.rot.col(2)
    val out = Array(3) { FloatArray(w.cls.size * 4) }; val cnt = IntArray(3)
    val near = 1e-3
    for (sgi in w.cls.indices) {
        val o = sgi * 6
        var ax = c0.x * w.pts[o] + c0.y * w.pts[o + 1] + c0.z * w.pts[o + 2]
        var ay = c1.x * w.pts[o] + c1.y * w.pts[o + 1] + c1.z * w.pts[o + 2]
        var az = c2.x * w.pts[o] + c2.y * w.pts[o + 1] + c2.z * w.pts[o + 2]
        var bx = c0.x * w.pts[o + 3] + c0.y * w.pts[o + 4] + c0.z * w.pts[o + 5]
        var by = c1.x * w.pts[o + 3] + c1.y * w.pts[o + 4] + c1.z * w.pts[o + 5]
        var bz = c2.x * w.pts[o + 3] + c2.y * w.pts[o + 4] + c2.z * w.pts[o + 5]
        if (az < near && bz < near) continue
        if (az < near) { val t = (near - az) / (bz - az); ax += (bx - ax) * t; ay += (by - ay) * t; az = near }
        else if (bz < near) { val t = (near - bz) / (az - bz); bx += (ax - bx) * t; by += (ay - by) * t; bz = near }
        val c = w.cls[sgi].toInt(); val arr = out[c]; val i = cnt[c]
        arr[i] = left + ((k.cx + k.f * ax / az) * s).toFloat(); arr[i + 1] = top + ((k.cy + k.f * ay / az) * s).toFloat()
        arr[i + 2] = left + ((k.cx + k.f * bx / bz) * s).toFloat(); arr[i + 3] = top + ((k.cy + k.f * by / bz) * s).toFloat()
        cnt[c] = i + 4
    }
    for (c in 0..2) if (cnt[c] > 0) drawContext.canvas.nativeCanvas.drawLines(out[c], 0, cnt[c], paints[c])
}

/**
 * Option C (lab method 10C): VGGT itself builds the wire mesh while the person turns. Photos are taken automatically
 * (as in 10B, widest lens); each new photo is paired with the previous one, the 2-photo VGGT (vggt_w8_pair.onnx,
 * 252 × 336, the same 8-bit weights) runs on the pair, and the pairs are joined into one room ([PairChain]) and drawn
 * over the live camera. After photo 8 the closing pair (8, 1) spreads the drift and the room finder measures the
 * room. The full 8-photo VGGT can then run on the same photos for comparison.
 */
@Composable
fun ProgressiveVggtScreen(store: LabStore, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val view = LocalView.current
    val scope = rememberCoroutineScope()
    val feed = remember { SensorTraceFeed(true) }
    val cap = remember { LiveCapture() }
    val prog = remember { Progressive(ctx.applicationContext) }
    val modelOk = remember { File(VggtRunner.modelDir(ctx), ModelFiles.DATA).isFile && PairModel.inApp(ctx) }
    var live by remember { mutableStateOf<TraceFrame?>(null) }
    var problem by remember { mutableStateOf<String?>(null) }
    var full by remember { mutableStateOf<Run?>(null) }
    var fullStatus by remember { mutableStateOf("") }
    var showFull by remember { mutableStateOf(false) }
    val started = remember { System.currentTimeMillis() }
    val paints = remember { Array(3) { c -> Paint().apply {
        color = (when (c) { 0 -> TraceColors.floor; 1 -> TraceColors.wall; else -> TraceColors.ceiling }).toArgb()
        strokeWidth = 3f; isAntiAlias = true } } }
    val cameraOn = prog.result == null

    DisposableEffect(Unit) {
        if (modelOk) prog.start()
        onDispose { prog.close(); cap.close(); live?.release(); live = null }
    }
    DisposableEffect(cameraOn) {
        if (cameraOn) {
            feed.onProblem = { problem = it }
            feed.onFrame = { f ->
                live?.release(); live = f
                if (modelOk && f.poseOk && prog.failed == null && cap.error == null) {
                    val h = CameraPose(f.rot, Vec3(0.0, 0.0, 0.0)).heading()
                    f.retain()
                    val kept = cap.offer(Math.toDegrees(atan2(h.y, h.x)), f.turnRate) { k ->
                        try {
                            val fs = LiveCapture.packBitmapTo(f.bitmap, f.rotationDeg, f.k.f, k,
                                listOf(LiveCapture.Target(cap.images, VggtInput.FULL), LiveCapture.Target(prog.small, VggtInput.PAIR)))
                            prog.smallFocal[k] = fs[1]; prog.lensKnown[k] = !f.lensGuessed
                            fs[0] to (if (f.lensGuessed) "assumed" else "focal+sensor")
                        } finally { f.release() }
                    }
                    if (kept) { if (cap.auto.taken.size == 1) prog.rot0 = f.rot } else f.release()
                }
            }
            feed.start(ctx, owner)
            view.keepScreenOn = true
        }
        onDispose { feed.stop(); feed.onFrame = null; feed.onProblem = null; view.keepScreenOn = false }
    }
    LaunchedEffect(cap.packed) { if (modelOk) prog.photosReady(cap.packed) }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        Canvas(Modifier.fillMaxSize()) {
            val f = live ?: return@Canvas
            val s = minOf(size.width / f.k.w, size.height / f.k.h)
            val left = (size.width - f.k.w * s) / 2; val top = (size.height - f.k.h * s) / 2
            frameImage(f, left, top, s)
            drawWire(prog.wire, f, left, top, s, paints)
        }
        Column(Modifier.align(Alignment.TopStart).safeDrawingPadding().padding(8.dp).background(Color(0xAA000000)).padding(8.dp)) {
            Text("10C · VGGT builds the mesh, 2 photos at a time", color = Color.White, fontSize = 14.sp)
            val line = prog.failed ?: problem ?: prog.status
            if (line.isNotEmpty()) Text(line, color = if (prog.failed != null || problem != null) Color(0xFFFF8A80) else Color(0xFFDDE3E6), fontSize = 12.sp)
            if (prog.steps > 0) Text("Mesh: step ${prog.steps} of 8 (last step %.0f s)".format(prog.lastStepS), color = Color(0xFFA9B4BA), fontSize = 12.sp)
            TextButton(onDone) { Text("Close") }
        }
        Column(Modifier.align(Alignment.BottomCenter).safeDrawingPadding().padding(bottom = 24.dp)) {
            if (!modelOk) Text(
                if (!PairModel.inApp(ctx)) "This app build has no 2-photo model." else "Import the VGGT model first (method 9 → Import model files).",
                color = MaterialTheme.colorScheme.error, modifier = Modifier.background(Color(0xCC000000)).padding(8.dp))
            else if (prog.result == null) CaptureRing(cap, "", onRestart =
                if (cap.error != null || prog.failed != null) ({ cap.reset(); prog.reset() }) else null)
        }
        prog.result?.let { r ->
            Surface(Modifier.fillMaxSize()) {
                Column(Modifier.fillMaxSize().safeDrawingPadding().padding(8.dp)) {
                    val shown = if (showFull) full ?: r else r
                    Text(if (shown === r) "10C · result from the 2-photo steps" else "10C · full 8-photo VGGT on the same photos",
                        style = MaterialTheme.typography.titleMedium)
                    when {
                        fullStatus.isNotEmpty() -> Text(fullStatus, style = MaterialTheme.typography.bodySmall)
                        full == null -> OutlinedButton({
                            fullStatus = "Starting…"
                            scope.launch {
                                runCatching { runVggtPipeline(ctx, cap.images, cap.focals, cap.lensSources, "10C then full 8-photo VGGT") { fullStatus = it } }
                                    .onSuccess { full = it; showFull = true; fullStatus = "" }
                                    .onFailure { fullStatus = "Full VGGT failed: " + (it.message ?: it.javaClass.simpleName) }
                            }
                        }) { Text("Also run the full 8-photo VGGT on these photos (minutes)") }
                        else -> TextButton({ showFull = !showFull }) { Text(if (showFull) "Show the 2-photo result" else "Show the full 8-photo result") }
                    }
                    RunResult(shown, Modifier.weight(1f).fillMaxWidth(),
                        onSave = { corners, note ->
                            store.addResult(LabResult(UUID.randomUUID().toString(), Method.LIVE_C, System.currentTimeMillis(),
                                System.currentTimeMillis() - started, 0, corners.map { P(it.x, it.y) },
                                note = (if (shown === r) "2-photo steps; " else "full 8-photo VGGT; ") + note))
                            onDone()
                        },
                        onShare = { dir -> runCatching { shareRun(ctx, dir) } },
                        onNewScan = { full = null; showFull = false; fullStatus = ""; cap.reset(); prog.reset() })
                }
            }
        }
    }
}
