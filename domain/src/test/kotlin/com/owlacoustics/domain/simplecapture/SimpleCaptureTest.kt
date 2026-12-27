package com.owlacoustics.domain.simplecapture

import com.owlacoustics.domain.geometry.Polygons
import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * Methods 12–14 on simulated rooms. A simulated person stands inside the room, aims the screen's middle at points
 * along the floor (or ceiling) line with hand shake, walks around obstacles and taps Done at each turn; ARCore is
 * replaced by exact camera matrices, a known floor height and anchors whose poses can jump (ARCore correcting its
 * map). These show the geometry and the controls' logic are right. They say nothing about how steady the dot is in
 * a real hand, how well ARCore tracks on the owner's phone, or how sticky targeting behaves on a real picture.
 */
class SimpleCaptureTest {
    private val floorY = -1.5
    private val eye = 1.5   // phone above the floor
    private val proj = Mat4.perspective(65.0, 0.46, 0.05, 50.0)
    private val ft = 0.3048

    private fun rect(w: Double, d: Double) = listOf(Vec2(0.0, 0.0), Vec2(w, 0.0), Vec2(w, d), Vec2(0.0, d))

    /** World as ARCore reports it = [drift] applied to the real room. */
    private var drift = Rigid.IDENTITY
    private var nextId = 1
    private val anchorsReal = HashMap<Int, Rigid>()   // anchor id -> its real pose
    private fun maker(enabled: Boolean = true) = AnchorMaker { p ->
        if (!enabled) 0 else nextId++.also { anchorsReal[it] = compose(drift.inverse(), Rigid.translation(p)) }
    }
    private fun compose(a: Rigid, b: Rigid) = Rigid(Mat4.mul(a.m, b.m))
    private fun poses() = anchorsReal.mapValues { compose(drift, it.value) }

    /** A frame with the camera at real [from] looking at real [target]. */
    private fun frame(from: Vec3, target: Vec3, tracking: Boolean = true): FrameInput {
        val viewReal = Mat4.lookAt(from, target)
        val view = Mat4.mul(viewReal, drift.inverse().m)
        return FrameInput(tracking, view, proj, floorY + drift.m[13], null, poses(), Vec2(0.0, 0.0), drift.apply(from))
    }

    private fun lerp(a: Vec2, b: Vec2, t: Double) = a + (b - a) * t

    /**
     * Traces wall [i] of [room] (counter-clockwise) from fraction [t0] to [t1], standing [back] m inside the room.
     * [offset] (t) pushes the aimed line into the room (a dresser front); [shakeM] is hand shake on the floor.
     */
    private fun traceWall(c: TraceController, room: List<Vec2>, i: Int, t0: Double, t1: Double, rnd: Random, anchors: AnchorMaker,
                          y: Double = floorY, shakeM: Double = 0.012, back: Double = 1.3, offset: (Double) -> Double = { 0.0 }) {
        val a = room[i]; val b = room[(i + 1) % room.size]
        val inward = (b - a).normalized().perp()   // counter-clockwise room: left of the wall is inside
        val steps = ((t1 - t0) * a.distanceTo(b) / 0.03).toInt().coerceAtLeast(8)
        for (k in 0..steps) {
            val t = t0 + (t1 - t0) * k / steps
            val p = lerp(a, b, t) + inward * offset(t) + Vec2(rnd.nextDouble(-1.0, 1.0), rnd.nextDouble(-1.0, 1.0)) * shakeM
            val stand = lerp(a, b, t) + inward * back
            c.frame(frame(Vec3(stand.x, floorY + eye, stand.y), Vec3(p.x, y, p.y)), anchors)
        }
    }

    private fun assertCorners(truth: List<Vec2>, got: List<Vec2>, tolM: Double, what: String) {
        assertEquals("$what: corner count", truth.size, got.size)
        for (t in truth) {
            val d = got.minOf { it.distanceTo(t) }
            assertTrue("$what: corner $t found ${got.minBy { it.distanceTo(t) }} (%.1f cm off)".format(d * 100), d <= tolM)
        }
    }

    private fun wallLengths(p: List<Vec2>) = p.indices.map { p[it].distanceTo(p[(it + 1) % p.size]) }.sorted()

    // ---------- floor trace (12) ----------

