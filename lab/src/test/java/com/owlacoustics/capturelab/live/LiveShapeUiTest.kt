package com.owlacoustics.capturelab.live

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.activity.ComponentActivity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.livescan.LiveRoom
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Method 11's screen on a JVM (Robolectric, native graphics), with made-up rooms and a made-up camera: what the
 * person sees and can do at each step. Evidence level: BUILD-TESTED rendering and controls; no camera, no ARCore,
 * no depth model, not a phone.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w400dp-h860dp-xhdpi")
class LiveShapeUiTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()

    private val rect = listOf(Vec2(-1.8, -2.5), Vec2(2.4, -2.5), Vec2(2.4, 0.8), Vec2(-1.8, 0.8))
    private val closed = LiveRoom(-1.4, 1.05, rect, listOf(rect + rect.first()), true, 360, Vec2(0.0, -0.6), 4)
    private val partial = LiveRoom(-1.4, null, emptyList(), listOf(listOf(Vec2(-1.8, -1.2), Vec2(-1.8, -2.5), Vec2(2.4, -2.5), Vec2(2.4, -1.0))), false, 140, Vec2(0.0, -0.6), 3)

    /** A phone 1.4 m above the floor at the room's middle, looking toward −z (the far wall) and a little down. */
    private fun camera(lookY: Float = -0.35f): CameraMats {
        val view = FloatArray(16); val proj = FloatArray(16)
        android.opengl.Matrix.setLookAtM(view, 0, 0f, 0f, 0f, 0f, lookY, -1f, 0f, 1f, 0f)
        android.opengl.Matrix.perspectiveM(proj, 0, 68f, 400f / 860f, 0.05f, 50f)
        return CameraMats(view, proj)
    }

    private fun show(s: LiveUiState, a: LiveActions = LiveActions(), lookY: Float = -0.35f) = rule.setContent {
        MaterialTheme { LiveShapeUi(s, camera(lookY), a) { Box(Modifier.fillMaxSize().background(Color(0xFF505050))) } }
    }

    /** Draws the whole screen the way the phone would (captureToImage hangs under Robolectric). */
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

    /** Share of pixels close to each surface colour (blended over the grey picture), for the log and checks. */
    private fun shares(b: Bitmap): Map<String, Double> {
        var floor = 0; var wall = 0; var ceil = 0; var n = 0
        for (y in 0 until b.height step 2) for (x in 0 until b.width step 2) {
            val c = b.getPixel(x, y); val r = (c shr 16) and 255; val g = (c shr 8) and 255; val bl = c and 255
            n++
            when {
                bl > r + 25 && g > r + 15 -> floor++          // cyan tint
                g > bl + 25 && g >= r - 5 && r > bl + 10 -> wall++   // lime tint
                r > bl + 25 && g > bl + 25 && r >= g - 10 && (r - g) < 40 && g > bl + 25 -> ceil++  // yellow tint
            }
        }
        return mapOf("floor" to floor.toDouble() / n, "wall" to wall.toDouble() / n, "ceiling" to ceil.toDouble() / n)
    }

    @Test fun closedRoomDrawsAllThreeSurfacesAndCanBeSaved() {
        var saved: List<Vec2>? = null
        show(LiveUiState(room = closed, tracking = true, frames = 40, fps = 3.0, modelMs = 210), LiveActions(onSave = { saved = it }))
        rule.onNodeWithText("Room closed with 4 walls", substring = true).assertIsDisplayed()
        val sh = shares(save("closed"))
        println("closed room colour shares: $sh")
        assertTrue("floor visible", sh["floor"]!! > 0.03)
        assertTrue("walls visible", sh["wall"]!! > 0.05)
        rule.onNodeWithText("Save").assertIsEnabled().performClick()
        assertEquals(4, saved!!.size)
        rule.onNodeWithText("Saved.", substring = true).assertIsDisplayed()
    }

    @Test fun ceilingIsDrawnWhenLookingUp() {
        show(LiveUiState(room = closed, tracking = true), lookY = 0.45f)
        val sh = shares(save("looking-up"))
        println("looking up colour shares: $sh")
        assertTrue("ceiling visible", sh["ceiling"]!! > 0.03)
    }

    @Test fun openRoomCannotBeSavedAndSaysWhatToDo() {
        show(LiveUiState(room = partial, tracking = true))
        rule.onNodeWithText("of the way round", substring = true).assertIsDisplayed()
        rule.onNodeWithText("Save").assertIsNotEnabled()
        val sh = shares(save("partial"))
        println("partial room colour shares: $sh")
        assertTrue(sh["wall"]!! > 0.02)
    }

    @Test fun firstStepsTellThePersonWhatToDo() {
        var s by mutableStateOf(LiveUiState(tracking = false, trackingReason = "INSUFFICIENT_FEATURES"))
        rule.setContent { MaterialTheme { LiveShapeUi(s, null, LiveActions()) {} } }
        rule.onNodeWithText("Move the phone slowly", substring = true).assertIsDisplayed()
        rule.onNodeWithText("insufficient features", substring = true).assertIsDisplayed()
        s = LiveUiState(tracking = true); rule.waitForIdle()
        rule.onNodeWithText("Point the phone down at the floor", substring = true).assertIsDisplayed()
        rule.onNodeWithText("3D").assertIsNotEnabled()
        s = LiveUiState(tracking = true, room = LiveRoom(-1.4, null, emptyList(), emptyList(), false, 0, Vec2(0.0, 0.0), 0)); rule.waitForIdle()
        rule.onNodeWithText("Now look at a wall.").assertIsDisplayed()
    }

    @Test fun threeDOpensPausesAndClosesBackToTheSameCapture() {
        val pauses = ArrayList<Boolean>()
        show(LiveUiState(room = closed, tracking = true), LiveActions(onPause = { pauses += it }))
        rule.onNodeWithText("3D").performClick()
        rule.onNodeWithText("3D preview").assertIsDisplayed()
        rule.onNodeWithText("Preview · capture paused", substring = true).assertIsDisplayed()
        rule.onNodeWithTag("room3d").performTouchInput { swipeLeft() }   // turning the model must not crash or place anything
        val sh = shares(save("3d"))
        println("3D preview colour shares: $sh")
        assertTrue("3D model drawn", sh["floor"]!! + sh["wall"]!! > 0.02)
        rule.onNodeWithText("Close 3D").performClick()
        rule.onNodeWithText("3D preview").assertDoesNotExist()
        assertEquals(listOf(true, false), pauses)    // paused while open, back to running after
    }

    @Test fun restartAsksFirstAndKeepCancels() {
        var restarts = 0
        show(LiveUiState(room = closed, tracking = true), LiveActions(onRestart = { restarts++ }))
        rule.onNodeWithText("Restart").performClick()
        rule.onNodeWithText("Start the shape again?").assertIsDisplayed()
        rule.onNodeWithText("Keep it").performClick()
        assertEquals(0, restarts)
        rule.onNodeWithText("Restart").performClick()
        rule.onNodeWithText("Start again").performClick()
        assertEquals(1, restarts)
    }

    @Test fun holdShapeAndTestSwitches() {
        val pauses = ArrayList<Boolean>(); val modes = ArrayList<ShapeDepth>(); val squares = ArrayList<Boolean>()
        show(LiveUiState(room = closed, tracking = true), LiveActions(onPause = { pauses += it }, onDepthMode = { modes += it }, onSquare = { squares += it }))
        rule.onNodeWithText("Hold shape").performClick()
        assertEquals(listOf(true), pauses)
        rule.onNodeWithText("Test").performClick()
        rule.onNodeWithText("AI depth + floor only").performClick()
        rule.onNodeWithText("Done").performClick()
        assertEquals(listOf(ShapeDepth.AI_ONLY), modes)
        assertFalse(squares.isNotEmpty())
    }

    /** Dec 26: a drift seen on the phone can be traced from the run's log. */
    @Test fun shareLogIsInTheTestSwitches() {
        var shares = 0
        show(LiveUiState(room = closed, tracking = true), LiveActions(onShareLog = { shares++ }))
        rule.onNodeWithText("Test").performClick()
        rule.onNodeWithText("Share log").performClick()
        assertEquals(1, shares)
        rule.onNodeWithText("Test switches").assertDoesNotExist()
    }

    @Test fun leavingAnUnsavedShapeAsksFirst() {
        var closes = 0
        show(LiveUiState(room = closed, tracking = true, frames = 12), LiveActions(onClose = { closes++ }))
        rule.onNodeWithText("Close").performClick()
        rule.onNodeWithText("Leave without saving?").assertIsDisplayed()
        rule.onNodeWithText("Stay").performClick()
        assertEquals(0, closes)
        rule.onNodeWithText("Save").performClick()          // saved: closing no longer asks
        rule.onNodeWithText("Close").performClick()
        assertEquals(1, closes)
    }

    @Test fun leavingWithNothingFoundDoesNotAsk() {
        var closes = 0
        show(LiveUiState(tracking = true), LiveActions(onClose = { closes++ }))
        rule.onNodeWithText("Close").performClick()
        assertEquals(1, closes)
    }

    /** Found on the emulator walk: on a narrow screen Restart and Close were pushed off the header. */
    @Test @Config(qualifiers = "w320dp-h640dp-mdpi")
    fun headerButtonsStayOnANarrowScreen() {
        show(LiveUiState(room = closed, tracking = true, sessionError = null))
        for (t in listOf("Test", "Restart", "Close", "Hold shape", "3D", "Save")) rule.onNodeWithText(t).assertIsDisplayed()
    }

    @Test fun pausedStateOffersResume() {
        show(LiveUiState(room = closed, tracking = true, paused = true))
        rule.onNodeWithText("Resume").assertIsDisplayed()
        rule.onNodeWithText("Shape held", substring = true).assertIsDisplayed()
    }

    @Test fun missingDepthIsSaidPlainly() {
        show(LiveUiState(room = closed, tracking = true, aiAvailable = false, depthSupported = false))
        rule.onNodeWithText("AI depth model missing", substring = true).assertIsDisplayed()
        rule.onNodeWithText("ARCore depth not available", substring = true).assertIsDisplayed()
    }
}
