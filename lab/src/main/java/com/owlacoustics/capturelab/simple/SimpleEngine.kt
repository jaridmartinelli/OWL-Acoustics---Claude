package com.owlacoustics.capturelab.simple

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.google.ar.core.Anchor
import com.google.ar.core.Coordinates2d
import com.google.ar.core.Frame
import com.google.ar.core.Plane
import com.google.ar.core.Pose
import com.google.ar.core.TrackingState
import com.owlacoustics.capturelab.LabResult
import com.owlacoustics.capturelab.LabStore
import com.owlacoustics.capturelab.Method
import com.owlacoustics.capturelab.P
import com.owlacoustics.capturelab.ar.ArController
import com.owlacoustics.capturelab.ar.ArGate
import com.owlacoustics.capturelab.ar.ArView
import com.owlacoustics.capturelab.live.CameraMats
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3
import com.owlacoustics.domain.simplecapture.AnchorMaker
import com.owlacoustics.domain.simplecapture.BoxController
import com.owlacoustics.domain.simplecapture.EdgeSnap
import com.owlacoustics.domain.simplecapture.FrameInput
import com.owlacoustics.domain.simplecapture.HiddenHelp
import com.owlacoustics.domain.simplecapture.Level
import com.owlacoustics.domain.simplecapture.Mat4
import com.owlacoustics.domain.simplecapture.Ray
import com.owlacoustics.domain.simplecapture.Rigid
import com.owlacoustics.domain.simplecapture.Sticky
import com.owlacoustics.domain.simplecapture.TraceController
import com.owlacoustics.domain.simplecapture.at
import kotlinx.coroutines.flow.MutableStateFlow
import java.util.UUID
import java.util.concurrent.ConcurrentLinkedQueue

/**
 * Runs methods 12–14 on ARCore's drawing thread: every button press is queued and done at the start of the next
 * frame, so the capture is only ever touched from one thread. Anchors are made there too.
 */
class SimpleEngine(val kind: SimpleKind) {
    val trace = if (kind == SimpleKind.BOX) null else TraceController(if (kind == SimpleKind.CEILING) Level.CEILING else Level.FLOOR)
    val box = if (kind == SimpleKind.BOX) BoxController() else null
    private val todo = ConcurrentLinkedQueue<() -> Unit>()
    @Volatile var sticky = Sticky.NORMAL
    @Volatile var hidden = HiddenHelp.BOTH
    private val anchors = HashMap<Int, Anchor>()
    private var nextId = 1
    private var revision = 0
    private var lastSig = ""
    val state = MutableStateFlow(SimpleUiState(kind))

    init { publish(FrameInput(false, null, null, null), null, "") }

    fun post(a: () -> Unit) { todo += a }
    fun act(a: () -> Unit) = post { a(); revision++ }

    fun offer(frame: Frame, c: ArController) {
        while (true) { val a = todo.poll() ?: break; runCatching { a() } }
        val s = c.session ?: return
        val cam = frame.camera
        val tracking = cam.trackingState == TrackingState.TRACKING
        val view = FloatArray(16); val proj = FloatArray(16)
        cam.getViewMatrix(view, 0); cam.getProjectionMatrix(proj, 0, 0.05f, 50f)
        val v = Mat4.of(view); val p = Mat4.of(proj)
        val camY = cam.pose.ty().toDouble()
        val planes = s.getAllTrackables(Plane::class.java).filter { it.trackingState == TrackingState.TRACKING && it.subsumedBy == null }
        val floors = planes.filter { it.type == Plane.Type.HORIZONTAL_UPWARD_FACING && it.centerPose.ty() < camY - 0.6 }
        val floorY = floors.minOfOrNull { it.centerPose.ty().toDouble() }?.let { low ->
            floors.filter { it.centerPose.ty() < low + 0.15 }.maxByOrNull { it.extentX * it.extentZ }?.centerPose?.ty()?.toDouble()
        }
        val ceilY = planes.filter { it.type == Plane.Type.HORIZONTAL_DOWNWARD_FACING && it.centerPose.ty() > camY + 0.3 }
            .maxByOrNull { it.extentX * it.extentZ }?.centerPose?.ty()?.toDouble()
        val poses = HashMap<Int, Rigid>()
        for ((id, a) in anchors) if (a.trackingState == TrackingState.TRACKING) poses[id] = Rigid(Mat4.of(FloatArray(16).also { a.pose.toMatrix(it, 0) }))
        val aim = if (tracking) stickyAim(frame, v, p, floorY) else null
        val input = FrameInput(tracking, if (tracking) v else null, if (tracking) p else null, floorY, ceilY, poses,
            aim ?: Vec2(0.0, 0.0), Vec3(cam.pose.tx().toDouble(), camY, cam.pose.tz().toDouble()))
        publish(input, aim, if (tracking) "" else cam.trackingFailureReason.name, AnchorMaker { at ->
            runCatching { s.createAnchor(Pose.makeTranslation(at.x.toFloat(), at.y.toFloat(), at.z.toFloat())) }.getOrNull()?.let { a ->
                val id = nextId++; anchors[id] = a; id
            } ?: 0
        })
    }

