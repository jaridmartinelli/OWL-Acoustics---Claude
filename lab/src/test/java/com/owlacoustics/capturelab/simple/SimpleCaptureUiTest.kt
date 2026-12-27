package com.owlacoustics.capturelab.simple

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import com.owlacoustics.capturelab.live.CameraMats
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3
import com.owlacoustics.domain.simplecapture.AnchorMaker
import com.owlacoustics.domain.simplecapture.BoxController
import com.owlacoustics.domain.simplecapture.FrameInput
import com.owlacoustics.domain.simplecapture.HiddenHelp
import com.owlacoustics.domain.simplecapture.Level
import com.owlacoustics.domain.simplecapture.Mat4
import com.owlacoustics.domain.simplecapture.Sticky
import com.owlacoustics.domain.simplecapture.TraceController
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Methods 12–14's screen on a JVM (Robolectric, native graphics) with states made by the real capture code from a
 * made-up camera: what the person sees and can press at each step. Evidence level: BUILD-TESTED rendering and
 * controls; no camera, no ARCore, not a phone.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w400dp-h860dp-xhdpi")
class SimpleCaptureUiTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()

    private val floorY = -1.45
    private val proj = Mat4.perspective(68.0, 400.0 / 860.0, 0.05, 50.0)
    private var nextId = 1
    private val an = AnchorMaker { nextId++ }
    private val room = listOf(Vec2(-1.8, -3.0), Vec2(1.9, -3.0), Vec2(1.9, 1.0), Vec2(-1.8, 1.0))

    private fun frame(from: Vec3, to: Vec3, tracking: Boolean = true) = FrameInput(tracking, Mat4.lookAt(from, to), proj, floorY, cameraPos = from)
    private fun mats(from: Vec3, to: Vec3) = CameraMats(FloatArray(16) { Mat4.lookAt(from, to)[it].toFloat() }, FloatArray(16) { proj[it].toFloat() })

    private val eye = Vec3(0.0, 0.0, 0.5)
    // toward the far right corner, which the tests leave hidden
    private val look = Vec3(1.2, floorY, -2.6)
    private val boxEye = Vec3(0.0, 1.5, 4.5)
    private val boxLook = Vec3(0.0, floorY, -1.2)

    private fun trace(c: TraceController, i: Int, t0: Double, t1: Double, y: Double = floorY) {
        val a = room[i]; val b = room[(i + 1) % 4]
        for (k in 0..40) { val p = a + (b - a) * (t0 + (t1 - t0) * k / 40); c.frame(frame(eye, Vec3(p.x, y, p.y)), an) }
    }

    private var holder: MutableState<Triple<SimpleUiState, SimpleActions, CameraMats?>>? = null

    /** Shows a state; later calls in the same test change what is shown (setContent works once per test). */
    private fun show(s: SimpleUiState, a: SimpleActions = SimpleActions(), cam: CameraMats? = mats(eye, look)) {
        val h = holder
        if (h == null) {
            val m = mutableStateOf(Triple(s, a, cam)); holder = m
            rule.setContent { MaterialTheme { val (st, ac, cm) = m.value; SimpleCaptureUi(st, cm, ac) { Box(Modifier.fillMaxSize().background(Color(0xFF505050))) } } }
        } else h.value = Triple(s, a, cam)
        rule.waitForIdle()
    }

    private fun draw(): Bitmap {
        rule.waitForIdle()
        val view = rule.activity.window.decorView
        val bmp = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        rule.runOnUiThread { view.draw(android.graphics.Canvas(bmp)) }
        return bmp
    }

    private fun save(name: String): Bitmap {
        val bmp = draw()
        val dir = File("build/live-shape-stills"); dir.mkdirs()
        File(dir, "$name.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return bmp
    }

    /** Pixels near a colour, in the camera picture between the header and the buttons (the Done button is the wall colour). */
    private fun count(b: Bitmap, c: Int, tol: Int = 40): Int {
        var n = 0
        val r0 = (c shr 16) and 255; val g0 = (c shr 8) and 255; val b0 = c and 255
        for (y in (b.height * 0.18).toInt() until (b.height * 0.78).toInt() step 2) for (x in 0 until b.width step 2) {
            val p = b.getPixel(x, y)
            if (kotlin.math.abs(((p shr 16) and 255) - r0) < tol && kotlin.math.abs(((p shr 8) and 255) - g0) < tol && kotlin.math.abs((p and 255) - b0) < tol) n++
        }
        return n
    }

    private fun twoWallsAndAHiddenCorner(): TraceController {
        val c = TraceController(Level.FLOOR)
        trace(c, 0, 0.2, 0.7); c.done()
        trace(c, 1, 0.5, 0.8)
        return c
    }

    /** The state now, with the dot still on wall 2 where the trace left it (so no stray point is added). */
    private fun stateOf(c: TraceController, hidden: HiddenHelp = HiddenHelp.BOTH, rev: Int = 3): SimpleUiState {
        val v = c.frame(frame(eye, Vec3(1.9, floorY, 0.2)), an)
        return SimpleUiState(SimpleKind.FLOOR, trace = v, tracking = true, hidden = hidden, revision = rev)
    }

    @Test fun beforeTrackingSaysWhatToDoAndOffersNothingToSave() {
        val c = TraceController(Level.FLOOR)
        show(SimpleUiState(SimpleKind.FLOOR, trace = c.frame(FrameInput(false, null, null, null), an)), cam = null)
        rule.onNodeWithTag("hint").assertIsDisplayed()
        rule.onNodeWithText("Move the phone slowly", substring = true).assertIsDisplayed()
        rule.onNodeWithText("Done").assertIsNotEnabled()
        rule.onNodeWithText("Close room").assertIsNotEnabled()
        rule.onNodeWithText("Undo").assertIsNotEnabled()
        rule.onNodeWithText("Walls 8' 1", substring = true).assertIsDisplayed()
        save("12-floor-not-tracking")
    }

    @Test fun hiddenCornerOptionsDrawWhatTheySay() {
        val res = HashMap<HiddenHelp, Pair<Int, Int>>()
        for (h in HiddenHelp.entries) {
            show(stateOf(twoWallsAndAHiddenCorner(), h))
            val b = save("12-floor-hidden-${h.name.lowercase()}")
            res[h] = count(b, 0xFF6EC7) to count(b, 0xC6FF00, 60)
        }
        println("hidden-corner colour counts (ghost, wall): $res")
        assertTrue("ghost drawn with Both and Ghost: $res", res[HiddenHelp.BOTH]!!.first > 20 && res[HiddenHelp.GHOST]!!.first > 20)
        assertTrue("no ghost with Live 3D and Off: $res", res[HiddenHelp.LIVE_3D]!!.first < 5 && res[HiddenHelp.OFF]!!.first < 5)
        assertTrue("3D walls with Both and Live 3D: $res", res[HiddenHelp.BOTH]!!.second > 50 && res[HiddenHelp.LIVE_3D]!!.second > 50)
        assertTrue("no 3D walls with Ghost and Off: $res", res[HiddenHelp.GHOST]!!.second < 10 && res[HiddenHelp.OFF]!!.second < 10)
    }

    @Test fun tracingThenClosingThenSaving() {
        val c = twoWallsAndAHiddenCorner()
        var done = 0; var saved = 0; var closed = 0
        val acts = SimpleActions(onDone = { done++ }, onSave = { saved++ }, onCloseRoom = { closed++ })
        show(stateOf(c), acts)
        rule.onNodeWithText("Wall 2", substring = true).assertIsDisplayed()
        rule.onNodeWithText("Done").assertIsEnabled().performClick()
        assertEquals(1, done)
        rule.onNodeWithText("Close room").assertIsNotEnabled()
        c.done(); trace(c, 2, 0.1, 0.9); c.done(); trace(c, 3, 0.1, 0.9); c.done(); trace(c, 0, 0.0, 0.2)
        val st = stateOf(c, rev = 9)
        assertTrue("came back to the start: closed", st.trace!!.room.closed)
        show(st, acts)
        rule.onNodeWithText("Room closed: 4 walls", substring = true).assertIsDisplayed()
        save("12-floor-closed")
        rule.onNodeWithText("Done").assertIsNotEnabled()
        rule.onNodeWithText("Save").assertIsEnabled().performClick()
        assertEquals(1, saved)
        rule.onNodeWithText("3D").performClick()
        rule.onNodeWithTag("room3d").assertIsDisplayed()
        save("12-floor-3d")
    }

    @Test fun leavingWithUnsavedWallsAsksFirst() {
        var left = 0
        show(stateOf(twoWallsAndAHiddenCorner()), SimpleActions(onClose = { left++ }))
        rule.onNodeWithText("Close").performClick()
        rule.onNodeWithText("Leave without saving?").assertIsDisplayed()
        rule.onNodeWithText("Stay").performClick()
        assertEquals(0, left)
        rule.onNodeWithText("Close").performClick(); rule.onNodeWithText("Leave").performClick()
        assertEquals(1, left)
    }

    @Test fun restartAsksAndCanBeKept() {
        var restarted = 0
        show(stateOf(twoWallsAndAHiddenCorner()), SimpleActions(onRestart = { restarted++ }))
        rule.onNodeWithText("Restart").performClick()
        rule.onNodeWithText("Keep it").performClick(); assertEquals(0, restarted)
        rule.onNodeWithText("Restart").performClick(); rule.onNodeWithText("Start again").performClick(); assertEquals(1, restarted)
    }

    @Test fun settingsChangeStickyHiddenSquareAndHeight() {
        var sticky: Sticky? = null; var hidden: HiddenHelp? = null; var square: Boolean? = null; var measure = 0; val heights = ArrayList<Double>()
        show(stateOf(twoWallsAndAHiddenCorner()), SimpleActions(onSticky = { sticky = it }, onHidden = { hidden = it }, onSquare = { square = it },
            onMeasureStart = { measure++ }, onHeight = { heights += it }))
        rule.onNodeWithText("Settings").performClick()
        save("12-floor-settings")
        rule.onNodeWithText("Strong").performClick(); assertEquals(Sticky.STRONG, sticky)
        rule.onAllNodesWithText("Off")[0].performClick(); assertEquals(Sticky.OFF, sticky)
        rule.onNodeWithText("Ghost corner only").performClick(); assertEquals(HiddenHelp.GHOST, hidden)
        rule.onNodeWithText("Square walls", substring = true).performClick(); assertEquals(false, square)
        // the height box (a text field) keeps animating, so the test clock is stepped by hand from here
        rule.mainClock.autoAdvance = false
        rule.onNodeWithText("Change").performClick(); rule.mainClock.advanceTimeBy(600); rule.waitForIdle()
        rule.onNodeWithText("Measure it with the camera").press(); assertEquals(1, measure)
    }

    /** A press through the button's own click action (touches aren't delivered while the test clock is stepped by hand). */
    private fun androidx.compose.ui.test.SemanticsNodeInteraction.press() {
        performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.OnClick); rule.mainClock.advanceTimeBy(600); rule.waitForIdle()
    }

    @Test fun heightTypedInItsOwnBox() {
        val heights = ArrayList<Double>()
        show(stateOf(twoWallsAndAHiddenCorner()), SimpleActions(onHeight = { heights += it }))
        rule.mainClock.autoAdvance = false   // the text field's cursor animates for ever; step the test clock by hand
        rule.onNodeWithText("Height 8' 1", substring = true).performClick(); rule.mainClock.advanceTimeBy(600); rule.waitForIdle()
        rule.onNodeWithText("Use it").assertIsNotEnabled()
        rule.onNode(androidx.compose.ui.test.hasSetTextAction()).performTextInput("8 3"); rule.mainClock.advanceTimeBy(600); rule.waitForIdle()
        rule.onNodeWithText("Use it").assertIsEnabled().press(); rule.mainClock.advanceTimeBy(600); rule.waitForIdle()
        assertEquals(1, heights.size); assertEquals(8.25 * 0.3048, heights[0], 1e-6)
    }

    @Test fun measuringTheHeightOnScreen() {
        val c = TraceController(Level.CEILING)
        c.frame(frame(eye, look), an); c.measure.start()
        var marks = 0; var used: Boolean? = null
        val acts = SimpleActions(onMark = { marks++ }, onMeasureUse = { used = it })
        show(SimpleUiState(SimpleKind.CEILING, trace = c.frame(frame(eye, look), an), tracking = true), acts)
        rule.onNodeWithText("Measuring the height", substring = true).assertIsDisplayed()
        rule.onNodeWithText("Mark floor").performClick(); assertEquals(1, marks)
        c.mark(); c.frame(frame(eye, Vec3(1.2, floorY + 2.45, -2.6)), an); c.mark()
        show(SimpleUiState(SimpleKind.CEILING, trace = c.frame(frame(eye, look), an), tracking = true), acts)
        rule.onNodeWithText("Measured", substring = true).assertIsDisplayed()
        save("13-ceiling-measured")
        rule.onNodeWithText("Use 8'", substring = true).performClick(); assertEquals(true, used)
    }

    @Test fun ceilingTraceDrawsTheCeilingLine() {
        val c = TraceController(Level.CEILING)
        val top = floorY + c.heightM
        trace(c, 0, 0.2, 0.8, top); c.done(); trace(c, 1, 0.2, 0.6, top)
        val st = SimpleUiState(SimpleKind.CEILING, trace = c.frame(frame(eye, Vec3(1.9, top, -1.0)), an), tracking = true, hidden = HiddenHelp.OFF)
        show(st, cam = mats(eye, Vec3(0.0, top, -2.2)))
        val b = save("13-ceiling-tracing")
        assertTrue("ceiling line drawn", count(b, 0xFFD600) > 30)
    }

    // ---------- box ----------

    private fun boxState(): Pair<BoxController, SimpleUiState> {
        val c = BoxController()
        c.place(); c.frame(frame(boxEye, boxLook), an)
        return c to SimpleUiState(SimpleKind.BOX, box = c.frame(frame(boxEye, boxLook), an), tracking = true, revision = 4)
    }

    @Test fun boxPlaceThenHandlesDragAndTwist() {
        val c0 = BoxController()
        var placed = 0
        show(SimpleUiState(SimpleKind.BOX, box = c0.frame(frame(boxEye, boxLook), an), tracking = true), SimpleActions(onPlace = { placed++ }), mats(boxEye, boxLook))
        rule.onNodeWithText("Place box").assertIsEnabled().performClick(); assertEquals(1, placed)

        val (_, st) = boxState()
        val drags = ArrayList<Int>(); val turns = ArrayList<Double>()
        show(st, SimpleActions(onDrag = { i, _, _, _ -> drags += i }, onTurn = { r, _ -> turns += r }), mats(boxEye, boxLook))
        rule.onNodeWithText("Side here").assertIsEnabled()
        rule.onNodeWithTag("boxSize").assertIsDisplayed()
        save("14-box-placed")
        val node = rule.onNodeWithTag("simpleOverlay").fetchSemanticsNode()
        val sz = Size(node.size.width.toFloat(), node.size.height.toFloat())
        val spots = handleSpots(st.box, mats(boxEye, boxLook), sz)
        assertEquals("4 sides and the middle on screen: $spots", 5, spots.size)
        val (side, at) = spots.entries.first { it.key >= 0 && it.value.y in 200f..1500f }.toPair()
        rule.onNodeWithTag("simpleOverlay").performTouchInput { down(at); moveTo(at + Offset(0f, -120f)); moveTo(at + Offset(0f, -200f)); up() }
        assertTrue("dragging grabbed side $side: $drags", drags.isNotEmpty() && drags.all { it == side })
        // two fingers turned clockwise on screen turn the box the positive way
        rule.onNodeWithTag("simpleOverlay").performTouchInput {
            down(0, Offset(300f, 900f)); down(1, Offset(500f, 900f))
            moveTo(1, Offset(500f, 960f)); moveTo(1, Offset(495f, 1010f)); up(1); up(0)
        }
        assertTrue("twist turned: $turns", turns.isNotEmpty() && turns.sum() > 0)
        rule.onNodeWithText("Turn +1°").performClick()
        assertTrue(turns.last() > 0)
    }

    @Test @Config(qualifiers = "w320dp-h640dp-mdpi")
    fun narrowPhoneKeepsEveryButtonOnScreen() {
        // a 320 dp wide screen (method 11's header was cut off there once)
        show(stateOf(twoWallsAndAHiddenCorner()))
        for (t in listOf("Settings", "Restart", "Close", "Undo", "Done", "Close room", "3D")) rule.onNodeWithText(t).assertIsDisplayed()
        save("12-floor-320dp")
        val (_, st) = boxState()
        show(st, cam = mats(boxEye, boxLook))
        for (t in listOf("Turn −1°", "Turn +1°", "Undo", "Side here", "Save")) rule.onNodeWithText(t).assertIsDisplayed()
        save("14-box-320dp")
    }
}
