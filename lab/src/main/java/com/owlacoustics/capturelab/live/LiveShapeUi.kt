package com.owlacoustics.capturelab.live

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3
import com.owlacoustics.domain.livescan.FrameInfo
import com.owlacoustics.domain.livescan.LiveRoom
import com.owlacoustics.domain.livescan.LiveSurfaces
import kotlinx.coroutines.delay
import kotlin.math.cos
import kotlin.math.sin

/** ARCore's view and projection matrices for the frame on screen (column-major 4×4). */
class CameraMats(val view: FloatArray, val proj: FloatArray)

/** Test switch: which depth method 11 uses. Changing it starts the shape again. */
enum class ShapeDepth(val label: String) {
    ARCORE_AND_AI("ARCore depth + AI depth"),
    AI_ONLY("AI depth + floor only"),
    ARCORE_ONLY("ARCore depth only"),
}

data class LiveUiState(
    val room: LiveRoom = LiveRoom.EMPTY,
    val info: FrameInfo? = null,
    val frames: Int = 0,
    val modelMs: Long = 0,
    val fps: Double = 0.0,
    val aiAvailable: Boolean = true,
    val depthSupported: Boolean = true,
    val tracking: Boolean = false,
    val trackingReason: String = "",
    val paused: Boolean = false,
    val mode: ShapeDepth = ShapeDepth.ARCORE_AND_AI,
    val squareWalls: Boolean = true,
    val error: String? = null,
    val sessionError: String? = null,
)

class LiveActions(
    val onClose: () -> Unit = {},
    val onRestart: () -> Unit = {},
    val onPause: (Boolean) -> Unit = {},
    val onDepthMode: (ShapeDepth) -> Unit = {},
    val onSquare: (Boolean) -> Unit = {},
    val onSave: (List<Vec2>) -> Unit = {},
    val onShareLog: () -> Unit = {},
)

val FloorColor = Color(0xFF00E5FF)
val WallColor = Color(0xFFC6FF00)
val CeilingColor = Color(0xFFFFD600)
private val Bar = Color(0xE6141414)

fun kindColor(k: LiveSurfaces.Kind) = when (k) { LiveSurfaces.Kind.FLOOR -> FloorColor; LiveSurfaces.Kind.WALL -> WallColor; LiveSurfaces.Kind.CEILING -> CeilingColor }

/** The one line that tells the person what to do next. */
fun hint(s: LiveUiState): String = when {
    s.sessionError != null -> "ARCore could not start (${s.sessionError}). Close and open method 11 again; if it keeps happening, update Google Play Services for AR."
    !s.tracking -> "Move the phone slowly so it can start tracking." + (if (s.trackingReason.isNotEmpty() && s.trackingReason != "NONE") " (${s.trackingReason.lowercase().replace('_', ' ')})" else "")
    s.paused -> "Shape held. Tap Resume to keep building it."
    s.room.floorY == null -> "Point the phone down at the floor for a moment."
    !s.room.closed && s.room.wallCount == 0 -> "Now look at a wall."
    !s.room.closed -> "Turn slowly and look at each wall: ${s.room.coveredDirections * 100 / 360}% of the way round."
    s.room.ceilingY == null -> "Room closed with ${s.room.outline.size} walls. Tilt up to find the ceiling, or Save."
    else -> "Room closed with ${s.room.outline.size} walls. Keep looking to refine it, or Save."
}

fun depthLine(s: LiveUiState): String = buildString {
    append("Depth: ").append(s.mode.label)
    if (s.mode != ShapeDepth.ARCORE_ONLY && !s.aiAvailable) append(" (AI depth model missing)")
    if (s.mode != ShapeDepth.AI_ONLY && !s.depthSupported) append(" (ARCore depth not available on this phone)")
    if (s.frames > 0) append(" · %.1f frames/s · AI %d ms".format(s.fps, s.modelMs))
    s.error?.let { append(" · ").append(it) }
}