    private fun publish(f: FrameInput, snapped: Vec2?, reason: String, maker: AnchorMaker = AnchorMaker { 0 }) {
        val tv = trace?.frame(f, maker); val bv = box?.frame(f, maker)
        // anything worth saving changed: walls, closing, the box
        val sig = (tv?.let { "${it.wallsDone}/${it.room.closed}/${it.room.corners.size}/${it.heightM}" } ?: "") +
            (bv?.let { "${it.sizeA}/${it.sizeB}/${it.centre}/${it.heightM}" } ?: "")
        if (sig != lastSig) { lastSig = sig; revision++ }
        state.value = state.value.copy(trace = tv, box = bv, tracking = f.tracking, trackingReason = reason, sticky = sticky, hidden = hidden,
            squareWalls = trace?.squareWalls ?: true, snappedNdc = snapped, revision = revision)
    }

    fun setSessionError(e: String?) { state.value = state.value.copy(sessionError = e) }

    /**
     * Sticky targeting: where the dot should be, pulled onto the strongest floor/ceiling edge in the camera picture
     * near the middle of the screen, searched across the wall being traced (or up and down before there is one).
     * Null when nothing pulled it (Off, no edge near, no picture).
     */
    private fun stickyAim(frame: Frame, v: DoubleArray, p: DoubleArray, floorY: Double?): Vec2? {
        val level = sticky
        if (level == Sticky.OFF) return null
        // the search direction on screen: across the traced wall where there is one, else up and down
        var dirNdc = Vec2(0.0, 1.0)
        val t = trace?.let { tc -> if (tc.session.tracing) state.value.trace?.room?.walls?.lastOrNull() else null }
        val fy = floorY ?: trace?.let { state.value.trace?.floorY } ?: box?.let { state.value.box?.floorY }
        if (t != null && fy != null) {
            val ly = trace!!.lineY(fy)
            val hit = Ray.fromScreen(v, p, 0.0, 0.0)?.hitLevel(ly)
            if (hit != null) {
                val n = t.line.u.perp() * 0.15
                val a = ndcOf(v, p, hit); val b = ndcOf(v, p, at(Vec2(hit.x, hit.z) + n, ly))
                if (a != null && b != null && (b - a).length > 1e-4) dirNdc = (b - a).normalized()
            }
        }
        val img = try { frame.acquireCameraImage() } catch (e: Exception) { return null }
        try {
            val w = img.width; val h = img.height
            val plane = img.planes[0]; val buf = plane.buffer; val rs = plane.rowStride; val ps = plane.pixelStride
            fun toImg(ndc: Vec2): FloatArray {
                val out = FloatArray(2)
                frame.transformCoordinates2d(Coordinates2d.VIEW_NORMALIZED, floatArrayOf(((ndc.x + 1) / 2).toFloat(), ((1 - ndc.y) / 2).toFloat()), Coordinates2d.IMAGE_PIXELS, out)
                return out
            }
            val c0 = toImg(Vec2(0.0, 0.0)); val c1 = toImg(dirNdc * 0.05)
            val hit = EdgeSnap.find({ x, y -> if (x in 0 until w && y in 0 until h) buf.get(y * rs + x * ps).toInt() and 0xFF else null },
                c0[0].toDouble(), c0[1].toDouble(), (c1[0] - c0[0]).toDouble(), (c1[1] - c0[1]).toDouble(), minOf(w, h), level) ?: return null
            val back = FloatArray(2)
            frame.transformCoordinates2d(Coordinates2d.IMAGE_PIXELS, floatArrayOf(hit.x.toFloat(), hit.y.toFloat()), Coordinates2d.VIEW_NORMALIZED, back)
            return Vec2(back[0] * 2.0 - 1, 1 - back[1] * 2.0)
        } finally { img.close() }
    }

