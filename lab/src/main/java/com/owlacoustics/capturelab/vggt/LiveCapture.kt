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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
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
    private val exec = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var generation = 0

    /** Main thread: one live frame. [pack] runs on the worker and must fill slot [k]; it returns (focal, lens source). */
    fun offer(headingDeg: Double, turnDegPerSec: Double, pack: (k: Int) -> Pair<Double, String>?): Boolean {
        heading = headingDeg; turnRate = turnDegPerSec
        if (!auto.offer(headingDeg, turnDegPerSec)) return false
        val slot = auto.taken.size - 1
        val gen = generation
        exec.execute {
            val r = runCatching { pack(slot) }.getOrNull()
            main.post {
                if (gen != generation) return@post
                if (r != null) { focals[slot] = r.first; lensSources[slot] = r.second; packed++ }
            }
        }
        return true
    }

    fun reset() { generation++; auto.reset(); packed = 0 }
    fun close() = exec.shutdown()

    companion object {
        /**
         * Turns a camera bitmap (sensor orientation, rotate clockwise by [rotationDeg] to see it upright) upright at
         * about twice the model's size and packs it into [images] slot [k]. [uprightFocal] is the focal length of
         * the full upright picture in its pixels. Returns the focal length in model pixels.
         */
        fun packBitmap(src: Bitmap, rotationDeg: Int, uprightFocal: Double, images: FloatArray, k: Int): Double {
            val uh = if (rotationDeg % 180 == 0) src.height else src.width
            val s = minOf(1.0, 2.0 * VggtInput.H / uh)
            val m = Matrix().apply { postRotate(rotationDeg.toFloat()); postScale(s.toFloat(), s.toFloat()) }
            val up = Bitmap.createBitmap(src, 0, 0, src.width, src.height, m, true)
            try {
                val px = IntArray(up.width * up.height)
                up.getPixels(px, 0, up.width, 0, 0, up.width, up.height)
                return VggtInput.pack(px, up.width, up.height, uprightFocal * up.height / uh, images, k)
            } finally { if (up !== src) up.recycle() }
        }
    }
}

/** Ring of the 8 photo directions (filled when taken), the live heading, and a one-line instruction. */
@Composable
fun CaptureRing(cap: LiveCapture, status: String, modifier: Modifier = Modifier) {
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
                cap.packed >= n -> "All 8 photos taken."
                cap.turnRate > cap.auto.maxTurnDegPerSec -> "Hold still a moment… (${cap.packed} of $n)"
                cap.packed == 0 -> "Hold still to start, then turn slowly on the spot."
                else -> "Turn slowly: photo ${cap.packed} of $n · next in %.0f°".format(cap.auto.toNext)
            }
            Text(text, color = Color.White, fontSize = 13.sp)
            Text("Keep the ceiling line in view.", color = Color(0xFFA9B4BA), fontSize = 11.sp)
        }
    }
}
