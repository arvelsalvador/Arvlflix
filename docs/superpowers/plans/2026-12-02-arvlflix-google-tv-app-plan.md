# ArvlFlix Google TV App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an installable Google TV / Android TV app with remote-first browsing and playback against ArvlFlix's existing HTTPS APIs.

**Architecture:** Create a native Android TV client in a separate `tv/android/` project. Use TV-focused Compose UI for catalogs and remote focus, the hosted Next.js API for catalog/search data, the existing Node backend for torrent/HLS streaming, and Android Media3 for playback. Keep saved-list and viewing progress local to the TV.

**Tech Stack:** Kotlin, Android Gradle Plugin, Jetpack Compose for TV, Retrofit/OkHttp, kotlinx.serialization, AndroidX Media3, MockWebServer.

**Spec:** `docs/superpowers/specs/2026-12-02-arvlflix-multi-platform-app-design.md`

## Global Constraints

- Google TV / Android TV is the first native TV target; other smart-TV platform families require separate future projects.
- The first milestone is personal installation/testing, not public app-store release.
- No TV client may depend on `localhost`; use configured HTTPS web and backend origins.
- The TV app calls the existing streaming backend; it does not run WebTorrent locally.
- Saved-list and viewing-progress data remains device-local; account-based cross-device sync is not included.
- Validate on an Android TV emulator and a representative physical Google TV device when one is available.

## Review Focus

- Missing or malformed web/backend origin: show a clear connection error and never fall back to `localhost`.
- Empty or failed catalog responses: render recoverable loading, empty, and error states rather than a blank screen.
- D-pad navigation: focus stays visible, disabled controls are skipped, Back returns to the previous screen, and text-entry controls retain their normal key behavior.
- Stream startup failure or unsupported format: show a recoverable error and release the player/session resources.
- HTTP video behavior: playback must honor byte ranges and support the returned media type on the target device.

---

### Task 1: Create the Android TV project and typed API client

**Files:**
- Create: `tv/android/settings.gradle.kts`
- Create: `tv/android/build.gradle.kts`
- Create: `tv/android/gradlew`
- Create: `tv/android/gradlew.bat`
- Create: `tv/android/gradle/wrapper/gradle-wrapper.properties`
- Create: `tv/android/gradle/wrapper/gradle-wrapper.jar`
- Create: `tv/android/app/build.gradle.kts`
- Create: `tv/android/app/src/main/AndroidManifest.xml`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/MainActivity.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/data/ArvlFlixApi.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/data/Models.kt`
- Create: `tv/android/app/src/test/java/com/arvlflix/tv/data/ArvlFlixApiTest.kt`

**Interfaces:**
- Produces: `ArvlFlixApi(webBaseUrl: HttpUrl, backendBaseUrl: HttpUrl)`.
- Produces: `search(query: String)`, `getMovies(query: String?, page: Int)`, `getMovieDetails(id: String)`, `getSeries(query: String?, page: Int)`, `getSeriesDetails(id: String)`, `getSeriesTorrents(id: String, imdbId: String, season: Int, episode: Int, title: String)`, `getAnime(query: String?, page: Int)`, `getAnimeDetails(id: String)`, `getAnimeEpisode(title: String, episode: Int)`, `getSportsEvents(league: String?)`, and `getSportsSources(slug: String)`.
- Produces: `StreamRequest(magnetLink: String?, torrentUrl: String?, seasonNumber: Int?, episodeNumber: Int?, fileIndex: Int?)`.
- Produces: `StreamResponse(streamUrl: String, infoHash: String, fileName: String, fileSize: Long, mimeType: String, audioCodec: String?, audioTranscoded: Boolean, subtitles: List<SubtitleTrack>)` and `startStream(request: StreamRequest): StreamResponse`.
- Produces: `SubtitleTrack(id: String, lang: String, langLabel: String, label: String, url: String, source: String, releaseName: String)`.
- Produces: build-time `WEB_BASE_URL` and `BACKEND_BASE_URL`; both must be HTTPS for release builds.

- [ ] **Step 1: Add MockWebServer contract tests** for HTTPS origin validation, successful movie/series/anime/event responses, empty arrays, non-2xx errors, and stream response URL resolution.
- [ ] **Step 2: Run the Android unit tests and verify the API layer is initially incomplete.**

Run: `gradlew.bat testDebugUnitTest` from `tv/android/`
Expected: the new contract tests fail before the API implementation.

- [ ] **Step 3: Create the Android TV manifest, app shell, serializable models, and Retrofit API methods** for the existing Next.js catalog/detail/search routes and backend `/api/stream`, `/api/prefetch`, `/api/status/:infoHash`, `/api/video/:infoHash`, and `/api/torrent-subtitles/:infoHash/:fileIndex` endpoints. Match models to the response shapes in the existing route handlers; resolve relative stream/subtitle URLs against `backendBaseUrl`.
- [ ] **Step 4: Run API unit tests and build the debug APK.**

Run: `gradlew.bat testDebugUnitTest` and `gradlew.bat assembleDebug` from `tv/android/`
Expected: tests pass and a debug APK is produced.

- [ ] **Step 5: Commit the project shell and API client.**

### Task 2: Implement TV-first browsing and device-local library

**Files:**
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/ui/AppNavigation.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/ui/HomeScreen.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/ui/CatalogScreen.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/ui/DetailsScreen.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/data/LocalLibraryStore.kt`
- Create: Compose UI tests under `tv/android/app/src/androidTest/`

