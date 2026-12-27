package com.owlacoustics.capturelab.simple

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.owlacoustics.capturelab.FeetField
import com.owlacoustics.capturelab.ft
import com.owlacoustics.capturelab.live.CameraMats
import com.owlacoustics.capturelab.live.CeilingColor
import com.owlacoustics.capturelab.live.FloorColor
import com.owlacoustics.capturelab.live.Room3d
import com.owlacoustics.capturelab.live.WallColor
import com.owlacoustics.capturelab.live.drawLiveScene
import com.owlacoustics.capturelab.live.vpOf
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3
import com.owlacoustics.domain.livescan.LiveRoom
import com.owlacoustics.domain.livescan.LiveSurfaces
import com.owlacoustics.domain.simplecapture.BoxRoom
import com.owlacoustics.domain.simplecapture.BoxView
import com.owlacoustics.domain.simplecapture.HiddenHelp
import com.owlacoustics.domain.simplecapture.Level
import com.owlacoustics.domain.simplecapture.Sticky
import com.owlacoustics.domain.simplecapture.TraceView
import com.owlacoustics.domain.simplecapture.at
import kotlinx.coroutines.delay
import kotlin.math.atan2
import kotlin.math.hypot

/** Which of the three new methods a screen is. */
enum class SimpleKind(val title: String) { FLOOR("12 · Floor trace"), CEILING("13 · Ceiling trace"), BOX("14 · 3D box") }

/** What one of the three screens shows. Made by [SimpleEngine] each frame; plain data so the screen is tested off the phone. */
data class SimpleUiState(
    val kind: SimpleKind,
    val trace: TraceView? = null,
    val box: BoxView? = null,
    val tracking: Boolean = false,
    val trackingReason: String = "",
    val sessionError: String? = null,
    val sticky: Sticky = Sticky.NORMAL,
    val hidden: HiddenHelp = HiddenHelp.BOTH,
    val squareWalls: Boolean = true,
    /** Where sticky targeting moved the dot to (screen units −1…1, y up), when it moved it. */
    val snappedNdc: Vec2? = null,
    /** Goes up with every change worth saving; the screen compares it with the last save. */
    val revision: Int = 0,
) {
    val heightM: Double get() = trace?.heightM ?: box?.heightM ?: com.owlacoustics.domain.simplecapture.OWNER_WALL_HEIGHT_M
}

class SimpleActions(
    val onClose: () -> Unit = {},
    val onRestart: () -> Unit = {},
    val onDone: () -> Unit = {},
    val onCloseRoom: () -> Unit = {},
    val onUndo: () -> Unit = {},
    val onSave: () -> Unit = {},
    val onSticky: (Sticky) -> Unit = {},
    val onHidden: (HiddenHelp) -> Unit = {},
    val onSquare: (Boolean) -> Unit = {},
    val onHeight: (Double) -> Unit = {},
    val onMeasureStart: () -> Unit = {},
    val onMark: () -> Unit = {},
    val onMeasureCancel: () -> Unit = {},
    val onMeasureUse: (Boolean) -> Unit = {},
    val onPlace: () -> Unit = {},
    val onSideHere: () -> Unit = {},
    /** A handle dragged: 0–3 = side (BoxRoom.Side order), −1 = the middle; screen units; first = start of the drag. */
    val onDrag: (Int, Double, Double, Boolean) -> Unit = { _, _, _, _ -> },
    val onTurn: (Double, Boolean) -> Unit = { _, _ -> },
)

private val Bar = Color(0xE6141414)
private val Ghost = Color(0xFFFF6EC7)

