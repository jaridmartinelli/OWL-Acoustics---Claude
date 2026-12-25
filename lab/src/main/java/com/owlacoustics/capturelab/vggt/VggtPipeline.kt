package com.owlacoustics.capturelab.vggt

import android.content.Context
import com.owlacoustics.domain.vggtscan.RoomFinder
import com.owlacoustics.domain.vggtscan.VggtGeometry
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * One VGGT run on 8 packed photos, as every VGGT method in the lab does it: load the model, run it, build the 3D
 * points with the phone's lens values when known (E-014), find floor/ceiling/walls, save the run folder for checking.
 * [onStatus] is called on the main thread. Runs off the main thread.
 */
internal suspend fun runVggtPipeline(ctx: Context, images: FloatArray, focals: DoubleArray, lensSources: Array<String>,
                                     method: String, onStatus: (String) -> Unit): Run = withContext(Dispatchers.Default) {
    withContext(Dispatchers.Main) { onStatus("Loading model…") }
    val appVersion = runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull() ?: "?"
    val tB = batteryC(ctx)
    val t0 = System.nanoTime()
    VggtRunner.open(ctx).use { m ->
        val loadS = (System.nanoTime() - t0) / 1e9
        withContext(Dispatchers.Main) { onStatus("Running model on 8 photos (a few minutes)…") }
        val out = m.run(images)
        val tA = batteryC(ctx)
        val g0 = System.nanoTime()
        // the phone's own lens values when it reports them (VGGT misjudges tall images' field of view)
        val phoneLens = lensSources.all { it == "calibration" || it == "focal+sensor" || it == "arcore" }
        val lensUsed = if (phoneLens) "phone ${lensSources.first()} (f = %.0f px)".format(focals.average())
                       else "VGGT's own guess (phone lens unknown)"
        val input = VggtGeometry.toRoomInput(out.poseEnc, out.depth, out.conf, VggtRunner.FRAMES, VggtRunner.H, VggtRunner.W,
            if (phoneLens) focals.copyOf() else null)
        val room = RoomFinder.find(input)
        val geomS = (System.nanoTime() - g0) / 1e9
        val info = """{"app":"$appVersion","method":"$method","frames":${VggtRunner.FRAMES},"height":${VggtRunner.H},"width":${VggtRunner.W},""" +
            """"load_s":$loadS,"model_s":${out.seconds},"geometry_s":$geomS,"peak_native_mb":${out.peakNativeMb},""" +
            """"battery_c_before":${tB ?: "null"},"battery_c_after":${tA ?: "null"},""" +
            """"floor_found":${room.floorFound},"ceiling_found":${room.ceilingFound},""" +
            """"ceiling_minus_floor":${room.ceilingMinusFloor},"length_x":${room.lengthX},"length_y":${room.lengthY},""" +
            """"error":${room.error?.let { "\"" + it.replace("\"", "'") + "\"" } ?: "null"},""" +
            """"lens":"$lensUsed","focal_px":[${focals.joinToString(",") { "%.2f".format(it) }}],""" +
            """"device":"${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}","android":${android.os.Build.VERSION.SDK_INT}}"""
        val saved = runCatching {
            saveRun(File(ctx.getExternalFilesDir(null), "runs"), images, out, info,
                if (phoneLens) FloatArray(focals.size) { focals[it].toFloat() } else null)
        }.getOrNull()
        Run(room, loadS, out.seconds, geomS, out.peakNativeMb, tB, tA, saved, lensUsed, poseEnc = out.poseEnc)
    }
}
