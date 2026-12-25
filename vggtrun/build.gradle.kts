// Method 9's photo preparation and model runner, without Android, so the exact code the Capture Lab ships can be run
// on a computer with the real phone model (desktop ONNX Runtime has the same Java API as the Android build).
plugins {
    alias(libs.plugins.kotlin.jvm)
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

kotlin {
    compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) }
}

dependencies {
    implementation(project(":domain"))
    // The app brings ONNX Runtime for Android; here it is only needed to compile and to test.
    compileOnly(libs.onnxruntime.desktop)
    testImplementation(libs.onnxruntime.desktop)
    testImplementation(libs.junit)
}

// The real-model check needs ~9 GB; run it in its own JVM without Gradle alongside (see VggtRealModelCheck).
val writeTestClasspath by tasks.registering {
    dependsOn("testClasses")
    val out = layout.buildDirectory.file("test-classpath.txt")
    val cp = sourceSets["test"].runtimeClasspath
    outputs.file(out)
    doLast { out.get().asFile.writeText(cp.asPath) }
}