/** The one line that says what to do next. */
fun simpleHint(s: SimpleUiState): String {
    if (s.sessionError != null) return "ARCore could not start (${s.sessionError}). Close and open this method again; if it keeps happening, update Google Play Services for AR."
    val lineWord = if (s.kind == SimpleKind.CEILING) "ceiling" else "floor"
    s.trace?.let { t ->
        return when (t.stage) {
            TraceView.Stage.NOT_TRACKING -> "Move the phone slowly so it can start tracking." + reason(s.trackingReason)
            TraceView.Stage.NEED_FLOOR -> "Point at the floor and move a little until it's found."
            TraceView.Stage.AIM_AT_LINE -> if (s.kind == SimpleKind.CEILING) "Aim the dot up at where a wall meets the ceiling." else "Aim the dot down at where a wall meets the floor."
            TraceView.Stage.START -> "Put the dot on the $lineWord line of any wall and slide it along. Tap Done where the line turns."
            TraceView.Stage.TRACING -> when {
                t.wallsDone == 0 -> "Slide the dot along this wall's $lineWord line. Tap Done where it turns."
                t.wallsDone >= 2 -> "Wall ${t.wallsDone + 1}: follow the line, Done at each turn. Come back to where you started to close the room."
                else -> "Wall ${t.wallsDone + 1}: follow the line. Tap Done at the next turn."
            }
            TraceView.Stage.CLOSED -> "Room closed: ${t.room.corners.size} walls, ${ft(t.heightM)} high. Save it, look at it in 3D, or Undo." +
                (t.room.problems.firstOrNull()?.let { " $it" } ?: "")
            TraceView.Stage.MEASURE_FLOOR -> "Measuring the height: aim at the floor line of a wall, then tap Mark floor."
            TraceView.Stage.MEASURE_CEILING -> "Now tilt straight up the same wall to the ceiling line and tap Mark ceiling."
            TraceView.Stage.MEASURED -> "Height measured."
        }
    }
    val b = s.box ?: return "Starting…"
    return when (b.stage) {
        BoxView.Stage.NOT_TRACKING -> "Move the phone slowly so it can start tracking." + reason(s.trackingReason)
        BoxView.Stage.NEED_FLOOR -> "Point at the floor and move a little until it's found."
        BoxView.Stage.PLACE -> if (b.hit == null) "Aim the dot at the floor in the middle of the room." else "Tap Place box to drop it where the dot is."
        BoxView.Stage.ADJUST -> "Drag each side's dot to its wall, or aim the dot at a wall's floor line and tap Side here. Twist two fingers to turn the box."
        BoxView.Stage.MEASURE_FLOOR -> "Measuring the height: aim at the floor line of a wall, then tap Mark floor."
        BoxView.Stage.MEASURE_CEILING -> "Now tilt straight up the same wall to the ceiling line and tap Mark ceiling."
        BoxView.Stage.MEASURED -> "Height measured."
    }
}

private fun reason(r: String) = if (r.isNotEmpty() && r != "NONE") " (${r.lowercase().replace('_', ' ')})" else ""

fun settingsLine(s: SimpleUiState) = buildString {
    append("Walls ").append(ft(s.heightM))
    append(" · Sticky ").append(s.sticky.label)
    if (s.kind != SimpleKind.BOX) append(" · Hidden corners: ").append(s.hidden.label)
}

/** The room as method 11 draws it (floor, walls with a 1 ft grid, ceiling), for the overlay and the 3D preview. */
fun sceneOf(s: SimpleUiState, liveOverride: Boolean? = null): LiveSurfaces.Scene {
    val h = s.heightM
    s.trace?.let { t ->
        val fy = t.floorY ?: return LiveSurfaces.Scene(emptyList(), emptyList(), emptyList())
        val live = liveOverride ?: s.hidden.live3d
        if (!t.room.closed && !live) return LiveSurfaces.Scene(emptyList(), emptyList(), emptyList())
        val c = t.room.corners
        if (c.size < 2) return LiveSurfaces.Scene(emptyList(), emptyList(), emptyList())
        val room = LiveRoom(fy, fy + h, if (t.room.closed) c else emptyList(), if (t.room.closed) emptyList() else listOf(c), t.room.closed, 0, null, c.size)
        return LiveSurfaces.build(room)
    }
    val b = s.box ?: return LiveSurfaces.Scene(emptyList(), emptyList(), emptyList())
    val fy = b.floorY ?: return LiveSurfaces.Scene(emptyList(), emptyList(), emptyList())
    if (b.corners.size < 3) return LiveSurfaces.Scene(emptyList(), emptyList(), emptyList())
    return LiveSurfaces.build(LiveRoom(fy, fy + h, b.corners, emptyList(), true, 0, null, 4))
}

