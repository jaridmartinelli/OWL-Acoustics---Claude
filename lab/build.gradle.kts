import java.net.URI
import java.security.MessageDigest
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

// Depth Anything V2 Small (Apache-2.0), int8 ONNX export from onnx-community; downloaded at build time, not committed.
val modelUrl = "https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_quantized.onnx"
val modelSha256 = "fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d"
val modelDir = layout.buildDirectory.dir("generated/model-assets")

val fetchDepthModel by tasks.registering {
    val out = modelDir.map { it.file("depth_anything_v2_small_q8.onnx") }
    outputs.file(out)
    doLast {
        val f = out.get().asFile
        fun sha(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b).joinToString("") { "%02x".format(it) }
        if (f.exists() && sha(f.readBytes()) == modelSha256) return@doLast
        f.parentFile.mkdirs()
        val bytes = URI(modelUrl).toURL().openStream().use { it.readBytes() }
        check(sha(bytes) == modelSha256) { "Depth model checksum mismatch" }
        f.writeBytes(bytes)
    }
}

// Method 10C's 2-photo VGGT graph (27.5 MB; reads its weights from the imported vggt_w8.onnx.data). Not in git:
// made by tools/vggt_room/pack_shared.py and kept with the model files (private Hugging Face repo, U-13). Its path
// goes in local.properties as owl.pairGraph and is checked by SHA-256. Without it the app still builds and 10C says
// the 2-photo model is missing.
val pairGraphSha256 = "43126a8f92a734e1a948d81a32bb5c644821f5d1f5717011635cfa46d7301be8"
val pairDir = layout.buildDirectory.dir("generated/pair-assets")
val pairSrc: File? = Properties().run {
    rootProject.file("local.properties").takeIf { it.isFile }?.inputStream()?.use { load(it) }
    getProperty("owl.pairGraph")?.let { file(it) }
}
val copyPairGraph by tasks.registering {
    val out = pairDir.map { it.file("vggt/vggt_w8_pair.onnx") }
    val src = pairSrc
    inputs.property("src", src?.absolutePath ?: "")
    outputs.dir(pairDir)
    doLast {
        val f = out.get().asFile
        if (src == null) { f.delete(); logger.warn("owl.pairGraph not set: method 10C's 2-photo model is not in this build"); return@doLast }
        val bytes = src.readBytes()
        val sha = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
        check(sha == pairGraphSha256) { "$src is not the expected 2-photo graph (SHA-256 $sha)" }
        f.parentFile.mkdirs(); f.writeBytes(bytes)
    }
}

android {
    namespace = "com.owlacoustics.capturelab"
    compileSdk = 36

    defaultConfig {
        // Separate test app: never replaces or reads the main OWL app's data.
        applicationId = "com.owlacoustics.capturelab.dev"
        minSdk = 26
        targetSdk = 36
        versionCode = 16
        versionName = "0.5.3-lab"
        // -Powl.labIdSuffix=.live (GitHub Actions builds) installs beside the lab already on the phone instead of
        // replacing it: CI signs with its own debug key, so it could not install over a lab built elsewhere.
        providers.gradleProperty("owl.labIdSuffix").orNull?.let { applicationIdSuffix = it }
        manifestPlaceholders["labLabel"] = if (providers.gradleProperty("owl.labIdSuffix").isPresent) "OWL Lab Live" else "OWL Capture Lab (Dev)"
        // 64-bit ARM phones only (OnePlus Open is arm64); keeps the depth engine's native code from bloating the APK
        ndk { abiFilters += "arm64-v8a" }
    }
    // GitHub Actions builds ("OWL Lab Live") sign with this committed debug key, so each new build installs over the
    // last one instead of needing an uninstall. It is a debug key with Android's public default password; it signs
    // test builds only and proves nothing about who made them. Local builds keep the machine's own debug key.
    if (providers.gradleProperty("owl.labIdSuffix").isPresent) {
        signingConfigs.getByName("debug") {
            storeFile = file("ci-debug.keystore"); storePassword = "android"; keyAlias = "androiddebugkey"; keyPassword = "android"
        }
    }
    sourceSets["main"].assets.srcDir(modelDir)
    sourceSets["main"].assets.srcDir(pairDir)
    androidResources { noCompress += "onnx" }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { compose = true }
    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all {
            // Robolectric downloads android-all through the same Maven Central mirror as Gradle (E-001)
            it.systemProperty("robolectric.dependency.repo.url", "https://maven-central.storage-download.googleapis.com/maven2")
            it.systemProperty("robolectric.pixelCopyRenderMode", "hardware")
            it.maxHeapSize = "3g"
        }
    }
    lint { abortOnError = true }
}

kotlin {
    compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) }
}

tasks.named("preBuild") { dependsOn(fetchDepthModel, copyPairGraph) }

dependencies {
    implementation(project(":domain"))
    implementation(project(":vggtrun"))
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.material3)
    implementation(libs.camera.core)
    implementation(libs.camera.camera2)
    implementation(libs.camera.lifecycle)
    implementation(libs.camera.view)
    implementation(libs.arcore)
    implementation(libs.onnxruntime.android)
    implementation(libs.kotlinx.coroutines.android)
    debugImplementation(libs.compose.ui.test.manifest)

    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
}

// U-14: Capture Lab must have no network access and no ONNX Runtime telemetry. Fails the build if a library adds them back.
val mergedDebugManifest = layout.buildDirectory.file("intermediates/merged_manifests/debug/processDebugManifest/AndroidManifest.xml")
val verifyNoNetwork by tasks.registering {
    dependsOn("processDebugManifest")
    inputs.file(mergedDebugManifest)
    doLast {
        val text = mergedDebugManifest.get().asFile.readText()
        val bad = listOf("android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE", "TelemetryInitializer").filter { it in text }
        check(bad.isEmpty()) { "Capture Lab manifest must not contain $bad (U-14: no network, no telemetry)" }
    }
}
tasks.matching { it.name == "assembleDebug" }.configureEach { dependsOn(verifyNoNetwork) }
