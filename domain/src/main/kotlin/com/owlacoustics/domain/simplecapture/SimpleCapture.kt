package com.owlacoustics.domain.simplecapture

import com.owlacoustics.domain.geometry.Vec2
import com.owlacoustics.domain.geometry.Vec3

/** What the screen hands the capture each ARCore frame. [view]/[proj] are column-major; null while not tracking. */
class FrameInput(
    val tracking: Boolean,
    val view: DoubleArray?,
    val proj: DoubleArray?,
    /** ARCore's floor height, when it has found the floor. */
    val floorY: Double?,
    /** ARCore's ceiling height, in the rare room where it finds the ceiling (plain ceilings give it nothing to see). */
    val ceilingPlaneY: Double? = null,
    /** Current poses of the anchors made through the newAnchor callback, by id. */
    val anchorPoses: Map<Int, Rigid> = emptyMap(),
    /** Where the dot's ray goes, in screen units (−1…1, y up): the screen centre, or where sticky targeting pulled it. */
    val aimNdc: Vec2 = Vec2(0.0, 0.0),
    val cameraPos: Vec3? = null,
)

/**
 * Makes an upright ARCore anchor at a world point (Pose.makeTranslation) and returns its id, or 0 when none could be
 * made (the points then stay in world coordinates). Until ARCore reports the new anchor's pose, it is taken to be
 * exactly where it was made.
 */
fun interface AnchorMaker { fun make(at: Vec3): Int }

/** Anchor poses: ARCore's latest, or where an anchor was made until ARCore reports it. */
class AnchorPoses {
    private var current: Map<Int, Rigid> = emptyMap()
    private val madeAt = HashMap<Int, Rigid>()
    fun update(p: Map<Int, Rigid>) { current = p }
    fun made(id: Int, at: Vec3) { if (id != 0) madeAt[id] = Rigid.translation(at) }
    operator fun get(id: Int): Rigid = current[id] ?: madeAt[id] ?: Rigid.IDENTITY
    fun clear() { madeAt.clear() }
}

/** Which line is traced: where walls meet the floor (12) or the ceiling (13). */
enum class Level { FLOOR, CEILING }

/** Help for corners that can't be seen (owner, Dec 27: "I want to test them all"). */
enum class HiddenHelp(val label: String, val ghost: Boolean, val live3d: Boolean) {
    BOTH("Ghost corner + live 3D", true, true),
    GHOST("Ghost corner only", true, false),
    LIVE_3D("Live 3D only", false, true),
    OFF("Off", false, false),
}

/** The ceiling height from two aims: a spot on the floor line, then straight up the same wall to the ceiling line. */
class HeightMeasure {
    enum class Step { IDLE, FLOOR, CEILING, RESULT }
    var step = Step.IDLE; private set
    var floorPoint: Vec3? = null; private set
    var result: Double? = null; private set
    var problem: String? = null; private set

    fun start() { step = Step.FLOOR; floorPoint = null; result = null; problem = null }
    fun cancel() { step = Step.IDLE; floorPoint = null; problem = null }
    fun finish() { step = Step.IDLE; floorPoint = null; result = null; problem = null }

    /** A Mark tap: [ray] is the dot's ray now, [floorY] the floor's height. */
    fun mark(ray: Ray?, floorY: Double?) {
        problem = null
        if (ray == null || floorY == null) { problem = "The floor isn't found yet."; return }
        when (step) {
            Step.FLOOR -> {
                val p = ray.hitLevel(floorY)
                if (p == null) problem = "Aim lower, at the floor line." else { floorPoint = p; step = Step.CEILING }
            }
            Step.CEILING -> {
                val fp = floorPoint ?: return
                val y = ray.heightAbove(plan(fp))
                val h = y?.minus(floorY)
                when {
                    h == null -> problem = "Aim up at the ceiling line straight above the spot you marked."
                    h < 1.8 || h > 6.0 -> problem = "That gives %.2f m. Aim at the ceiling line straight above the spot you marked.".format(h)
                    else -> { result = h; step = Step.RESULT }
                }
            }
            else -> {}
        }
    }
}

/**
 * Traced walls kept against ARCore anchors (owner, Dec 27: "if I have to move, the line stays pinned to where I
 * placed it"): each wall's points are stored relative to an anchor made where that wall's trace began, so when
 * ARCore corrects its map while the person walks, the wall moves with the room instead of drifting off it.
 */