private fun project(vp: FloatArray, p: Vec3, size: Size): Offset? {
    val x = p.x.toFloat(); val y = p.y.toFloat(); val z = p.z.toFloat()
    val w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]
    if (w < 0.05f) return null
    val cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12]; val cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13]
    return Offset((cx / w + 1) / 2 * size.width, (1 - cy / w) / 2 * size.height)
}

private fun ndcToScreen(p: Vec2, size: Size) = Offset(((p.x + 1) / 2 * size.width).toFloat(), ((1 - p.y) / 2 * size.height).toFloat())

/** Screen positions of the box's handles (sides 0–3, middle −1), for drawing and for picking which one a finger grabs. */
fun handleSpots(b: BoxView?, cam: CameraMats?, size: Size): Map<Int, Offset> {
    if (b == null || cam == null || b.floorY == null) return emptyMap()
    val vp = vpOf(cam); val fy = b.floorY!!
    val out = HashMap<Int, Offset>()
    for ((side, p) in b.handles) project(vp, at(p, fy), size)?.let { out[side.ordinal] = it }
    b.centre?.let { c -> project(vp, at(c, fy), size)?.let { out[-1] = it } }
    return out
}

private fun DrawScope.drawTrace(s: SimpleUiState, t: TraceView, cam: CameraMats) {
    val vp = vpOf(cam)
    val y = t.lineY ?: return
    val col = if (t.level == Level.CEILING) CeilingColor else FloorColor
    // what was traced, as fine dots
    for (seg in t.traced) for ((i, p) in seg.withIndex()) if (i % 2 == 0) project(vp, at(p, y), size)?.let { drawCircle(Color(0x99FFFFFF), 2.5f, it) }
    val c = t.room.corners
    if (!t.room.closed && !s.hidden.live3d) {
        // the wall lines on the traced level, without the 3D walls
        val pts = c.map { project(vp, at(it, y), size) }
        for (i in 1 until pts.size) { val a = pts[i - 1]; val b = pts[i]; if (a != null && b != null) drawLine(col, a, b, 6f) }
    }
    // pins: the corners found so far stay where they are in the room
    val pinned = if (t.room.closed) c else c.drop(1).dropLast(if (t.room.ghostCorners.isNotEmpty()) 2 else 1)
    for (p in pinned) project(vp, at(p, y), size)?.let { o ->
        drawRect(Color.Black, Offset(o.x - 11, o.y - 11), Size(22f, 22f)); drawRect(Color.White, Offset(o.x - 8, o.y - 8), Size(16f, 16f))
    }
    if (s.hidden.ghost) for (g in t.room.ghostCorners) {
        val o = project(vp, at(g, y), size) ?: continue
        val dash = PathEffect.dashPathEffect(floatArrayOf(14f, 10f))
        drawCircle(Ghost, 22f, o, style = Stroke(4f, pathEffect = dash))
        drawCircle(Ghost, 6f, o)
        // its upright corner line, so it can be judged against the room in 3D
        val other = t.floorY?.let { fy -> if (t.level == Level.CEILING) fy else fy + t.heightM }
        if (other != null) project(vp, at(g, other), size)?.let { drawLine(Ghost.copy(alpha = 0.8f), o, it, 3f, pathEffect = dash) }
    }
    // the dot's point on the traced level, joined to the last corner
    t.hit?.let { h ->
        project(vp, h, size)?.let { o ->
            c.lastOrNull()?.takeIf { !t.room.closed }?.let { l -> project(vp, at(l, y), size)?.let { drawLine(col.copy(alpha = 0.7f), it, o, 3f) } }
            drawCircle(col, 9f, o, style = Stroke(3f))
        }
    }
}

