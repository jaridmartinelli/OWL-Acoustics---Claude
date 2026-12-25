package com.owlacoustics.domain.vggtscan

import kotlin.math.abs

/**
 * Picks the photos for VGGT from a live camera while the person turns on the spot: one photo every [stepDeg] of turn
 * (360° / [frames] by default), taken only while the phone is nearly still so the photo is sharp. No taps.
 *
 * Feed every camera frame with its heading (degrees, from the phone's rotation sensor) and turning speed; [offer]
 * says whether to keep that frame. The turn is followed as a running total, so turning back a little or crossing
 * 0°/360° does not confuse it, and either direction works.
 */
class AutoCapture(val frames: Int = 8, val stepDeg: Double = 360.0 / frames, val maxTurnDegPerSec: Double = 15.0) {
    init { require(frames >= 2 && stepDeg > 0 && maxTurnDegPerSec > 0) }

    private var lastHeading: Double? = null
    /** Signed total turn since the first photo (degrees). */
    var turned = 0.0; private set
    private var direction = 0.0
    /** Headings (degrees, 0..360) of the photos taken so far. */
    val taken = ArrayList<Double>()
    val done get() = taken.size >= frames
    /** Turn still needed before the next photo (degrees, ≥ 0). */
    val toNext get() = if (taken.isEmpty() || done) 0.0 else maxOf(0.0, taken.size * stepDeg - abs(turned))

    /** True: keep this frame as the next photo. */
    fun offer(headingDeg: Double, turnDegPerSec: Double): Boolean {
        val h = ((headingDeg % 360) + 360) % 360
        lastHeading?.let { prev ->
            var d = h - prev
            if (d > 180) d -= 360
            if (d < -180) d += 360
            turned += d
        }
        lastHeading = h
        if (done) return false
        val steady = turnDegPerSec <= maxTurnDegPerSec
        if (taken.isEmpty()) {
            if (!steady) return false
            taken += h; turned = 0.0
            return true
        }
        // the direction is set by the first clear turn; photos are spaced along it
        if (direction == 0.0 && abs(turned) >= 10.0) direction = Math.signum(turned)
        val progress = if (direction == 0.0) 0.0 else turned * direction
        if (progress >= taken.size * stepDeg && steady) { taken += h; return true }
        return false
    }

    /** Covered fraction of a full turn, for the on-screen ring (0..1). */
    fun coverage(): Double = if (taken.isEmpty()) 0.0 else ((taken.size - 1) * stepDeg / 360.0 + stepDeg / 360.0).coerceAtMost(1.0)

    /**
     * Takes back the most recent photo (e.g. the camera picture for it could not be read); the next steady frame
     * at or past its direction takes it again.
     */
    fun dropLast() {
        if (taken.isEmpty()) return
        taken.removeAt(taken.size - 1)
        if (taken.isEmpty()) { turned = 0.0; direction = 0.0 }
    }

    fun reset() { lastHeading = null; turned = 0.0; direction = 0.0; taken.clear() }
}