class TraceSession {
    class Seg(val anchor: Int) { val local = ArrayList<Vec3>() }

    private val done = ArrayList<Seg>()
    private var cur: Seg? = null
    var closed = false; private set
    val poses = AnchorPoses()

    private fun pose(id: Int) = poses[id]
    private fun world(s: Seg): List<Vec2> { val p = pose(s.anchor); return s.local.map { plan(p.apply(it)) } }

    val wallsDone get() = done.size
    val tracing get() = cur?.local?.isNotEmpty() == true
    val isEmpty get() = done.isEmpty() && !tracing
    fun segments(): List<List<Vec2>> = (done + listOfNotNull(cur)).map { world(it) }
    fun firstPoint(): Vec2? = (done.firstOrNull() ?: cur)?.let { s -> s.local.firstOrNull()?.let { plan(pose(s.anchor).apply(it)) } }
    /** How far the wall being traced now runs, end to end. */
    fun currentSpan(): Double = cur?.let { s -> val w = world(s); if (w.size < 2) 0.0 else w.first().distanceTo(w.last()).coerceAtLeast(LineFit.fit(w)?.span ?: 0.0) } ?: 0.0

    /** Adds the dot's point; returns true when it just closed the room (back at the start after 2+ finished walls). */
    fun aim(p: Vec3?, anchors: AnchorMaker): Boolean {
        if (closed || p == null) return false
        val s = cur ?: Seg(anchors.make(p).also { poses.made(it, p) }).also { cur = it }
        val local = pose(s.anchor).inverse().apply(p)
        val last = s.local.lastOrNull()
        if (last != null && plan(last).distanceTo(plan(local)) < STEP_M) return false
        s.local += local
        if (nearStart(plan(p))) { finish(); return true }
        return false
    }

    private fun nearStart(p: Vec2): Boolean {
        val f = firstPoint() ?: return false
        return done.size >= 2 && currentSpan() >= 0.5 && p.distanceTo(f) <= CLOSE_RADIUS_M
    }

    /** Done: the line turns here. Returns false when the wall since the last Done is too short to count yet. */
    fun done(): Boolean {
        if (closed) return false
        val s = cur ?: return false
        if (currentSpan() < LineFit.MIN_SPAN_M) return false
        done += s; cur = null
        return true
    }

    /** Close now (also without coming all the way back). Needs 3 walls. */
    fun finish(): Boolean {
        if (closed) return true
        val s = cur
        val n = done.size + (if (s != null && currentSpan() >= LineFit.MIN_SPAN_M) 1 else 0)
        if (n < 3) return false
        if (s != null && currentSpan() >= LineFit.MIN_SPAN_M) done += s
        cur = null; closed = true
        return true
    }

    /** Undo: reopen a closed room, else drop the wall being traced, else the last finished wall. */
    fun undo() {
        when {
            closed -> { closed = false; done.removeLastOrNull() }
            tracing -> cur = null
            else -> done.removeLastOrNull()
        }
    }

    fun clear() { done.clear(); cur = null; closed = false; poses.clear() }

    companion object {
        const val STEP_M = 0.02
        const val CLOSE_RADIUS_M = 0.3
    }
}

/** Everything the trace screens draw and say, for one frame. */
class TraceView(
    val stage: Stage,
    val level: Level,
    val floorY: Double?,
    /** Height of the traced line (floor, or floor + wall height). */
    val lineY: Double?,
    val heightM: Double,
    /** Where the dot lands on the traced level now. */
    val hit: Vec3?,
    val room: TraceOutline.Result,
    /** The points traced so far, on the traced level, each wall's in order. */
    val traced: List<List<Vec2>>,
    val wallsDone: Int,
    val canDone: Boolean,
    val canUndo: Boolean,
    val canClose: Boolean,
    /** ARCore's own ceiling height when it found the ceiling, to compare. */
    val arCeilingM: Double?,
    val measure: HeightMeasure.Step,
    val measured: Double?,
    val measureProblem: String?,
    /** A Done tap that didn't count, and why. */
    val note: String?,
) {
    enum class Stage { NOT_TRACKING, NEED_FLOOR, AIM_AT_LINE, START, TRACING, CLOSED, MEASURE_FLOOR, MEASURE_CEILING, MEASURED }
}