private fun DrawScope.drawBox(b: BoxView, cam: CameraMats) {
    val fy = b.floorY ?: return
    val vp = vpOf(cam)
    for ((side, p) in b.handles) project(vp, at(p, fy), size)?.let { o ->
        drawCircle(Color.Black, 30f, o); drawCircle(WallColor, 26f, o); drawCircle(Color.Black, 9f, o)
        val name = side.ordinal
        if (name >= 0) drawCircle(Color.White, 4f, o)
    }
    b.centre?.let { c -> project(vp, at(c, fy), size)?.let { o -> drawCircle(Color.Black, 24f, o); drawCircle(FloorColor, 20f, o) } }
    b.hit?.let { h -> project(vp, h, size)?.let { drawCircle(FloorColor, 9f, it, style = Stroke(3f)) } }
}

/** The dot in the middle of the screen, and where sticky targeting pulled it to. */
private fun DrawScope.drawDot(s: SimpleUiState) {
    val c = Offset(size.width / 2, size.height / 2)
    s.snappedNdc?.let { n -> val o = ndcToScreen(n, size); drawLine(Color.White, c, o, 2f); drawCircle(Ghost, 10f, o, style = Stroke(3f)) }
    drawCircle(Color.Black, 12f, c); drawCircle(Color.White, 8f, c)
}

