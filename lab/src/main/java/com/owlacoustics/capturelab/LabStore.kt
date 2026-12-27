package com.owlacoustics.capturelab

import android.content.Context
import com.owlacoustics.domain.capturelab.Truth
import com.owlacoustics.domain.geometry.Vec2
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File

/** Methods under test. Numbers match the options discussed; method 3 (server) is paused. */
@Serializable
enum class Method(val title: String, val needsAr: Boolean, val summary: String) {
    AR_TRACE("1 · ARCore tracing", true, "Aim the crosshair at each floor corner; ARCore supplies real feet."),
    SPIN_EDGE("2 · Spin: floor-line", false, "Turn on the spot; the app finds the floor–wall line in each view. Model-free version (no learned layout model)."),
    AIM_TILT("4 · Aim + tilt", false, "Stand still, aim at each floor corner; distance comes from phone height and tilt."),
    AR_AUTO("5 · ARCore auto walls", true, "Pan across every wall; ARCore detects wall planes and the outline is built automatically."),
    SPIN_DEPTH("6 · Spin: AI depth", false, "Turn on the spot; an on-device depth model estimates wall distance, scaled by the floor."),
    TRACE("8 · Camera scan", false, "The app finds floor, walls and ceiling as you turn; a brush adds or takes away where it is wrong."),
    VGGT_SCAN("9 · VGGT scan", false, "Take 8 overlapping photos; 8-bit VGGT runs on the phone and the typed ceiling height sets real size."),
    LIVE_A("10A · ARCore live + VGGT", true, "ARCore's live planes as the mesh while you turn; 8 photos are taken automatically; VGGT measures the room after the turn; ARCore's own scale is shown as a cross-check."),
    LIVE_C("10C · VGGT builds the mesh", false, "Photos are taken automatically while you turn; VGGT runs on each new pair of photos and the wire mesh grows step by step; the room is measured after the circle closes."),
    LIVE_SHAPE("11 · Live shape", true, "Look around the room: ARCore tracking and depth plus the on-phone AI depth find the floor, walls and ceiling live, with no taps and no photos. Shape only; sizes are not checked."),
    LIVE_B("10B · Live mesh + VGGT", false, "Method 8's live mesh while you turn; 8 photos are taken automatically; VGGT measures the room after the turn."),
    FLOOR_TRACE("12 · Floor trace", true, "Slide the dot in the middle of the screen along where the walls meet the floor; Done at each turn. Corners come from where the traced walls cross, so they never have to be seen. Walls are built to the wall height (8' 1.2\" unless changed)."),
    CEILING_TRACE("13 · Ceiling trace", true, "The same along where the walls meet the ceiling, which furniture never hides. Plan size depends on the wall height being right: measure it or type it."),
    BOX_3D("14 · 3D box", true, "Drop a box on the floor and push each side out to its wall, by dragging its dot or aiming and tapping Side here."),
}

@Serializable
data class P(val x: Double, val y: Double) { fun v() = Vec2(x, y) }

@Serializable
data class LabResult(
    val id: String,
    val method: Method,
    val atMs: Long,
    val durationMs: Long,
    val taps: Int,
    val corners: List<P>,
    val eyeHeightM: Double? = null,
    val note: String = "",
    /** Wall height used by methods 12–14. */
    val heightM: Double? = null,
)

@Serializable
data class LabState(
    val eyeHeightM: Double? = null,
    val eyeHeightSource: String = "",
    val truth: Truth? = null,
    val truthText: String = "",
    val results: List<LabResult> = emptyList(),
)

/** App-private JSON store; written atomically. */
class LabStore(context: Context) {
    private val file = File(context.filesDir, "lab-state.json")
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }
    private val _state = MutableStateFlow(load())
    val state: StateFlow<LabState> = _state

    private fun load(): LabState = runCatching { json.decodeFromString(LabState.serializer(), file.readText()) }.getOrDefault(LabState())

    @Synchronized
    fun update(f: (LabState) -> LabState) {
        val next = f(_state.value)
        val tmp = File(file.parentFile, file.name + ".tmp")
        tmp.writeText(json.encodeToString(LabState.serializer(), next))
        tmp.renameTo(file)
        _state.value = next
    }

    fun addResult(r: LabResult) = update { it.copy(results = it.results + r) }
}