    @Test fun rectangleTracedFromMidWallWithEveryCornerHidden() {
        val room = rect(12 * ft, 13 * ft)
        val c = TraceController(Level.FLOOR); val rnd = Random(1); val an = maker()
        // only the middle of each wall is seen (bed, furniture at the corners); start halfway along wall 0
        traceWall(c, room, 0, 0.5, 0.8, rnd, an); c.done()
        traceWall(c, room, 1, 0.2, 0.8, rnd, an); c.done()
        traceWall(c, room, 2, 0.25, 0.75, rnd, an); c.done()
        traceWall(c, room, 3, 0.2, 0.8, rnd, an); c.done()
        traceWall(c, room, 0, 0.2, 0.5, rnd, an)   // back onto the first wall: closes by itself
        val v = c.frame(frame(Vec3(2.0, floorY + eye, 1.5), Vec3(2.0, floorY, 0.0)), an)
        assertTrue("closed by coming back to the start", c.session.closed)
        assertEquals(TraceView.Stage.CLOSED, v.stage)
        assertCorners(room, v.room.corners, 0.025, "hidden corners")
    }

    @Test fun ownerRoomDresserInFrontOfOneWallAndTv() {
        // owner's room (videos Dec 26): TV on a dresser standing out ~0.5 m from one wall over about a third of it
        val room = rect(3.7, 4.0)
        val c = TraceController(Level.FLOOR); val rnd = Random(2); val an = maker()
        traceWall(c, room, 0, 0.1, 0.9, rnd, an); c.done()
        traceWall(c, room, 1, 0.05, 0.95, rnd, an, offset = { t -> if (t in 0.35..0.65) 0.5 else 0.0 }); c.done()
        traceWall(c, room, 2, 0.05, 0.95, rnd, an); c.done()
        traceWall(c, room, 3, 0.05, 0.95, rnd, an); c.done()
        traceWall(c, room, 0, 0.0, 0.2, rnd, an)
        assertTrue(c.session.closed)
        val v = c.frame(frame(Vec3(1.0, floorY + eye, 1.0), Vec3(1.0, floorY, 0.0)), an)
        assertCorners(room, v.room.corners, 0.03, "dresser in front of a wall")
    }

    @Test fun lShapeStartedAtACornerWithSquareWallsOff() {
        val room = listOf(Vec2(0.0, 0.0), Vec2(5.0, 0.0), Vec2(5.0, 2.5), Vec2(2.5, 2.5), Vec2(2.5, 4.0), Vec2(0.0, 4.0))
        val c = TraceController(Level.FLOOR).apply { squareWalls = false }; val rnd = Random(3); val an = maker()
        for (i in room.indices) { traceWall(c, room, i, if (i == 0) 0.0 else 0.1, 0.9, rnd, an, back = 0.9); c.done() }
        assertFalse("not closed yet: never came back onto the first wall", c.session.closed)
        c.close()
        assertTrue(c.session.closed)
        val v = c.frame(frame(Vec3(1.0, floorY + eye, 1.0), Vec3(1.0, floorY, 0.0)), an)
        assertCorners(room, v.room.corners, 0.03, "L shape")
    }

    @Test fun pinsStayPutWhenArcoreCorrectsItsMapWhileWalking() {
        fun run(withAnchors: Boolean): List<Double> {
            drift = Rigid.IDENTITY; anchorsReal.clear()
            val room = rect(3.6, 4.2)
            val c = TraceController(Level.FLOOR); val rnd = Random(4); val an = maker(withAnchors)
            traceWall(c, room, 0, 0.3, 0.8, rnd, an); c.done()
            traceWall(c, room, 1, 0.2, 0.8, rnd, an); c.done()
            // walking round the bed: ARCore shifts its whole map 12 cm and turns it 2°
            drift = Rigid.yaw(Math.toRadians(2.0), Vec3(0.12, 0.0, -0.08))
            traceWall(c, room, 2, 0.2, 0.8, rnd, an); c.done()
            traceWall(c, room, 3, 0.2, 0.8, rnd, an); c.done()
            traceWall(c, room, 0, 0.1, 0.3, rnd, an)
            val v = c.frame(frame(Vec3(1.0, floorY + eye, 1.0), Vec3(1.0, floorY, 0.0)), an)
            drift = Rigid.IDENTITY
            assertTrue(c.session.closed)
            return wallLengths(v.room.corners).zip(wallLengths(room)) { a, b -> abs(a - b) }
        }
        val anchored = run(true); val loose = run(false)
        assertTrue("anchored walls keep their lengths: errors $anchored", anchored.all { it < 0.03 })
        assertTrue("without anchors the map jump shows in the walls: errors $loose", loose.any { it > 0.05 })
    }

