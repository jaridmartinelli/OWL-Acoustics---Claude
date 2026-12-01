package com.owlacoustics.capturelab

import ai.onnxruntime.OrtEnvironment

/**
 * ONNX Runtime environment with telemetry switched off (U-14). The telemetry sender and the internet permission are
 * also removed from the manifest, so this is a second lock, not the only one.
 */
object OrtEnv {
    val env: OrtEnvironment by lazy {
        OrtEnvironment.getEnvironment().also { e -> runCatching { e.setTelemetry(false) } }
    }
}
