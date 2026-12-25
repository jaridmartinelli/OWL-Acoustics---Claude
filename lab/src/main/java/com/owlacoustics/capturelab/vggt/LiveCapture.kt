package com.owlacoustics.capturelab.vggt

import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.Handler
import android.os.Looper
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.owlacoustics.domain.vggtscan.AutoCapture
import com.owlacoustics.vggtrun.VggtInput
import java.util.concurrent.Executors
import kotlin.math.cos
import kotlin.math.sin

/**
 * Live photo picking for the VGGT methods: every camera frame is offered with its heading and turning speed;
 * [AutoCapture] decides; chosen frames are turned upright, scaled and packed for the model off the main thread.
 * Compose reads [packed], [heading] and [turnRate] to draw the ring.
 */
class LiveCapture {
    val auto = AutoCapture()
    val images = FloatArray(VggtInput.SIZE)
    val focals = DoubleArray(VggtInput.FRAMES)
    val lensSources = Array(VggtInput.FRAMES) { "" }
    var packed by mutableIntStateOf(0); private set
    var heading by mutableDoubleStateOf(0.0); private set
    var turnRate by mutableDoubleStateOf(0.0); private set
    /** Set when a taken photo could not be prepared for the model (shown on the ring; New scan / Close). */
    var error by mutableStateOf<String?>(null); private set
    private val exec = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var generation = 0

    /** One live frame (any thread). [pack] runs on the worker and must fill slot [k]; it returns (focal, lens source). */
    fun offer(headingDeg: Double, turnDegPerSec: Double, pack: (k: Int) -> Pair<Double, String>?): Boolean {
        if (Looper.myLooper() == Looper.getMainLooper()) { heading = headingDeg; turnRate = turnDegPerSec }
        else main.post { heading = headingDeg; turnRate = turnDegPerSec }
        val (slot, gen) = take(headingDeg, turnDegPerSec) ?: return false
        exec.execute { deliver(slot, gen, runCatching { pack(slot) }) }
        return true
    }

    /** (slot, generation) when [AutoCapture] keeps this frame. */
    private fun take(headingDeg: Double, turnDegPerSec: Double): Pair<Int, Int>? = synchronized(auto) {
        if (auto.offer(headingDeg, turnDegPerSec)) (auto.taken.size - 1) to generation else null
    }

    private fun deliver(slot: Int, gen: Int, r: Result<Pair<Double, String>?>) = main.post {
        if (gen != generation) return@post
        val v = r.getOrNull()
        if (v != null) { focals[slot] = v.first; lensSources[slot] = v.second; packed++ }
        else error = "Photo ${slot + 1} could not be prepared" + (r.exceptionOrNull()?.let { ": " + (it.message ?: it.javaClass.simpleName) } ?: "") + "."
    }

    /**
     * Like [offer], for sources whose picture must be copied right away (e.g. ARCore's camera image, only valid
     * during its frame): when the frame is taken, [grab] runs at once on the calling thread with the photo's slot and
     * returns the packing work to run on the worker (or null to skip).
     */
    fun offerGrab(headingDeg: Double, turnDegPerSec: Double, grab: (k: Int) -> (() -> Pair<Double, String>?)?): Boolean {
        main.post { heading = headingDeg; turnRate = turnDegPerSec }
        val (slot, gen) = take(headingDeg, turnDegPerSec) ?: return false
        val work = runCatching { grab(slot) }.getOrNull()
        if (work == null) {                                    // picture not readable: the next steady frame retakes it
            synchronized(auto) { if (gen == generation && auto.taken.size == slot + 1) auto.dropLast() }
            return false
        }
        exec.execute { deliver(slot, gen, runCatching { work() }) }
        return true
    }

    fun reset() { synchronized(auto) { generation++; auto.reset() }; packed = 0; error = null }
    fun close() = exec.shutdown()

