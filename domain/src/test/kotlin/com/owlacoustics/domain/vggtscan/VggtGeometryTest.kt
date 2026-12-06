package com.owlacoustics.domain.vggtscan

import org.junit.Assert.assertEquals
import org.junit.Test

/** Reference numbers from VGGT's own Python code (pose_encoding_to_extri_intri + unproject) on a real run, frame 3. */
class VggtGeometryTest {
    private val pe = floatArrayOf(0.3013016879558563f, 0.23673200607299805f, 0.23009635508060455f, 0.15261991322040558f,
        -0.22040018439292908f, -0.1352446973323822f, 0.9522860050201416f, 0.6325599551200867f, 0.6354762315750122f)

    @Test fun intrinsicsMatchVggt() {
        val c = VggtGeometry.camera(pe, 0, 518, 392)
        assertEquals(595.960205078125, c.fx, 1e-3); assertEquals(791.4053955078125, c.fy, 1e-3)
        assertEquals(196.0, c.cx, 0.0); assertEquals(259.0, c.cy, 0.0)
    }

    @Test fun phoneFocalReplacesVggtGuess() {
        val c = VggtGeometry.cameraWithFocal(pe, 0, 518, 392, 598.2)
        assertEquals(598.2, c.fx, 0.0); assertEquals(598.2, c.fy, 0.0); assertEquals(196.0, c.cx, 0.0); assertEquals(259.0, c.cy, 0.0)
        // same rotation and position as VGGT's camera
        val v = VggtGeometry.camera(pe, 0, 518, 392)
        for (k in 0..2) assertEquals(v.centre()[k], c.centre()[k], 1e-12)
        // a point straight ahead does not depend on the focal length
        val p1 = VggtGeometry.unproject(c, 196, 259, 2.0); val p2 = VggtGeometry.unproject(v, 196, 259, 2.0)
        for (k in 0..2) assertEquals(p2[k], p1[k], 1e-9)
    }

    @Test fun unprojectMatchesVggt() {
        val c = VggtGeometry.camera(pe, 0, 518, 392)
        val a = VggtGeometry.unproject(c, 50, 100, 1.5172765254974365)
        val b = VggtGeometry.unproject(c, 300, 400, 0.9073350429534912)
        val ea = doubleArrayOf(0.08236738705991886, -0.17261194858919193, 1.5383390842056355)
        val eb = doubleArrayOf(0.15776953460834608, 0.1418390692793683, 0.6631124385378397)
        for (k in 0..2) { assertEquals(ea[k], a[k], 1e-5); assertEquals(eb[k], b[k], 1e-5) }
    }
}