    @Test fun doneTooEarlyIsRefusedWithAReasonAndUndoDropsTheWall() {
        val room = rect(4.0, 4.0)
        val c = TraceController(Level.FLOOR); val rnd = Random(5); val an = maker()
        traceWall(c, room, 0, 0.40, 0.42, rnd, an, shakeM = 0.0)
        c.done()
        assertEquals(0, c.session.wallsDone)
        val v = c.frame(frame(Vec3(1.0, floorY + eye, 1.0), Vec3(1.7, floorY, 0.0)), an)
        assertNotNull(v.note)
        traceWall(c, room, 0, 0.42, 0.9, rnd, an); c.done()
        assertEquals(1, c.session.wallsDone)
        c.undo()
        assertEquals(0, c.session.wallsDone)
        assertTrue(c.session.isEmpty)
    }

    @Test fun ghostCornerShowsWhereAHiddenCornerIsBeforeItIsSeen() {
        val room = rect(4.0, 3.5)
        val c = TraceController(Level.FLOOR); val rnd = Random(6); val an = maker()
        traceWall(c, room, 0, 0.1, 0.6, rnd, an); c.done()
        traceWall(c, room, 1, 0.5, 0.8, rnd, an)   // corner 1 is behind the TV: never aimed at
        val v = c.frame(frame(Vec3(3.0, floorY + eye, 2.0), Vec3(4.0, floorY, 2.8)), an)
        assertFalse(v.room.closed)
        val g = v.room.ghostCorners
        assertEquals(1, g.size)
        assertTrue("ghost at the hidden corner: ${g[0]}", g[0].distanceTo(room[1]) < 0.03)
        traceWall(c, room, 1, 0.8, 0.9, rnd, an); c.done(); traceWall(c, room, 2, 0.2, 0.7, rnd, an); c.done()
        traceWall(c, room, 3, 0.3, 0.6, rnd, an)
        val v2 = c.frame(frame(Vec3(1.0, floorY + eye, 1.6), Vec3(0.0, floorY, 1.6)), an)
        assertEquals("corner behind + closing corner ahead: ${v2.room.ghostCorners}", 2, v2.room.ghostCorners.size)
        assertTrue(v2.room.ghostCorners.any { it.distanceTo(room[3]) < 0.03 })
        assertTrue("closing ghost where the first wall's line meets this one: ${v2.room.ghostCorners}", v2.room.ghostCorners.any { it.distanceTo(room[0]) < 0.03 })
    }

    @Test fun aimingAboveTheFloorLineGivesNoPointAndSaysWhy() {
        val c = TraceController(Level.FLOOR); val an = maker()
        val v = c.frame(frame(Vec3(1.0, floorY + eye, 1.0), Vec3(1.0, floorY + eye + 0.2, -3.0)), an)
        assertNull(v.hit)
        assertEquals(TraceView.Stage.AIM_AT_LINE, v.stage)
        // the floor seen once stays known when ARCore loses the plane for a moment
        val nf = c.frame(FrameInput(true, Mat4.lookAt(Vec3(0.0, 0.0, 0.0), Vec3(0.0, 1.0, -1.0)), proj, null), an)
        assertEquals(TraceView.Stage.AIM_AT_LINE, nf.stage)
        val c2 = TraceController(Level.FLOOR)
        assertEquals(TraceView.Stage.NEED_FLOOR, c2.frame(FrameInput(true, Mat4.lookAt(Vec3(0.0, 0.0, 0.0), Vec3(0.0, -1.0, -1.0)), proj, null), an).stage)
        assertEquals(TraceView.Stage.NOT_TRACKING, c2.frame(FrameInput(false, null, null, null), an).stage)
    }