@Composable
fun SimpleCaptureUi(state: SimpleUiState, camera: CameraMats?, actions: SimpleActions, cameraContent: @Composable () -> Unit) {
    var showSettings by remember { mutableStateOf(false) }
    var showHeight by remember { mutableStateOf(false) }
    var askRestart by remember { mutableStateOf(false) }
    var askLeave by remember { mutableStateOf(false) }
    var show3d by remember { mutableStateOf(false) }
    var savedAt by remember { mutableIntStateOf(-1) }
    var savedNote by remember { mutableStateOf(false) }
    val t = state.trace; val b = state.box
    val hasWork = (t != null && t.room.walls.isNotEmpty()) || (b?.corners?.isNotEmpty() == true)
    val unsaved = hasWork && state.revision != savedAt
    val leave = { if (unsaved) askLeave = true else actions.onClose() }
    BackHandler(enabled = unsaved) { askLeave = true }
    LaunchedEffect(savedNote) { if (savedNote) { delay(3000); savedNote = false } }
    val measuring = t?.measure?.let { it == com.owlacoustics.domain.simplecapture.HeightMeasure.Step.FLOOR || it == com.owlacoustics.domain.simplecapture.HeightMeasure.Step.CEILING }
        ?: b?.measure?.let { it == com.owlacoustics.domain.simplecapture.HeightMeasure.Step.FLOOR || it == com.owlacoustics.domain.simplecapture.HeightMeasure.Step.CEILING } ?: false
    val measureStep = t?.measure ?: b?.measure
    val measured = t?.measured ?: b?.measured
    val canSave = (t?.room?.closed == true) || (b?.corners?.size == 4)
    val scene = remember(state) { sceneOf(state) }
    val handles = rememberUpdatedState(b)
    val cam = rememberUpdatedState(camera)
    val act = rememberUpdatedState(actions)

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        cameraContent()
        if (camera != null) {
            var gestures = Modifier.fillMaxSize().testTag("simpleOverlay")
            if (state.kind == SimpleKind.BOX) gestures = gestures.pointerInput(Unit) {
                awaitEachGesture {
                    val sz = Size(size.width.toFloat(), size.height.toFloat())
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val spots = handleSpots(handles.value, cam.value, sz)
                    var target: Int? = spots.minByOrNull { (it.value - down.position).getDistance() }
                        ?.takeIf { (it.value - down.position).getDistance() < 56.dp.toPx() }?.key
                    var first = true; var firstTurn = true; var lastAngle: Float? = null
                    while (true) {
                        val ev = awaitPointerEvent()
                        val pressed = ev.changes.filter { it.pressed }
                        if (pressed.isEmpty()) break
                        if (pressed.size >= 2) {
                            val a = pressed[0].position; val c = pressed[1].position
                            val ang = atan2(c.y - a.y, c.x - a.x)
                            lastAngle?.let { var d = ang - it; if (d > Math.PI) d -= (2 * Math.PI).toFloat(); if (d < -Math.PI) d += (2 * Math.PI).toFloat()
                                act.value.onTurn(d.toDouble(), firstTurn); firstTurn = false }
                            lastAngle = ang; target = null
                            ev.changes.forEach { it.consume() }
                        } else if (target != null) {
                            val p = pressed[0].position
                            act.value.onDrag(target!!, p.x / sz.width * 2.0 - 1, 1 - p.y / sz.height * 2.0, first); first = false
                            pressed[0].consume()
                        }
                    }
                }
            }
            Canvas(gestures) {
                drawLiveScene(scene, camera)
                if (t != null) drawTrace(state, t, camera)
                if (b != null) drawBox(b, camera)
                drawDot(state)
            }
        }

        Column(Modifier.fillMaxWidth().align(Alignment.TopCenter).safeDrawingPadding()) {
            Row(Modifier.fillMaxWidth().background(Bar).padding(horizontal = 8.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("OWL ACOUSTICS", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.sp, maxLines = 1)
                    Text(state.kind.title, color = Color.White, fontSize = 15.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                TextButton({ showSettings = true }, contentPadding = PaddingValues(horizontal = 6.dp)) { Text("Settings", color = Color.White, maxLines = 1) }
                OutlinedButton({ askRestart = true }, contentPadding = PaddingValues(horizontal = 10.dp)) { Text("Restart", color = Color.White, maxLines = 1) }
                TextButton(leave, contentPadding = PaddingValues(horizontal = 6.dp)) { Text("Close", color = Color.White, maxLines = 1) }
            }
            Column(Modifier.fillMaxWidth().background(Color(0x99000000)).padding(horizontal = 12.dp, vertical = 6.dp)) {
                Text(simpleHint(state), color = Color.White, fontSize = 15.sp, modifier = Modifier.testTag("hint"))
                Text(settingsLine(state), color = Color(0xCCFFFFFF), fontSize = 11.sp)
                (t?.note ?: t?.measureProblem ?: b?.measureProblem)?.let { Text(it, color = Ghost, fontSize = 13.sp, modifier = Modifier.testTag("note")) }
                if (savedNote) Text("Saved. It is in Compare results on the home screen.", color = FloorColor, fontSize = 13.sp)
            }
        }

        if (show3d) Surface(Modifier.fillMaxWidth().fillMaxHeight(0.45f).align(Alignment.BottomCenter).padding(bottom = 128.dp),
            color = Color(0xFF1E1E1E), shape = RoundedCornerShape(topStart = 14.dp, topEnd = 14.dp)) {
            Column {
                Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("3D preview", color = Color.White, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    TextButton({ show3d = false }) { Text("Close 3D", color = Color.White) }
                }
                Room3d(sceneOf(state, liveOverride = true), Modifier.fillMaxSize().testTag("room3d"))
            }
        }

        // the actions, within thumb reach
        Column(Modifier.fillMaxWidth().align(Alignment.BottomCenter).safeDrawingPadding().background(Bar).padding(horizontal = 10.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val big = Modifier.height(52.dp)
            val pri = ButtonDefaults.buttonColors(containerColor = WallColor, contentColor = Color.Black)
            val sec = ButtonDefaults.buttonColors(containerColor = Color(0xFF3A3A3A), contentColor = Color.White)
            if (measuring) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(actions.onMeasureCancel, big.weight(1f)) { Text("Cancel", color = Color.White) }
                Button(actions.onMark, big.weight(2f), colors = pri) {
                    Text(if (measureStep == com.owlacoustics.domain.simplecapture.HeightMeasure.Step.FLOOR) "Mark floor" else "Mark ceiling")
                }
            } else if (t != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(actions.onUndo, big.weight(1f), enabled = t.canUndo, contentPadding = PaddingValues(horizontal = 4.dp)) { Text("Undo", color = Color.White, maxLines = 1) }
                    Button(actions.onDone, big.weight(1.6f), enabled = !t.room.closed && t.stage != TraceView.Stage.NOT_TRACKING, colors = pri) { Text("Done", fontSize = 18.sp) }
                    if (t.room.closed) Button({ actions.onSave(); savedAt = state.revision; savedNote = true }, big.weight(1.2f), colors = sec) { Text("Save", maxLines = 1) }
                    else Button(actions.onCloseRoom, big.weight(1.2f), enabled = t.canClose, colors = sec, contentPadding = PaddingValues(horizontal = 4.dp)) { Text("Close room", maxLines = 1) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton({ show3d = !show3d }, Modifier.weight(1f).height(44.dp), enabled = t.room.walls.isNotEmpty() || show3d) { Text(if (show3d) "Close 3D" else "3D", color = Color.White) }
                    OutlinedButton({ showHeight = true }, Modifier.weight(1f).height(44.dp)) { Text("Height " + ft(t.heightM), color = Color.White, maxLines = 1, fontSize = 13.sp) }
                }
            } else if (b != null) {
                if (b.corners.isEmpty()) Button(actions.onPlace, big.fillMaxWidth(), enabled = b.stage == BoxView.Stage.PLACE && b.hit != null, colors = pri) { Text("Place box", fontSize = 18.sp) }
                else {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton({ actions.onTurn(-Math.toRadians(1.0), true) }, Modifier.weight(1f).height(44.dp), contentPadding = PaddingValues(horizontal = 2.dp)) { Text("Turn −1°", color = Color.White, maxLines = 1) }
                        OutlinedButton({ actions.onTurn(Math.toRadians(1.0), true) }, Modifier.weight(1f).height(44.dp), contentPadding = PaddingValues(horizontal = 2.dp)) { Text("Turn +1°", color = Color.White, maxLines = 1) }
                        OutlinedButton({ show3d = !show3d }, Modifier.weight(1f).height(44.dp)) { Text(if (show3d) "Close 3D" else "3D", color = Color.White, maxLines = 1) }
                    }
                    Text("%s × %s × %s".format(ft(b.sizeA), ft(b.sizeB), ft(b.heightM)), color = Color.White, fontSize = 13.sp, modifier = Modifier.testTag("boxSize"))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(actions.onUndo, big.weight(1f), enabled = b.canUndo, contentPadding = PaddingValues(horizontal = 4.dp)) { Text("Undo", color = Color.White, maxLines = 1) }
                        Button(actions.onSideHere, big.weight(1.6f), enabled = b.hit != null, colors = pri) { Text("Side here", fontSize = 17.sp, maxLines = 1) }
                        Button({ actions.onSave(); savedAt = state.revision; savedNote = true }, big.weight(1.2f), enabled = canSave, colors = sec) { Text("Save", maxLines = 1) }
                    }
                }
            }
        }
    }

    if (measureStep == com.owlacoustics.domain.simplecapture.HeightMeasure.Step.RESULT && measured != null) AlertDialog(
        onDismissRequest = { actions.onMeasureUse(false) },
        title = { Text("Measured ${ft(measured)}") },
        text = { Text("Use it as the wall height? Now it is ${ft(state.heightM)}.") },
        confirmButton = { TextButton({ actions.onMeasureUse(true) }) { Text("Use ${ft(measured)}") } },
        dismissButton = { TextButton({ actions.onMeasureUse(false) }) { Text("Keep ${ft(state.heightM)}") } },
    )
    if (askRestart) AlertDialog(
        onDismissRequest = { askRestart = false },
        title = { Text("Start again?") },
        text = { Text(if (state.kind == SimpleKind.BOX) "The box is cleared. Saved results stay." else "The traced walls are cleared. Saved results stay.") },
        confirmButton = { TextButton({ askRestart = false; show3d = false; actions.onRestart() }) { Text("Start again") } },
        dismissButton = { TextButton({ askRestart = false }) { Text("Keep it") } },
    )
    if (askLeave) AlertDialog(
        onDismissRequest = { askLeave = false },
        title = { Text("Leave without saving?") },
        text = { Text("What you made here is lost when you leave.") },
        confirmButton = { TextButton({ askLeave = false; actions.onClose() }) { Text("Leave") } },
        dismissButton = { TextButton({ askLeave = false }) { Text("Stay") } },
    )
    if (showHeight) {
        var typed by remember { mutableStateOf<Double?>(null) }
        AlertDialog(
            onDismissRequest = { showHeight = false },
            title = { Text("Wall height") },
            text = { HeightEditor(state.heightM, t?.arCeilingM ?: b?.arCeilingM, { typed = it }, { showHeight = false; actions.onMeasureStart() }, { showHeight = false; actions.onHeight(it) }) },
            confirmButton = { TextButton({ typed?.let(actions.onHeight); showHeight = false }, enabled = typed != null) { Text("Use it") } },
            dismissButton = { TextButton({ showHeight = false }) { Text("Cancel") } },
        )
    }
    if (showSettings) AlertDialog(
        onDismissRequest = { showSettings = false },
        title = { Text("Settings") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Row(Modifier.fillMaxWidth().height(48.dp).selectable(false, role = Role.Button) { showSettings = false; showHeight = true },
                    verticalAlignment = Alignment.CenterVertically) {
                    Text("Wall height: ${ft(state.heightM)}", Modifier.weight(1f)); Text("Change", color = MaterialTheme.colorScheme.primary)
                }
                Text("Sticky targeting: pulls the dot onto the line you're aiming near", style = MaterialTheme.typography.labelMedium)
                for (sv in Sticky.entries) Row(Modifier.fillMaxWidth().height(48.dp).selectable(state.sticky == sv, role = Role.RadioButton) { actions.onSticky(sv) },
                    verticalAlignment = Alignment.CenterVertically) { RadioButton(state.sticky == sv, null); Text(sv.label) }
                if (state.kind != SimpleKind.BOX) {
                    Text("Hidden corners", style = MaterialTheme.typography.labelMedium)
                    for (hv in HiddenHelp.entries) Row(Modifier.fillMaxWidth().height(48.dp).selectable(state.hidden == hv, role = Role.RadioButton) { actions.onHidden(hv) },
                        verticalAlignment = Alignment.CenterVertically) { RadioButton(state.hidden == hv, null); Text(hv.label) }
                    Row(Modifier.fillMaxWidth().height(56.dp).toggleable(state.squareWalls, role = Role.Switch) { actions.onSquare(it) },
                        verticalAlignment = Alignment.CenterVertically) {
                        Text("Square walls within 6° of the longest wall", Modifier.weight(1f))
                        Switch(state.squareWalls, null)
                    }
                }
            }
        },
        confirmButton = { TextButton({ showSettings = false }) { Text("Done") } },
    )
}

/** The wall height box's content: type it (1.8–6 m), measure it with the camera, or take ARCore's ceiling. */
@Composable
fun HeightEditor(now: Double, arCeiling: Double?, onTyped: (Double?) -> Unit, onMeasure: () -> Unit, onUseAr: (Double) -> Unit) {
    Column {
        Text("Floor to where the walls meet the ceiling. Now ${ft(now)}.", style = MaterialTheme.typography.bodySmall)
        FeetField("Height", "") { m, _ -> onTyped(m?.takeIf { it in 1.8..6.0 }) }
        TextButton(onMeasure) { Text("Measure it with the camera") }
        arCeiling?.let { ar -> TextButton({ onUseAr(ar) }) { Text("ARCore found the ceiling at ${ft(ar)}: use it") } }
    }
}

/** Handle index → side, for [SimpleActions.onDrag]. */
fun sideOf(i: Int): BoxRoom.Side? = if (i < 0) null else BoxRoom.Side.entries[i]

@Suppress("unused") private fun dist(a: Offset, b: Offset) = hypot(a.x - b.x, a.y - b.y)