@Composable
fun LiveShapeUi(state: LiveUiState, camera: CameraMats?, actions: LiveActions, cameraContent: @Composable () -> Unit) {
    var show3d by remember { mutableStateOf(false) }
    var heldBefore3d by remember { mutableStateOf(false) }
    var askRestart by remember { mutableStateOf(false) }
    var showSwitches by remember { mutableStateOf(false) }
    var savedNote by remember { mutableStateOf(false) }
    var savedAtFrame by remember { mutableIntStateOf(-1) }
    var askLeave by remember { mutableStateOf(false) }
    // leaving loses the shape; ask first when there is something not saved
    val unsaved = state.room.wallCount > 0 && state.frames != savedAtFrame
    val leave = { if (unsaved) askLeave = true else actions.onClose() }
    BackHandler(enabled = unsaved) { askLeave = true }
    val scene = remember(state.room) { LiveSurfaces.build(state.room) }
    val corners = state.room.outline
    LaunchedEffect(savedNote) { if (savedNote) { delay(3000); savedNote = false } }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        cameraContent()
        if (camera != null) Canvas(Modifier.fillMaxSize().testTag("liveOverlay")) { drawLiveScene(scene, camera) }

        // header and the next step
        Column(Modifier.fillMaxWidth().align(Alignment.TopCenter).safeDrawingPadding()) {
            // fits a 320 dp wide screen: the title gives way, the buttons never leave the screen
            Row(Modifier.fillMaxWidth().background(Bar).padding(horizontal = 8.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("OWL ACOUSTICS", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.sp, maxLines = 1)
                    Text("11 · Live shape", color = Color.White, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                TextButton({ showSwitches = true }, contentPadding = PaddingValues(horizontal = 6.dp)) { Text("Test", color = Color.White) }
                OutlinedButton({ askRestart = true }, contentPadding = PaddingValues(horizontal = 10.dp)) { Text("Restart", color = Color.White, maxLines = 1) }
                TextButton(leave, contentPadding = PaddingValues(horizontal = 6.dp)) { Text("Close", color = Color.White, maxLines = 1) }
            }
            Column(Modifier.fillMaxWidth().background(Color(0x99000000)).padding(horizontal = 12.dp, vertical = 6.dp)) {
                Text(if (show3d) "Preview · capture paused. Close 3D to continue." else hint(state), color = Color.White, fontSize = 15.sp, modifier = Modifier.testTag("hint"))
                Text(depthLine(state), color = Color(0xCCFFFFFF), fontSize = 11.sp)
                if (savedNote) Text("Saved. It is in Compare results on the home screen.", color = FloorColor, fontSize = 13.sp)
            }
        }

        // 3D preview, only when asked for
        if (show3d) Surface(Modifier.fillMaxWidth().fillMaxHeight(0.45f).align(Alignment.BottomCenter).padding(bottom = 76.dp),
            color = Color(0xFF1E1E1E), shape = RoundedCornerShape(topStart = 14.dp, topEnd = 14.dp)) {
            Column {
                Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("3D preview", color = Color.White, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    TextButton({ show3d = false; actions.onPause(heldBefore3d) }) { Text("Close 3D", color = Color.White) }
                }
                Room3d(scene, Modifier.fillMaxSize().testTag("room3d"))
            }
        }

        // the three actions, within thumb reach
        Row(Modifier.fillMaxWidth().align(Alignment.BottomCenter).safeDrawingPadding().background(Bar).padding(horizontal = 10.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedButton({ actions.onPause(!state.paused) }, Modifier.weight(1f).height(52.dp), enabled = !show3d) {
                Text(if (state.paused) "Resume" else "Hold shape", color = Color.White)
            }
            val has3d = scene.faces.isNotEmpty()
            Button({ if (!show3d) { heldBefore3d = state.paused; actions.onPause(true); show3d = true } else { show3d = false; actions.onPause(heldBefore3d) } },
                Modifier.weight(1f).height(52.dp), enabled = has3d || show3d,
                colors = ButtonDefaults.buttonColors(containerColor = if (show3d) WallColor else Color(0xFF3A3A3A), contentColor = if (show3d) Color.Black else Color.White)) {
                Text("3D")
            }
            Button({ actions.onSave(corners); savedNote = true; savedAtFrame = state.frames }, Modifier.weight(1f).height(52.dp), enabled = state.room.closed,
                colors = ButtonDefaults.buttonColors(containerColor = WallColor, contentColor = Color.Black)) { Text("Save") }
        }
    }

    if (askRestart) AlertDialog(
        onDismissRequest = { askRestart = false },
        title = { Text("Start the shape again?") },
        text = { Text("The floor, walls and ceiling found so far are cleared. Saved results stay.") },
        confirmButton = { TextButton({ askRestart = false; show3d = false; actions.onRestart() }) { Text("Start again") } },
        dismissButton = { TextButton({ askRestart = false }) { Text("Keep it") } },
    )
    if (askLeave) AlertDialog(
        onDismissRequest = { askLeave = false },
        title = { Text("Leave without saving?") },
        text = { Text("The shape found so far is lost when you leave.") },
        confirmButton = { TextButton({ askLeave = false; actions.onClose() }) { Text("Leave") } },
        dismissButton = { TextButton({ askLeave = false }) { Text("Stay") } },
    )
    if (showSwitches) AlertDialog(
        onDismissRequest = { showSwitches = false },
        title = { Text("Test switches") },
        text = {
            Column {
                Text("Depth (changing it starts the shape again)", style = MaterialTheme.typography.labelMedium)
                // the whole row is the target, not only the small circle or switch
                for (m in ShapeDepth.entries) Row(Modifier.fillMaxWidth().height(48.dp)
                    .selectable(state.mode == m, role = Role.RadioButton) { actions.onDepthMode(m) }, verticalAlignment = Alignment.CenterVertically) {
                    RadioButton(state.mode == m, null); Text(m.label)
                }
                Row(Modifier.fillMaxWidth().height(56.dp).toggleable(state.squareWalls, role = Role.Switch) { actions.onSquare(it) },
                    verticalAlignment = Alignment.CenterVertically) {
                    Text("Square walls within 3° of the main wall", Modifier.weight(1f))
                    Switch(state.squareWalls, null)
                }
            }
        },
        confirmButton = { TextButton({ showSwitches = false }) { Text("Done") } },
        dismissButton = { TextButton({ showSwitches = false; actions.onShareLog() }) { Text("Share log") } },
    )
}

// ---------- drawing over the camera picture ----------

private fun mul(m: FloatArray, p: Vec3): FloatArray {
    val x = p.x.toFloat(); val y = p.y.toFloat(); val z = p.z.toFloat()
    return floatArrayOf(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15])
}

/** proj · view, column-major (plain Kotlin, so it also runs off the phone). */
fun vpOf(c: CameraMats): FloatArray {
    val a = c.proj; val b = c.view; val r = FloatArray(16)
    for (col in 0..3) for (row in 0..3) {
        var s = 0f
        for (k in 0..3) s += a[k * 4 + row] * b[col * 4 + k]
        r[col * 4 + row] = s
    }
    return r
}

private const val NEAR_W = 0.05f

private fun toScreen(c: FloatArray, size: Size) = Offset((c[0] / c[3] + 1) / 2 * size.width, (1 - c[1] / c[3]) / 2 * size.height)

private fun lerp(a: FloatArray, b: FloatArray, t: Float) = FloatArray(4) { a[it] + (b[it] - a[it]) * t }

/** Polygon in clip space cut to the part in front of the camera (Sutherland–Hodgman on w ≥ near). */
private fun clipPoly(pts: List<FloatArray>): List<FloatArray> {
    val out = ArrayList<FloatArray>()
    for (i in pts.indices) {
        val a = pts[i]; val b = pts[(i + 1) % pts.size]
        val ain = a[3] >= NEAR_W; val bin = b[3] >= NEAR_W
        if (ain) out += a
        if (ain != bin) out += lerp(a, b, (NEAR_W - a[3]) / (b[3] - a[3]))
    }
    return out
}

fun DrawScope.drawLiveScene(scene: LiveSurfaces.Scene, cam: CameraMats) {
    val vp = vpOf(cam)
    for (f in scene.faces) {
        val poly = clipPoly(f.corners.map { mul(vp, it) })
        if (poly.size < 3) continue
        val path = Path().apply { poly.forEachIndexed { i, p -> val o = toScreen(p, size); if (i == 0) moveTo(o.x, o.y) else lineTo(o.x, o.y) }; close() }
        val alpha = when (f.kind) { LiveSurfaces.Kind.FLOOR -> 0.22f; LiveSurfaces.Kind.WALL -> 0.16f; LiveSurfaces.Kind.CEILING -> 0.20f }
        drawPath(path, kindColor(f.kind).copy(alpha = alpha))
    }
    for (l in scene.lines) {
        var a = mul(vp, l.a); var b = mul(vp, l.b)
        if (a[3] < NEAR_W && b[3] < NEAR_W) continue
        if (a[3] < NEAR_W) a = lerp(a, b, (NEAR_W - a[3]) / (b[3] - a[3]))
        else if (b[3] < NEAR_W) b = lerp(b, a, (NEAR_W - b[3]) / (a[3] - b[3]))
        val col = kindColor(l.kind)
        drawLine(if (l.edge) col else col.copy(alpha = 0.55f), toScreen(a, size), toScreen(b, size), strokeWidth = if (l.edge) 6f else 1.6f)
    }
    for (p in scene.corners) {
        val c = mul(vp, p); if (c[3] < NEAR_W) continue
        val o = toScreen(c, size); val s = 16f
        drawRect(Color.Black, Offset(o.x - s / 2 - 2, o.y - s / 2 - 2), Size(s + 4, s + 4))
        drawRect(Color.White, Offset(o.x - s / 2, o.y - s / 2), Size(s, s))
    }
}

// ---------- 3D preview ----------

@Composable
fun Room3d(scene: LiveSurfaces.Scene, modifier: Modifier) {
    var yaw by remember { mutableFloatStateOf(0.6f) }
    var pitch by remember { mutableFloatStateOf(0.6f) }
    var zoom by remember { mutableFloatStateOf(1f) }
    Canvas(modifier.pointerInput(Unit) {
        detectTransformGestures { _, pan, z, _ ->
            yaw += pan.x * 0.01f; pitch = (pitch + pan.y * 0.01f).coerceIn(0.1f, 1.5f); zoom = (zoom * z).coerceIn(0.4f, 4f)
        }
    }) {
        if (scene.faces.isEmpty()) return@Canvas
        val all = scene.faces.flatMap { it.corners }
        val cx = all.sumOf { it.x } / all.size; val cy = all.sumOf { it.y } / all.size; val cz = all.sumOf { it.z } / all.size
        val span = maxOf(all.maxOf { it.x } - all.minOf { it.x }, all.maxOf { it.z } - all.minOf { it.z }, 1.0)
        val k = (minOf(size.width, size.height) * 0.75f / span * zoom).toFloat()
        // turn around the room's middle: yaw about up, then pitch to look down
        fun view(p: Vec3): Triple<Float, Float, Float> {
            val x = p.x - cx; val y = p.y - cy; val z = p.z - cz
            val x1 = x * cos(yaw) - z * sin(yaw); val z1 = x * sin(yaw) + z * cos(yaw)
            val y2 = y * cos(pitch) - z1 * sin(pitch); val z2 = y * sin(pitch) + z1 * cos(pitch)
            return Triple((x1 * k).toFloat() + size.width / 2, (-y2 * k).toFloat() + size.height / 2, z2.toFloat())
        }
        val faces = scene.faces.filter { it.kind != LiveSurfaces.Kind.CEILING }.map { f -> f to f.corners.map { view(it) } }
            .sortedBy { (_, v) -> v.sumOf { it.third.toDouble() } / v.size }   // the viewer is toward +z: far first
        for ((f, v) in faces) {
            // walls nearest the viewer are drawn as outlines so the room can be seen into
            val depth = v.sumOf { it.third.toDouble() } / v.size
            val near = f.kind == LiveSurfaces.Kind.WALL && depth > span * 0.15
            val path = Path().apply { v.forEachIndexed { i, p -> if (i == 0) moveTo(p.first, p.second) else lineTo(p.first, p.second) }; close() }
            if (!near) drawPath(path, kindColor(f.kind).copy(alpha = if (f.kind == LiveSurfaces.Kind.WALL) 0.9f else 1f))
            drawPath(path, Color(0x99000000), style = Stroke(1.5f))
        }
        for (f in scene.faces.filter { it.kind == LiveSurfaces.Kind.CEILING }) {
            val v = f.corners.map { view(it) }
            val path = Path().apply { v.forEachIndexed { i, p -> if (i == 0) moveTo(p.first, p.second) else lineTo(p.first, p.second) }; close() }
            drawPath(path, CeilingColor.copy(alpha = 0.35f)); drawPath(path, CeilingColor, style = Stroke(2f))
        }
    }
}