    @Test fun jogInAWallTracedWithoutTheShortConnectingWall() {
        // wall 0 steps 0.3 m in halfway; the person traces both halves and taps Done between them
        val a = listOf(Vec2(0.0, 0.0), Vec2(2.0, 0.0)); val b = listOf(Vec2(2.2, 0.3), Vec2(4.0, 0.3))
        fun pts(p: List<Vec2>) = (0..40).map { p[0] + (p[1] - p[0]) * (it / 40.0) }
        val r = TraceOutline.build(listOf(pts(a), pts(b), pts(listOf(Vec2(4.0, 0.4), Vec2(4.0, 3.0))), pts(listOf(Vec2(3.8, 3.0), Vec2(0.2, 3.0))),
            pts(listOf(Vec2(0.0, 2.8), Vec2(0.0, 0.2)))), closed = true)
        assertTrue(r.closed)
        assertEquals("rectangle plus a step = 6 corners: ${r.corners}", 6, r.corners.size)
        assertTrue(r.corners.any { it.distanceTo(Vec2(2.1, 0.0)) < 0.01 } && r.corners.any { it.distanceTo(Vec2(2.1, 0.3)) < 0.01 })
    }

    @Test fun crossingOutlineIsReported() {
        fun seg(a: Vec2, b: Vec2) = (0..20).map { a + (b - a) * (it / 20.0) }
        // corners (0,0) (3,0) (0,3) (3,3) in that order: a bow tie
        val r = TraceOutline.build(listOf(seg(Vec2(0.5, 0.0), Vec2(2.5, 0.0)), seg(Vec2(2.5, 0.5), Vec2(0.5, 2.5)), seg(Vec2(0.5, 3.0), Vec2(2.5, 3.0)),
            seg(Vec2(2.5, 2.5), Vec2(0.5, 0.5))), closed = true, s = TraceOutline.Settings(squareDeg = 0.0))
        assertTrue(r.problems.toString(), r.problems.any { "crosses" in it })
    }

    // ---------- ceiling trace (13) ----------

    @Test fun ceilingTraceIsRightWhenTheHeightIsRightAndScalesWhenItIsNot() {
        val room = rect(3.7, 4.0)
        val ceil = floorY + 8.1 * ft
        fun run(height: Double): TraceView {
            drift = Rigid.IDENTITY
            val c = TraceController(Level.CEILING, heightM = height); val rnd = Random(7); val an = maker()
            traceWall(c, room, 0, 0.4, 0.8, rnd, an, y = ceil, back = 1.6); c.done()
            for (i in 1..3) { traceWall(c, room, i, 0.1, 0.9, rnd, an, y = ceil, back = 1.6); c.done() }
            traceWall(c, room, 0, 0.1, 0.4, rnd, an, y = ceil, back = 1.6)
            assertTrue(c.session.closed)
            return c.frame(frame(Vec3(1.0, floorY + eye, 1.0), Vec3(1.0, ceil, 0.0)), an)
        }
        assertCorners(room, run(8.1 * ft).room.corners, 0.03, "ceiling, right height")
        // typed 1 inch too high: the whole outline grows by (2.47+0.025-1.5)/(2.47-1.5) ≈ 2.6 %
        val off = run(8.1 * ft + 0.0254)
        val grow = Polygons.perimeter(off.room.corners) / Polygons.perimeter(room) - 1
        assertTrue("1 inch of height error grows the room by %.1f %%".format(grow * 100), grow in 0.02..0.035)
    }

    @Test fun ceilingHeightMeasuredByAimingAtTheFloorLineThenStraightUp() {
        val c = TraceController(Level.CEILING); val an = maker()
        val wallSpot = Vec3(2.0, floorY, 0.0); val ceilSpot = Vec3(2.0, floorY + 2.43, 0.0)
        c.frame(frame(Vec3(1.5, floorY + eye, 2.0), wallSpot), an)
        c.measure.start(); c.frame(frame(Vec3(1.5, floorY + eye, 2.0), wallSpot), an); c.mark()
        assertEquals(HeightMeasure.Step.CEILING, c.measure.step)
        // walked a little and aimed 1.5 cm to the side of straight up: still within 1 cm
        c.frame(frame(Vec3(1.2, floorY + eye, 2.3), ceilSpot + Vec3(0.015, 0.0, 0.0)), an); c.mark()
        assertEquals(HeightMeasure.Step.RESULT, c.measure.step)
        assertEquals(2.43, c.measure.result!!, 0.01)
        assertTrue("no tracing while measuring", c.session.isEmpty)
    }

    // ---------- 3D box (14) ----------

