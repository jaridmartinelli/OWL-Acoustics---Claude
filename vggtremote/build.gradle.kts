// Client for the OWL VGGT service (server/owl_vggt), for Capture Lab method 10D (U-15, U-16). JDK HttpURLConnection
// only (also on Android), no extra libraries. Not yet used by :lab: the lab APK stays without internet (U-14) until the
// owner decides how 10D gets its internet permission.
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
    testImplementation(project(":vggtrun"))
    testImplementation(libs.junit)
}