/** Methods 12 and 13: the dot in the middle of the screen is slid along the floor or ceiling line; Done at each turn. */
class TraceController(val level: Level, var heightM: Double = OWNER_WALL_HEIGHT_M) {
    val session = TraceSession()
    var squareWalls = true
    val measure = HeightMeasure()
    private var lastRay: Ray? = null
    private var floorY: Double? = null
    private var note: String? = null
    private var view: TraceView? = null

    private fun settings() = TraceOutline.Settings(squareDeg = if (squareWalls) 6.0 else 0.0)

    fun lineY(floor: Double) = if (level == Level.FLOOR) floor else floor + heightM

    fun frame(f: FrameInput, anchors: AnchorMaker): TraceView {
        session.poses.update(f.anchorPoses)
        floorY = f.floorY ?: floorY
        val ray = if (f.tracking && f.view != null && f.proj != null) Ray.fromScreen(f.view, f.proj, f.aimNdc.x, f.aimNdc.y) else null
        lastRay = ray
        val fy = floorY
        val hit = if (ray != null && fy != null) ray.hitLevel(lineY(fy)) else null
        if (measure.step == HeightMeasure.Step.IDLE && hit != null) { if (session.aim(hit, anchors)) note = null }
        return build(f, hit)
    }

    private fun build(f: FrameInput, hit: Vec3?): TraceView {
        val fy = floorY
        val segs = session.segments()
        val room = TraceOutline.build(segs, session.closed, settings(), liveLast = session.tracing)
        val arCeil = if (f.ceilingPlaneY != null && fy != null) (f.ceilingPlaneY - fy).takeIf { it in 1.8..6.0 } else null
        val stage = when {
            measure.step == HeightMeasure.Step.FLOOR -> TraceView.Stage.MEASURE_FLOOR
            measure.step == HeightMeasure.Step.CEILING -> TraceView.Stage.MEASURE_CEILING
            measure.step == HeightMeasure.Step.RESULT -> TraceView.Stage.MEASURED
            session.closed -> TraceView.Stage.CLOSED
            !f.tracking -> TraceView.Stage.NOT_TRACKING
            fy == null -> TraceView.Stage.NEED_FLOOR
            hit == null -> TraceView.Stage.AIM_AT_LINE
            session.isEmpty -> TraceView.Stage.START
            else -> TraceView.Stage.TRACING
        }
        return TraceView(stage, level, fy, fy?.let { lineY(it) }, heightM, hit, room, segs, session.wallsDone,
            canDone = !session.closed && session.currentSpan() >= LineFit.MIN_SPAN_M,
            canUndo = !session.isEmpty || session.closed,
            canClose = !session.closed && session.wallsDone + (if (session.currentSpan() >= LineFit.MIN_SPAN_M) 1 else 0) >= 3,
            arCeilingM = arCeil, measure = measure.step, measured = measure.result, measureProblem = measure.problem, note = note,
        ).also { view = it }
    }

    fun done() { note = if (session.done()) null else "Slide the dot a little farther along this wall first." }
    fun close() { note = if (session.finish()) null else "Trace at least 3 walls to close the room." }
    fun undo() { session.undo(); note = null }
    fun restart() { session.clear(); note = null; measure.cancel() }
    fun mark() = measure.mark(lastRay, floorY)
}

/** Everything the box screen draws and says, for one frame. */
class BoxView(
    val stage: Stage,
    val floorY: Double?,
    val heightM: Double,
    val hit: Vec3?,
    /** The box in world plan coordinates (counter-clockwise), or empty before it is dropped. */
    val corners: List<Vec2>,
    /** Floor-level handle for each side, at the side's middle, in world plan coordinates. */
    val handles: Map<BoxRoom.Side, Vec2>,
    val centre: Vec2?,
    val sizeA: Double,
    val sizeB: Double,
    val canUndo: Boolean,
    val measure: HeightMeasure.Step,
    val measured: Double?,
    val measureProblem: String?,
    val arCeilingM: Double?,
) {
    enum class Stage { NOT_TRACKING, NEED_FLOOR, PLACE, ADJUST, MEASURE_FLOOR, MEASURE_CEILING, MEASURED }
}