    @Test fun boxPushedToFourWallsWithTheDot() {
        val room = rect(3.7, 4.2)
        val c = BoxController(); val an = maker()
        val stand = Vec3(1.8, floorY + eye, 3.0)
        assertEquals(BoxView.Stage.PLACE, c.frame(frame(stand, Vec3(1.8, floorY, 1.8)), an).stage)
        c.place(); c.frame(frame(stand, Vec3(1.8, floorY, 1.8)), an)
        assertNotNull(c.box)
        // the box starts square to the view; the room is square to it here
        for (p in listOf(Vec2(1.0, 0.0), Vec2(3.7, 1.0), Vec2(2.0, 4.2), Vec2(0.0, 3.0))) {
            c.frame(frame(stand, Vec3(p.x, floorY, p.y)), an); assertTrue(c.sideHere())
        }
        val v = c.frame(frame(stand, Vec3(1.8, floorY, 1.8)), an)
        assertCorners(room, v.corners, 0.01, "box")
        assertEquals(3.7, minOf(v.sizeA, v.sizeB), 0.01)
    }

    @Test fun boxTurnedToARoomThatIsNotSquareToTheViewAndUndo() {
        val turn = Math.toRadians(4.0)
        val room = rect(3.5, 4.0).map { it.rotated(turn) }
        val c = BoxController(); val an = maker()
        val stand = Vec3(1.5, floorY + eye, 2.5)
        c.place(); c.frame(frame(stand, Vec3(1.5, floorY, 1.5)), an)
        val mids = room.indices.map { (room[it] + room[(it + 1) % 4]) / 2.0 }
        fun push() { for (m in mids) { c.frame(frame(stand, Vec3(m.x, floorY, m.y)), an); c.sideHere() } }
        push()
        val before = c.frame(frame(stand, Vec3(1.5, floorY, 1.5)), an).corners
        assertTrue("4° off: corners miss", room.any { t -> before.minOf { it.distanceTo(t) } > 0.1 })
        c.turn(turn); push()
        assertCorners(room, c.frame(frame(stand, Vec3(1.5, floorY, 1.5)), an).corners, 0.01, "box turned")
        val sizes = c.box!!.let { it.sizeA to it.sizeB }
        c.turn(0.3); c.undo()
        assertEquals(sizes, c.box!!.let { it.sizeA to it.sizeB })
    }

    @Test fun boxSideDraggedWithAFingerToAWallAndNeverInsideOut() {
        val c = BoxController(); val an = maker()
        val from = Vec3(2.0, floorY + eye, 3.0); val look = Vec3(2.0, floorY, 0.5)
        c.place(); c.frame(frame(from, look), an)
        val b0 = c.box!!
        // where the finger is: the floor point (2.0, -0.3) seen on screen
        val vp = Mat4.mul(proj, Mat4.lookAt(from, look))
        val q = Mat4.apply(vp, 2.0, floorY, -0.3, 1.0)
        val side = b0.sideFacing(Vec2(2.0, -0.3) - Vec2(look.x, look.z))   // the box is kept relative to where it was dropped
        assertTrue(c.drag(side, q[0] / q[3], q[1] / q[3], first = true))
        val v = c.frame(frame(from, look), an)
        assertEquals(-0.3, v.handles.getValue(side).y, 0.01)
        // dragging a side through the opposite one stops at the smallest box
        val far = Mat4.apply(vp, 2.0, floorY, 2.9, 1.0)
        c.drag(side, far[0] / far[3], far[1] / far[3], first = false)
        assertTrue(minOf(c.box!!.sizeA, c.box!!.sizeB) >= BoxRoom.MIN_SIZE_M - 1e-9)
    }

    // ---------- sticky targeting ----------

    private fun picture(edgeRow: Int, noise: Int, rnd: Random, w: Int = 480, h: Int = 640): (Int, Int) -> Int? {
        val img = Array(h) { y -> IntArray(w) { (if (y < edgeRow) 196 else 72) + rnd.nextInt(-noise, noise + 1) } }
        return { x, y -> if (x in 0 until w && y in 0 until h) img[y][x] else null }
    }