    private fun ndcOf(v: DoubleArray, p: DoubleArray, q: Vec3): Vec2? {
        val c = Mat4.apply(Mat4.mul(p, v), q.x, q.y, q.z, 1.0)
        return if (c[3] < 0.05) null else Vec2(c[0] / c[3], c[1] / c[3])
    }

    fun clearAnchors() { anchors.values.forEach { it.detach() }; anchors.clear() }
}

private fun methodOf(k: SimpleKind) = when (k) { SimpleKind.FLOOR -> Method.FLOOR_TRACE; SimpleKind.CEILING -> Method.CEILING_TRACE; SimpleKind.BOX -> Method.BOX_3D }

/** Methods 12, 13 and 14 on the phone: ARCore's camera picture under the screen from [SimpleCaptureUi]. */
@Composable
fun SimpleCaptureScreen(kind: SimpleKind, store: LabStore, onDone: () -> Unit) = ArGate(onDone) {
    val ctx = LocalContext.current
    val engine = remember { SimpleEngine(kind) }
    val c = remember { ArController(ctx, depthWanted = false) }
    val ok = remember { c.create() }
    val snap by c.snap.collectAsState()
    val ui by engine.state.collectAsState()
    val started = remember { System.currentTimeMillis() }
    DisposableEffect(c, ok) {
        if (!ok) engine.setSessionError(c.error ?: "AR session failed")
        c.frameTap = { f -> engine.offer(f, c) }
        onDispose { c.frameTap = null }
    }
    val e = engine
    SimpleCaptureUi(
        state = ui,
        camera = if (snap.tracking) CameraMats(snap.view, snap.proj) else null,
        actions = SimpleActions(
            onClose = onDone,
            onRestart = { e.act { e.trace?.restart(); e.box?.restart(); e.clearAnchors() } },
            onDone = { e.act { e.trace?.done() } },
            onCloseRoom = { e.act { e.trace?.close() } },
            onUndo = { e.act { e.trace?.undo(); e.box?.undo() } },
            onSticky = { e.sticky = it; e.state.value = e.state.value.copy(sticky = it) },
            onHidden = { e.hidden = it; e.state.value = e.state.value.copy(hidden = it) },
            onSquare = { v -> e.act { e.trace?.squareWalls = v } },
            onHeight = { h -> e.act { e.trace?.heightM = h; e.box?.heightM = h } },
            onMeasureStart = { e.post { e.trace?.measure?.start(); e.box?.measure?.start() } },
            onMark = { e.post { e.trace?.mark(); e.box?.mark() } },
            onMeasureCancel = { e.post { e.trace?.measure?.cancel(); e.box?.measure?.cancel() } },
            onMeasureUse = { use -> e.act {
                val m = e.trace?.measure?.result ?: e.box?.measure?.result
                if (use && m != null) { e.trace?.heightM = m; e.box?.heightM = m }
                e.trace?.measure?.finish(); e.box?.measure?.finish()
            } },
            onPlace = { e.act { e.box?.place() } },
            onSideHere = { e.act { e.box?.sideHere() } },
            onDrag = { i, x, y, first -> e.post { e.box?.drag(sideOf(i), x, y, first) } },
            onTurn = { r, first -> e.post { e.box?.turn(r, first) } },
            onSave = {
                val corners = ui.trace?.room?.corners ?: ui.box?.corners ?: emptyList()
                val note = buildString {
                    append("Height ").append(com.owlacoustics.capturelab.ft(ui.heightM)).append(" (shape from ARCore; not checked against a tape)")
                    append(" · sticky ").append(ui.sticky.label)
                    if (kind != SimpleKind.BOX) append(" · hidden corners: ").append(ui.hidden.label).append(if (ui.squareWalls) " · square walls" else "")
                }
                store.addResult(LabResult(UUID.randomUUID().toString(), methodOf(kind), System.currentTimeMillis(), System.currentTimeMillis() - started,
                    0, corners.map { P(it.x, it.y) }, note = note, heightM = ui.heightM))
            },
        ),
        cameraContent = { if (ok) ArView(c, Modifier.fillMaxSize()) },
    )
}
