# ArvlFlix Google TV / Android TV installation

The native TV client lives in `tv/android/`. It is a personal-installation build, not a Play Store release. It calls the hosted Next.js API for catalogs and the separate streaming backend for torrent video and sports HLS.

## Requirements

- JDK 17
- Android SDK Platform 36 and Android Build Tools installed through Android Studio's SDK Manager
- A Google TV / Android TV emulator or device for installation
- Reachable HTTPS origins for both the hosted web app and streaming backend

The Gradle wrapper downloads Gradle 8.13 on its first run. The app deliberately has no localhost defaults: missing, malformed, non-HTTPS, or localhost origins show a connection error, and release builds reject non-HTTPS origins.

## Configure and build a debug APK

From PowerShell:

```powershell
Set-Location tv\android
$env:WEB_BASE_URL = 'https://your-web-origin.example'
$env:BACKEND_BASE_URL = 'https://your-streaming-backend.example'
.\gradlew.bat testDebugUnitTest
.\gradlew.bat assembleDebug
```

The APK is written to:

```text
tv\android\app\build\outputs\apk\debug\app-debug.apk
```

Alternatively, pass `-PWEB_BASE_URL=https://... -PBACKEND_BASE_URL=https://...` to each Gradle invocation. Do not put credentials in these public origin values. The app needs the web origin for catalog/search/detail APIs and the backend origin for `/api/stream`, `/api/status`, `/api/video`, torrent subtitles, and sports routes.

Release builds also require HTTPS origins:

```powershell
.\gradlew.bat assembleRelease -PWEB_BASE_URL=https://your-web-origin.example -PBACKEND_BASE_URL=https://your-streaming-backend.example
```

Release signing is not configured in this personal-installation project. Use the debug APK for sideloading unless you configure your own signing credentials outside the repository.

## Install on an emulator or device

Start an Android TV emulator in Android Studio's Device Manager, or enable Developer options and USB/network debugging on the TV. Then install with ADB:

```powershell
adb devices
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

For network debugging, pair/connect to the TV using its IP address and the pairing flow shown in Developer options before running `adb install`. The ArvlFlix entry should appear in the TV launcher. Use the directional pad, center/select, and Back buttons to browse.

## Validation matrix

| Target | OS / API | Install and remote navigation | Playback |
| --- | --- | --- | --- |
| Android TV emulator | Not tested | Not tested | Not tested |
| Physical Google TV device | Not tested | Not tested | Not tested |

This checkout was prepared without a configured Android SDK, emulator, or attached TV. The Gradle wrapper test/build commands could not execute because Java is unavailable on `PATH`; device acceptance remains outstanding.

## Coverage and behavior

- The native package targets Android TV / Google TV only. Samsung Tizen, LG webOS, Roku, and other TV systems need separate clients.
- The website's TV-browser experience is independent; installing this APK does not change browser support.
- Movies, series episodes, and anime playback use the backend's HTTP video stream. The player delegates byte-range requests to Media3/ExoPlayer; supported containers/codecs still need verification on each target device.
- Sports playback accepts only backend sources identified as HLS. Webpage embeds are reported as unsupported and are not sent to the video player.
- Saved titles and continue-watching positions are stored on this device only.
- Validate playback with an operator-authorized test stream, including seeking/range behavior, subtitles, and a representative sports HLS source.
