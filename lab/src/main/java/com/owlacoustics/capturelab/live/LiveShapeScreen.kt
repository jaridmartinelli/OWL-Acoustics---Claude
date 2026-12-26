package com.owlacoustics.capturelab.live

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.platform.LocalContext
import com.google.ar.core.Anchor
import com.google.ar.core.Frame
import com.google.ar.core.Pose
import com.google.ar.core.Plane
import com.google.ar.core.TrackingState
import com.owlacoustics.capturelab.DepthEstimator
import com.owlacoustics.capturelab.LabResult
import com.owlacoustics.capturelab.LabStore
import com.owlacoustics.capturelab.Method
import com.owlacoustics.capturelab.P
import com.owlacoustics.capturelab.UprightFrame
import com.owlacoustics.capturelab.ar.ArController
import com.owlacoustics.capturelab.ar.ArGate
import com.owlacoustics.capturelab.ar.ArView
import com.owlacoustics.domain.livescan.LiveShape
import com.owlacoustics.vggtrun.YuvConvert
import kotlinx.coroutines.flow.MutableStateFlow
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

private fun sensorOrientation(ctx: Context, cameraId: String?): Int = runCatching {
    val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as CameraManager
    cm.getCameraCharacteristics(cameraId ?: return 90).get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90
}.getOrDefault(90)

/**
 * Method 11 · Live shape (U-31): the floor, walls and ceiling appear over the live camera picture as you look
 * around, with no taps and no photos (U-17, U-18). ARCore tracks the phone and measures depth where surfaces have
 * texture; the on-phone depth model (Depth Anything V2 Small) gives depth everywhere, fitted each frame to ARCore's
 * depth and the floor; [LiveShape] turns the frames into the room's shape. Nothing leaves the phone (U-14).
 */
@Composable
fun LiveShapeScreen(store: LabStore, onDone: () -> Unit) = ArGate(onDone) {
    val ctx = LocalContext.current
    val engine = remember { LiveEngine(ctx) }
    val c = remember { ArController(ctx, depthWanted = true) }
    val ok = remember { c.create() }
    val snap by c.snap.collectAsState()
    val ui by engine.state.collectAsState()
    DisposableEffect(c, ok) {
        engine.depthSupported = c.session?.config?.depthMode == com.google.ar.core.Config.DepthMode.AUTOMATIC
        c.frameTap = { f -> engine.offer(f, c) }
        onDispose { c.frameTap = null; engine.close() }
    }
    val share = { engine.shareLog() }
    val started = remember { System.currentTimeMillis() }
    LiveShapeUi(
        state = ui.copy(tracking = snap.tracking, trackingReason = snap.trackingReason, sessionError = if (ok) null else c.error ?: "AR session failed"),
        camera = if (snap.tracking) CameraMats(snap.view, snap.proj) else null,
        actions = LiveActions(
            onClose = onDone,
            onRestart = { engine.restart() },
            onPause = { engine.setPaused(it) },
            onDepthMode = { engine.setMode(it) },
            onSquare = { engine.setSquare(it) },
            onShareLog = { share() },
            onSave = { corners ->
                store.addResult(LabResult(UUID.randomUUID().toString(), Method.LIVE_SHAPE, System.currentTimeMillis(),
                    System.currentTimeMillis() - started, 0, corners.map { P(it.x, it.y) },
                    note = "Shape only (U-31). Sizes are ARCore's, not checked against a tape. Depth: ${ui.mode.label}"))
            },
        ),
        cameraContent = { if (ok) ArView(c, Modifier.fillMaxSize()) },
    )
}

/** Takes frames from ARCore, runs the depth model and the shape finder on one worker thread, publishes the state. */
class LiveEngine(private val ctx: Context) : AutoCloseable {
    val state = MutableStateFlow(LiveUiState())
    private val worker = Executors.newSingleThreadExecutor { r -> Thread(r, "live-shape").apply { priority = Thread.NORM_PRIORITY - 1 } }
    private val busy = AtomicBoolean(false)
    private val paused = AtomicBoolean(false)
    @Volatile private var mode = ShapeDepth.ARCORE_AND_AI
    @Volatile private var square = true
    @Volatile private var resetWanted = false
    @Volatile var depthSupported = false
    private var shape = LiveShape()
    private var depth: DepthEstimator? = null
    private var depthTried = false
    @Volatile private var rotation: Int? = null
    private var lastDone = 0L
    @Volatile private var closed = false
    // ARCore anchors, one every ANCHOR_STEP of walking, made and read on the drawing thread only. What method 11
    // finds is kept relative to them, so when ARCore corrects its map while you walk the walls move with it
    // (phone test Dec 26: the grid drifted off the walls while walking).
    private val anchors = ArrayList<Anchor>()
    @Volatile private var dropAnchors = false
    private val log = RunLog(ctx)