    @Test fun stickyPullsTheDotOntoTheBoundaryByLevel() {
        val pic = picture(300, 10, Random(8))
        assertNull(EdgeSnap.find(pic, 240.0, 312.0, 0.0, 1.0, 480, Sticky.OFF))
        val n = EdgeSnap.find(pic, 240.0, 312.0, 0.0, 1.0, 480, Sticky.NORMAL)
        assertNotNull(n); assertEquals(300.0, n!!.y, 1.5)
        // 34 px off: beyond Normal's reach (17 px on a 480 px side), within Strong's (43 px)
        assertNull(EdgeSnap.find(pic, 240.0, 334.0, 0.0, 1.0, 480, Sticky.NORMAL))
        assertEquals(300.0, EdgeSnap.find(pic, 240.0, 334.0, 0.0, 1.0, 480, Sticky.STRONG)!!.y, 1.5)
        // a plain wall with no boundary nearby: no pull, the dot stays where it is
        val plain: (Int, Int) -> Int? = { x, y -> if (x in 0 until 480 && y in 0 until 640) 180 + ((x * 7 + y * 13) % 5) else null }
        assertNull(EdgeSnap.find(plain, 240.0, 312.0, 0.0, 1.0, 480, Sticky.STRONG))
    }

    @Test fun stickyChoosesTheNearerOfTwoEqualEdges() {
        // baseboard: wall 196 | baseboard 120 from row 280 | floor 44 from row 310
        val pic: (Int, Int) -> Int? = { x, y -> if (x !in 0 until 480 || y !in 0 until 640) null else if (y < 280) 196 else if (y < 310) 120 else 44 }
        assertEquals(310.0, EdgeSnap.find(pic, 240.0, 305.0, 0.0, 1.0, 480, Sticky.STRONG)!!.y, 1.5)
        assertEquals(280.0, EdgeSnap.find(pic, 240.0, 284.0, 0.0, 1.0, 480, Sticky.STRONG)!!.y, 1.5)
    }

    // ---------- small parts ----------

    @Test fun rayAndMatrixHelpersAgreeWithEachOther() {
        val view = Mat4.lookAt(Vec3(1.0, 0.0, 2.0), Vec3(1.5, -1.5, 0.0))
        val r = Ray.fromScreen(view, proj, 0.0, 0.0)!!
        val h = r.hitLevel(-1.5)!!
        assertEquals(1.5, h.x, 1e-6); assertEquals(0.0, h.z, 1e-6)
        val inv = Mat4.invert(view)!!
        val id = Mat4.mul(view, inv)
        for (i in 0..15) assertEquals(if (i % 5 == 0) 1.0 else 0.0, id[i], 1e-9)
        val rg = Rigid.yaw(0.7, Vec3(1.0, 2.0, 3.0))
        val p = Vec3(0.3, -0.2, 5.0)
        val back = rg.inverse().apply(rg.apply(p))
        assertEquals(0.0, back.distanceTo(p), 1e-9)
        assertNull("too flat to trust", Ray(Vec3(0.0, 0.0, 0.0), Vec3(1.0, -0.01, 0.0).normalized()).hitLevel(-1.5))
        assertEquals(2.0, Ray(Vec3(0.0, 0.0, 0.0), Vec3(1.0, 1.0, 0.0).normalized()).heightAbove(Vec2(2.0, 0.0))!!, 1e-9)
    }

    @Test fun boxSidesAndMoves() {
        val b = BoxRoom(Vec2(0.0, 0.0), 0.0, 1.0, 1.5)
        assertEquals(BoxRoom.Side.A_PLUS, b.sideFacing(Vec2(2.0, 0.5)))
        assertEquals(BoxRoom.Side.B_MINUS, b.sideFacing(Vec2(0.5, -3.0)))
        val m = b.moveSideTo(BoxRoom.Side.A_PLUS, Vec2(2.0, 9.0))
        assertEquals(1.5, m.halfA, 1e-9); assertEquals(0.5, m.centre.x, 1e-9)
        assertEquals(-1.0, m.mid(BoxRoom.Side.A_MINUS).x, 1e-9)
        assertTrue(Polygons.signedArea(b.corners()) > 0)
        assertEquals(4, BoxRoom.dropped(Vec2(1.0, 1.0), Vec2(1.0, 3.0)).corners().size)
        // dropped square to a person looking toward −z: its +B side faces away (−z)
        val d = BoxRoom.dropped(Vec2(1.0, 1.0), Vec2(1.0, 3.0))
        assertEquals(-1.0, d.normal(BoxRoom.Side.B_PLUS).y, 1e-9)
        assertEquals(cos(0.0), 1.0, 0.0); assertEquals(sin(0.0), 0.0, 0.0)
    }
}
