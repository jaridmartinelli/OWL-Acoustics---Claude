package com.owlacoustics.capturelab.vggt

import android.content.Context
import com.owlacoustics.vggtrun.ModelFiles
import java.io.File

/**
 * Method 10C's 2-photo VGGT graph. It is inside the app (assets/vggt, 27.5 MB) and reads its weights from the
 * imported vggt_w8.onnx.data, so it is copied next to that file before use. Nothing is downloaded.
 */
internal object PairModel {
    private const val ASSET = "vggt/" + ModelFiles.PAIR_GRAPH

    fun inApp(ctx: Context): Boolean = runCatching { ctx.assets.open(ASSET).close() }.isSuccess

    /** The graph next to the weights, copied and checked on first use; null when this build does not include it. */
    fun ensure(ctx: Context): File? {
        val dir = VggtRunner.modelDir(ctx)
        val f = File(dir, ModelFiles.PAIR_GRAPH)
        if (f.isFile && f.length() == ModelFiles.PAIR_GRAPH_BYTES) return f
        if (!inApp(ctx)) return null
        dir.mkdirs()
        val tmp = File(dir, f.name + ".copying")
        ctx.assets.open(ASSET).use { inp -> tmp.outputStream().use { inp.copyTo(it, 1 shl 20) } }
        check(ModelFiles.sha256(tmp) == ModelFiles.PAIR_GRAPH_SHA256) { tmp.delete(); "the 2-photo model inside the app is damaged" }
        check(tmp.renameTo(f)) { "could not save the 2-photo model" }
        return f
    }
}