    fun setPaused(p: Boolean) { paused.set(p); state.value = state.value.copy(paused = p) }
    fun setMode(m: ShapeDepth) { mode = m; resetWanted = true; dropAnchors = true; state.value = state.value.copy(mode = m) }
    fun setSquare(s: Boolean) { square = s; resetWanted = true; dropAnchors = true; state.value = state.value.copy(squareWalls = s) }
    fun restart() { resetWanted = true; dropAnchors = true; paused.set(false); state.value = state.value.copy(paused = false) }
    fun shareLog() = log.share()

    /** Called on the drawing thread for every ARCore frame; copies what it needs only when the worker is free. */
    fun offer(frame: Frame, c: ArController) {
        if (closed) return
        if (dropAnchors && !busy.get()) { dropAnchors = false; anchors.forEach { it.detach() }; anchors.clear() }
        if (paused.get() || frame.camera.trackingState != TrackingState.TRACKING) return
        if (!busy.compareAndSet(false, true)) return
        if (rotation == null) rotation = sensorOrientation(ctx, c.session?.cameraConfig?.cameraId)
        val grab = try { grab(frame, c) } catch (e: Exception) { null }
        if (grab == null) { busy.set(false); return }
        worker.execute {
            try { process(grab) } catch (e: Throwable) {
                state.value = state.value.copy(error = "Frame failed: " + (e.message ?: e.javaClass.simpleName))
            } finally { busy.set(false) }
        }
    }

    private fun grab(frame: Frame, c: ArController): Grab? {
        val cam = frame.camera
        val img = try { frame.acquireCameraImage() } catch (e: Exception) { return null }
        val yuv: Array<ByteArray>; val yStride: Int; val uvStride: Int; val uvPix: Int; val w: Int; val h: Int
        try {
            w = img.width; h = img.height
            val pl = img.planes
            fun bytes(i: Int) = pl[i].buffer.let { b -> b.rewind(); ByteArray(b.remaining()).also { b.get(it) } }
            yuv = arrayOf(bytes(0), bytes(1), bytes(2))
            yStride = pl[0].rowStride; uvStride = pl[1].rowStride; uvPix = pl[1].pixelStride
        } finally { img.close() }
        val intr = cam.imageIntrinsics
        val fl = intr.focalLength; val pp = intr.principalPoint; val dim = intr.imageDimensions
        // the lens values are for imageDimensions; scale them if the CPU picture differs
        val sx = w.toDouble() / dim[0]; val sy = h.toDouble() / dim[1]
        val pose = FloatArray(16).also { cam.pose.toMatrix(it, 0) }
        var dmm: ShortArray? = null; var dconf: ByteArray? = null; var dw = 0; var dh = 0
        if (mode != ShapeDepth.AI_ONLY && depthSupported) {
            runCatching {
                frame.acquireRawDepthImage16Bits().use { di ->
                    dw = di.width; dh = di.height
                    val p = di.planes[0]; val bb = p.buffer.order(java.nio.ByteOrder.LITTLE_ENDIAN); val rs = p.rowStride
                    dmm = ShortArray(dw * dh) { i -> bb.getShort((i / dw) * rs + (i % dw) * 2) }
                }
                frame.acquireRawDepthConfidenceImage().use { ci ->
                    val p = ci.planes[0]; val bb = p.buffer; val rs = p.rowStride
                    if (ci.width == dw && ci.height == dh) dconf = ByteArray(dw * dh) { i -> bb.get((i / dw) * rs + (i % dw)) }
                }
            }
        }
        val (keyId, keyPoses) = anchorFor(c, pose) ?: (0 to emptyMap())
        val pts = if (mode != ShapeDepth.AI_ONLY) runCatching {
            frame.acquirePointCloud().use { pc -> val b = pc.points; b.rewind(); FloatArray(b.remaining()).also { b.get(it) } }
        }.getOrNull() else null
        return Grab(yuv, yStride, uvStride, uvPix, w, h, doubleArrayOf(fl[0] * sx, fl[1] * sy, pp[0] * sx, pp[1] * sy), pose,
            dmm, dconf, dw, dh, pts, floorY(c, pose[13].toDouble()), frame.timestamp, keyId, keyPoses)
    }

