package com.owlacoustics.capturelab.vggt

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextReplacement
import com.owlacoustics.domain.geometry.Polygons
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.vggtscan.RoomFinder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * JVM-rendered (Robolectric) checks of the method 9 result panel with made-up room results. Evidence level:
 * BUILD-TESTED rendering on a JVM host; not run on a phone. The model and the room finder are not involved.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w400dp-h860dp-xhdpi")
class RunResultUiTest {
    @get:Rule val rule = createComposeRule()

    private val u = 0.41                      // model units per metre
    private val ceiling = 8 * FT              // the screen's pre-filled ceiling height
    private val lShapeM = listOf(Vec2(0.0, 0.0), Vec2(6.0, 0.0), Vec2(6.0, 3.0), Vec2(4.0, 3.0), Vec2(4.0, 4.5), Vec2(0.0, 4.5))

    private fun result(outline: List<Vec2>?, ceilingFound: Boolean, directions: Int = 360) = RoomFinder.Result(
        floorFound = true, ceilingFound = ceilingFound, ceilingMinusFloor = if (ceilingFound) ceiling * u else null,
        cameraAboveFloor = 1.5 * u, lengthX = 6.0 * u, lengthY = 4.5 * u, axisAngle = 0.0,
        wallsX = 0.0 to 6.0 * u, wallsY = 0.0 to 4.5 * u, wallPoints = 50000,
        outline = outline?.map { it * u }, planPoints = FloatArray(400) { i -> ((i * 37) % 100) / 100f * (if (i % 2 == 0) 6f else 4.5f) * u.toFloat() },
        planCamera = Vec2(2.5 * u, 2.0 * u), outlineDirections = directions)

    private fun show(room: RoomFinder.Result, onSave: (List<Vec2>, String) -> Unit = { _, _ -> }) = rule.setContent {
        MaterialTheme { RunResult(Run(room, 6.0, 120.0, 3.0, 4100, 30.0, 38.5, null), Modifier.fillMaxSize(), onSave, {}, {}) }
    }

    @Test fun lShapeWithCeilingShowsSixWallsAndSavesThem() {
        var saved: List<Vec2>? = null
        show(result(lShapeM, ceilingFound = true)) { c, _ -> saved = c }
        rule.onNodeWithText("Outline: 6 walls", substring = true).assertIsDisplayed()
        rule.onNodeWithText("Room: 6 walls", substring = true).performScrollTo().assertIsDisplayed()
        rule.onNodeWithText("Save result").performScrollTo().performClick()
        val c = assertNotNullAnd(saved)
        assertEquals(6, c.size)
        assertEquals(Polygons.area(lShapeM), Polygons.area(c), 1e-6)   // typed 8' 0" equals the made-up ceiling
    }

    @Test fun noCeilingAsksForOneWallThenScales() {
        var saved: List<Vec2>? = null
        show(result(lShapeM, ceilingFound = false)) { c, _ -> saved = c }
        rule.onNodeWithText("No ceiling scale", substring = true).assertIsDisplayed()
        rule.onNode(hasSetTextAction() and hasText("Longest wall (tape)")).performScrollTo().performTextReplacement("19 8 1/4")
        rule.onNodeWithText("Room: 6 walls", substring = true).performScrollTo().assertIsDisplayed()
        rule.onNodeWithText("Save result").performScrollTo().performClick()
        val c = assertNotNullAnd(saved)
        val longest = c.indices.maxOf { c[it].distanceTo(c[(it + 1) % c.size]) }
        assertEquals((19 * 12 + 8.25) * 0.0254, longest, 1e-6)
    }

    @Test fun partialTurnFallsBackToRectangleAndSaysSo() {
        var saved: List<Vec2>? = null
        show(result(null, ceilingFound = true, directions = 208)) { c, _ -> saved = c }
        rule.onNodeWithText("Walls seen in 208 of 360 directions", substring = true).assertIsDisplayed()
        rule.onNodeWithText("Room: 4 walls", substring = true).performScrollTo().assertIsDisplayed()
        rule.onNodeWithText("Save result").performScrollTo().performClick()
        assertEquals(4, assertNotNullAnd(saved).size)
    }

    private fun <T> assertNotNullAnd(v: T?): T { assertNotNull(v); return v!! }
}
