plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val appUrl = providers.gradleProperty("APP_URL")
    .orElse(providers.environmentVariable("APP_URL"))
    .orElse("https://arvlflix.vercel.app/tv?app=tv")

fun quoted(value: String) =
    "\"${value.replace("\\", "\\\\").replace("\"", "\\\"")}\""

android {
    namespace = "com.arvlflix.tvapp"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.arvlflix.tvapp"
        minSdk = 23
        targetSdk = 35
        versionCode = 11
        versionName = "1.10"
        buildConfigField("String", "APP_URL", quoted(appUrl.get().trim()))
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
