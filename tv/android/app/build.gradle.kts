import java.net.URI

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

val webOrigin = providers.gradleProperty("WEB_BASE_URL")
    .orElse(providers.environmentVariable("WEB_BASE_URL"))
    .orElse("")
val backendOrigin = providers.gradleProperty("BACKEND_BASE_URL")
    .orElse(providers.environmentVariable("BACKEND_BASE_URL"))
    .orElse("")

fun quotedBuildConfig(value: String) =
    "\"${value.replace("\\", "\\\\").replace("\"", "\\\"")}\""

android {
    namespace = "com.arvlflix.tv"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.arvlflix.tv"
        minSdk = 23
        targetSdk = 28
        versionCode = 1
        versionName = "1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "WEB_BASE_URL", quotedBuildConfig(webOrigin.get()))
        buildConfigField("String", "BACKEND_BASE_URL", quotedBuildConfig(backendOrigin.get()))
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

}

tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    doFirst {
        listOf("WEB_BASE_URL" to webOrigin.get(), "BACKEND_BASE_URL" to backendOrigin.get())
            .forEach { (name, value) ->
                val uri = runCatching { URI(value) }.getOrNull()
                require(uri != null) { "$name must be a valid HTTPS origin" }
                require(uri.scheme == "https" && !uri.host.isNullOrBlank()) {
                    "$name must be configured as an HTTPS origin for release builds"
                }
                require(uri.host !in setOf("localhost", "127.0.0.1", "::1")) {
                    "$name must not point to localhost"
                }
            }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.10.00")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.navigation:navigation-compose:2.9.5")
    implementation("androidx.tv:tv-foundation:1.0.0")
    implementation("androidx.tv:tv-material:1.0.0")
    implementation("androidx.compose.material3:material3")

    implementation("com.squareup.retrofit2:retrofit:2.11.0")
    implementation("com.squareup.retrofit2:converter-kotlinx-serialization:2.11.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")

    implementation("androidx.media3:media3-exoplayer:1.8.0")
    implementation("androidx.media3:media3-ui:1.8.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("com.squareup.okhttp3:mockwebserver:4.12.0")
    testImplementation("com.squareup.okhttp3:okhttp-tls:4.12.0")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.2")

    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test:rules:1.7.0")
    androidTestImplementation("androidx.test:core:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