**Interfaces:**
- Consumes: `ArvlFlixApi` and typed catalog models from Task 1.
- Produces: Home, Movies, Series, Anime, and Sports navigation; search/details flows; device-local saved list and continue-watching state.

- [ ] **Step 1: Write Compose tests** for D-pad movement and selection, Back navigation, loading/error/empty states, and local saved-list persistence.
- [ ] **Step 2: Implement the TV navigation and screens** using large-format cards, visible focus states, and remote-sized controls.
- [ ] **Step 3: Run unit and Compose tests, then verify Home → catalog → details and Back navigation in an Android TV emulator.**

Run: `gradlew.bat testDebugUnitTest` and `gradlew.bat connectedDebugAndroidTest` from `tv/android/`
Expected: unit and UI tests pass.

- [ ] **Step 4: Commit the browsing and local-library flows.**

### Task 3: Add movie, episode, and live-sports playback

**Files:**
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/player/PlaybackScreen.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/player/PlaybackViewModel.kt`
- Create: `tv/android/app/src/main/java/com/arvlflix/tv/player/Media3PlayerController.kt`
- Modify: `tv/android/app/src/main/java/com/arvlflix/tv/data/ArvlFlixApi.kt`
- Create: player and playback ViewModel tests under `tv/android/app/src/test/`

**Interfaces:**
- Consumes: `StreamRequest`, `StreamResponse`, status, and subtitle models from Task 1.
- Produces: playback for movie/episode HTTP streams and supported sports HLS sources; player state is released when leaving playback. Non-HLS webpage embeds must display a clear unsupported-source message instead of being passed to the video player.

- [ ] **Step 1: Write tests** for successful stream creation, a backend error, a relative stream URL, playback progress persistence, and cleanup when the playback screen closes.
- [ ] **Step 2: Implement Media3 playback** with remote-friendly Play/Pause, seek, subtitle selection, and recoverable loading/error states.
- [ ] **Step 3: Add sports event/source fetching and HLS playback** using the existing `/api/sports/events` and `/api/sports/events/:slug/sources` routes.
- [ ] **Step 4: Run unit/UI tests and verify playback in the Android TV emulator** using an operator-authorized test stream that supports HTTP range requests.
- [ ] **Step 5: Commit player integration.**

### Task 4: Validate installation on Google TV

**Files:**
- Modify: `tv/android/app/src/main/AndroidManifest.xml`
- Modify: `README.md`
- Create: `docs/google-tv-installation.md`

**Interfaces:**
- Consumes: complete debug/release app and configured deployment origins.
- Produces: personal-installable APK instructions and a documented tested-device matrix.

- [ ] **Step 1: Verify Android TV launcher visibility, remote navigation, movie/episode playback, sports playback, and device-local saved-list/progress on an emulator.**
- [ ] **Step 2: Install and verify the APK on a physical Google TV device when available.**
- [ ] **Step 3: Document build/install commands, required origins, tested OS/device versions, and known TV-browser/native-app coverage boundaries.**
- [ ] **Step 4: Commit the installation instructions and device results.**