    /**
     * The anchor for a frame taken at [pose]: the nearest one within ANCHOR_STEP, or a new upright one at the phone
     * (at most MAX_ANCHORS; past that, the nearest). Returns its index and the current poses of all anchors ARCore
     * still tracks. Null when ARCore can't make an anchor (the frame then goes in world coordinates).
     */
    private fun anchorFor(c: ArController, pose: FloatArray): Pair<Int, Map<Int, FloatArray>>? {
        val s = c.session ?: return null
        fun dist(a: Anchor): Float { val p = a.pose; val dx = p.tx() - pose[12]; val dz = p.tz() - pose[14]; return dx * dx + dz * dz }
        var best = anchors.indices.filter { anchors[it].trackingState == TrackingState.TRACKING }.minByOrNull { dist(anchors[it]) }
        if ((best == null || dist(anchors[best]) > ANCHOR_STEP * ANCHOR_STEP) && anchors.size < MAX_ANCHORS) {
            val made = runCatching { s.createAnchor(Pose.makeTranslation(pose[12], pose[13], pose[14])) }.getOrNull()
            if (made != null) { anchors += made; best = anchors.size - 1 }
        }
        val b = best ?: return null
        val poses = HashMap<Int, FloatArray>()
        for ((i, a) in anchors.withIndex()) if (a.trackingState == TrackingState.TRACKING) poses[i + 1] = FloatArray(16).also { a.pose.toMatrix(it, 0) }
        return (b + 1) to poses
    }

    /** Height of ARCore's floor: the lowest large upward-facing plane well below the phone. */
    private fun floorY(c: ArController, camY: Double): Double? {
        val planes = c.session?.getAllTrackables(Plane::class.java) ?: return null
        val floors = planes.filter { it.trackingState == TrackingState.TRACKING && it.subsumedBy == null &&
            it.type == Plane.Type.HORIZONTAL_UPWARD_FACING && it.centerPose.ty() < camY - 0.6 }
        if (floors.isEmpty()) return null
        val lowest = floors.minOf { it.centerPose.ty().toDouble() }
        return floors.filter { it.centerPose.ty() < lowest + 0.15 }.maxByOrNull { it.extentX * it.extentZ }?.centerPose?.ty()?.toDouble()
    }

    private fun process(g: Grab) {
        if (closed) return
        if (shape.frames == 0 && !log.open) log.start(mode.name, square)
        if (resetWanted) { resetWanted = false; shape = LiveShape(LiveShape.Settings(squareWalls = square)); lastDone = 0L; log.start(mode.name, square) }
        val rot = rotation ?: 90
        val map = GridMap(g.imgW, g.imgH, rot, DepthEstimator.W, DepthEstimator.H)
        val t0 = System.currentTimeMillis()
        var disparity: FloatArray? = null
        var aiOk = state.value.aiAvailable
        if (mode != ShapeDepth.ARCORE_ONLY) {
            if (!depthTried) { depthTried = true; depth = runCatching { DepthEstimator(ctx) }.getOrNull(); aiOk = depth != null }
            depth?.let { d ->
                val up = YuvConvert.upright(g.yuv[0], g.yRowStride, g.yuv[1], g.yuv[2], g.uvRowStride, g.uvPixelStride, g.imgW, g.imgH, rot)
                disparity = d.run(UprightFrame(up.w, up.h, up.rgb, g.intr[0], g.timeNs / 1_000_000, "arcore"))
            }
        }
        val modelMs = System.currentTimeMillis() - t0
        val f = FrameBuild.frame(g, map, disparity, useAr = mode != ShapeDepth.AI_ONLY)
        shape.updateKeyPoses(g.keyPoses)
        val info = shape.add(f)
        val room = shape.room()
        log.frame(g, info, room, shape.anchorCount, modelMs)
        val now = System.currentTimeMillis()
        val fps = if (lastDone > 0) 1000.0 / (now - lastDone).coerceAtLeast(1) else 0.0
        lastDone = now
        if (closed) return
        state.value = state.value.copy(room = room, info = info, frames = shape.frames, modelMs = modelMs, fps = fps,
            aiAvailable = aiOk, depthSupported = depthSupported, error = null)
    }

    override fun close() {
        closed = true
        // anchors belong to the drawing thread; they go when the AR session closes
        worker.execute { log.close() }
        worker.execute { depth?.close(); depth = null }
        worker.shutdown()
    }
}

private const val ANCHOR_STEP = 0.6f
private const val MAX_ANCHORS = 48