    /** Where one packed photo goes: [out] holds slots of [shape]'s frame size. */
    class Target(val out: FloatArray, val shape: VggtInput.Shape)

    companion object {
        /**
         * Turns a camera bitmap (sensor orientation, rotate clockwise by [rotationDeg] to see it upright) upright at
         * about twice the model's size and packs it into [images] slot [k]. [uprightFocal] is the focal length of
         * the full upright picture in its pixels. Returns the focal length in model pixels.
         */
        fun packBitmap(src: Bitmap, rotationDeg: Int, uprightFocal: Double, images: FloatArray, k: Int): Double =
            packBitmapTo(src, rotationDeg, uprightFocal, k, listOf(Target(images, VggtInput.FULL)))[0]

        /** As [packBitmap], into several model sizes from one upright picture; focal length in each size's pixels. */
        fun packBitmapTo(src: Bitmap, rotationDeg: Int, uprightFocal: Double, k: Int, targets: List<Target>): DoubleArray {
            val uh = if (rotationDeg % 180 == 0) src.height else src.width
            val s = minOf(1.0, 2.0 * targets.maxOf { it.shape.h } / uh)
            val m = Matrix().apply { postRotate(rotationDeg.toFloat()); postScale(s.toFloat(), s.toFloat()) }
            val up = Bitmap.createBitmap(src, 0, 0, src.width, src.height, m, true)
            try {
                val px = IntArray(up.width * up.height)
                up.getPixels(px, 0, up.width, 0, 0, up.width, up.height)
                return DoubleArray(targets.size) { i -> val t = targets[i]
                    VggtInput.packTo(px, up.width, up.height, uprightFocal * up.height / uh, t.out, k, t.shape.h, t.shape.w) }
            } finally { if (up !== src) up.recycle() }
        }
    }
}

/** Ring of the 8 photo directions (filled when taken), the live heading, and a one-line instruction. */
@Composable
fun CaptureRing(cap: LiveCapture, status: String, modifier: Modifier = Modifier, onRestart: (() -> Unit)? = null) {
    val n = VggtInput.FRAMES
    val first = cap.auto.taken.firstOrNull()
    Row(modifier.clip(RoundedCornerShape(12.dp)).background(Color(0xCC14181C)).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Canvas(Modifier.size(56.dp)) {
            val r = size.minDimension / 2 - 4
            val c = Offset(size.width / 2, size.height / 2)
            for (i in 0 until n) {
                val start = -90f + i * 360f / n - 360f / n / 2 + 2
                drawArc(if (i < cap.packed) Color(0xFFC6F432) else Color(0x55FFFFFF), start, 360f / n - 4, false,
                    topLeft = Offset(c.x - r, c.y - r), size = Size(2 * r, 2 * r), style = Stroke(7f))
            }
            if (first != null) {
                val rel = Math.toRadians(-(cap.heading - first) - 90.0)   // turning right moves the needle clockwise
                drawLine(Color.White, c, c + Offset((cos(rel) * (r - 8)).toFloat(), (sin(rel) * (r - 8)).toFloat()), 4f)
            }
        }
        Spacer(Modifier.width(8.dp))
        Column {
            val text = when {
                status.isNotEmpty() -> status
                cap.error != null -> cap.error!!
                cap.packed >= n -> "All 8 photos taken."
                cap.turnRate > cap.auto.maxTurnDegPerSec -> "Hold still a moment… (${cap.packed} of $n)"
                cap.packed == 0 -> "Hold still to start, then turn slowly on the spot."
                else -> "Turn slowly: photo ${cap.packed} of $n · next in %.0f°".format(cap.auto.toNext)
            }
            Text(text, color = Color.White, fontSize = 13.sp)
            Text("Keep the ceiling line in view.", color = Color(0xFFA9B4BA), fontSize = 11.sp)
            if (onRestart != null) TextButton(onRestart) { Text("Start again") }
        }
    }
}