/** Method 14 · 3D box: drop a box on the floor, then push each side out to its wall. */
class BoxController(var heightM: Double = OWNER_WALL_HEIGHT_M) {
    var box: BoxRoom? = null; private set
    private var anchor = 0
    private val history = ArrayList<BoxRoom?>()
    val measure = HeightMeasure()
    private val poses = AnchorPoses()
    private var floorY: Double? = null
    private var lastHit: Vec3? = null
    private var lastRay: Ray? = null
    private var view: DoubleArray? = null
    private var proj: DoubleArray? = null
    private var camera: Vec3? = null
    private var placeWanted = false

    private fun pose() = poses[anchor]
    private fun toLocal(p: Vec2) = plan(pose().inverse().apply(at(p, floorY ?: 0.0)))
    private fun toWorld(p: Vec2) = plan(pose().apply(at(p, 0.0)))

    fun frame(f: FrameInput, anchors: AnchorMaker): BoxView {
        poses.update(f.anchorPoses)
        floorY = f.floorY ?: floorY
        view = f.view; proj = f.proj; camera = f.cameraPos
        val ray = if (f.tracking && f.view != null && f.proj != null) Ray.fromScreen(f.view, f.proj, f.aimNdc.x, f.aimNdc.y) else null
        lastRay = ray
        val fy = floorY
        val hit = if (ray != null && fy != null) ray.hitLevel(fy) else null
        lastHit = hit
        if (placeWanted && hit != null) {
            placeWanted = false
            push()
            anchor = anchors.make(hit).also { poses.made(it, hit) }
            box = BoxRoom.dropped(toLocal(plan(hit)), camera?.let { toLocal(plan(it)) })
        }
        return build(f, hit)
    }

    private fun build(f: FrameInput, hit: Vec3?): BoxView {
        val b = box
        val fy = floorY
        val arCeil = if (f.ceilingPlaneY != null && fy != null) (f.ceilingPlaneY - fy).takeIf { it in 1.8..6.0 } else null
        val stage = when {
            measure.step == HeightMeasure.Step.FLOOR -> BoxView.Stage.MEASURE_FLOOR
            measure.step == HeightMeasure.Step.CEILING -> BoxView.Stage.MEASURE_CEILING
            measure.step == HeightMeasure.Step.RESULT -> BoxView.Stage.MEASURED
            !f.tracking -> BoxView.Stage.NOT_TRACKING
            fy == null -> BoxView.Stage.NEED_FLOOR
            b == null -> BoxView.Stage.PLACE
            else -> BoxView.Stage.ADJUST
        }
        return BoxView(stage, fy, heightM, hit, b?.corners()?.map { toWorld(it) } ?: emptyList(),
            b?.let { bx -> BoxRoom.Side.entries.associateWith { toWorld(bx.mid(it)) } } ?: emptyMap(),
            b?.let { toWorld(it.centre) }, b?.sizeA ?: 0.0, b?.sizeB ?: 0.0, history.isNotEmpty(),
            measure.step, measure.result, measure.problem, arCeil)
    }

    private fun push() { history += box; if (history.size > 200) history.removeAt(0) }

    fun place() { placeWanted = true }

    /** Moves the side the dot is beyond (or inside) to where the dot is. */
    fun sideHere(): Boolean {
        val b = box ?: return false; val h = lastHit ?: return false
        val p = toLocal(plan(h))
        push(); box = b.moveSideTo(b.sideFacing(p), p)
        return true
    }

    /** One step of a finger drag of a side's handle (or the middle handle when [side] is null) to a screen point. */
    fun drag(side: BoxRoom.Side?, ndcX: Double, ndcY: Double, first: Boolean): Boolean {
        val b = box ?: return false
        val v = view ?: return false; val pr = proj ?: return false; val fy = floorY ?: return false
        val p = Ray.fromScreen(v, pr, ndcX, ndcY)?.hitLevel(fy) ?: return false
        val l = toLocal(plan(p))
        if (first) push()
        box = if (side == null) b.movedTo(l) else b.moveSideTo(side, l)
        return true
    }

    fun turn(rad: Double, first: Boolean = true) { val b = box ?: return; if (first) push(); box = b.turned(rad) }

    fun undo() { if (history.isNotEmpty()) box = history.removeAt(history.size - 1) }
    fun restart() { push(); box = null; measure.cancel() }
    fun mark() = measure.mark(lastRay, floorY)
}
