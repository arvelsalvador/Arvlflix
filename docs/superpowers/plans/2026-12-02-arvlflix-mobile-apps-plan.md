# ArvlFlix iOS and Android Apps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Package ArvlFlix for personal installation on Android phones and iPhones while continuing to serve the existing Next.js UI and streaming backend over HTTPS.

**Architecture:** Add Capacitor to the existing frontend and load the deployed ArvlFlix web origin so Next.js server routes remain available. The existing web UI handles playback inside the app's WebView; the native shell provides app identity, safe areas, and navigation/back behavior. Keep saved-list and viewing progress local to each device.

**Tech Stack:** Next.js 16, React 19, TypeScript, Capacitor, Android Gradle project, iOS Xcode project.

**Spec:** `docs/superpowers/specs/2026-12-02-arvlflix-multi-platform-app-design.md`

## Global Constraints

- The first milestone is personal installation/testing, not public app-store release.
- The phone apps use the hosted frontend and backend; they do not run the WebTorrent server locally.
- Configure the app to use deployed HTTPS origins; no release build may depend on `localhost`.
- Saved-list and viewing-progress data remains device-local; account-based cross-device sync is not included.
- A production-ready iOS build must be signed and installed using Apple tooling; this Windows workspace cannot run Xcode.
- Cloudflare hosting the website does not itself produce the Android or iOS application packages.

## Review Focus

- Cold start without network: show a useful connection error instead of a blank screen; online use remains the supported mode.
- Hosted Next route/API calls: movie/series/anime routes must still resolve from the app shell.
- Backend origin: stream and subtitle URLs must resolve to HTTPS backend URLs, never a phone-local `localhost`.
- WebView navigation: external links must not escape the app unexpectedly; app back must return through ArvlFlix history before exiting.
- Device-local persistence and safe areas: saved list/watch progress survive relaunch on that device and are not obscured by notches/system bars.

---

### Task 1: Prove the hosted Next.js experience works in a Capacitor shell

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/capacitor.config.ts`
- Create: `frontend/android/` Capacitor platform project
- Create on macOS: `frontend/ios/` Capacitor platform project

**Interfaces:**
- Consumes: the deployed HTTPS frontend origin and backend origin produced by the cloud/deployment plan.
- Produces: an ArvlFlix Capacitor app named `ArvlFlix`, application ID `com.arvlflix.mobile`, with an explicit configured HTTPS web origin.

- [ ] **Step 1: Add a minimal Capacitor shell and Android platform project** with a production configuration that requires the hosted HTTPS origin and rejects `localhost`. Generate the iOS platform project on macOS, where Xcode and Apple tooling are available.
- [ ] **Step 2: Build and install the Android debug app.**

Run: `npx cap sync android` and `gradlew.bat assembleDebug` from `frontend/android/`
Expected: a debug APK is produced without Gradle errors.

- [ ] **Step 3: Verify the installed shell loads `/`, a movie detail route, a series detail route, and the search API from the hosted origin. Verify an offline cold start shows a useful connection error.** If the existing Next.js runtime cannot be loaded correctly, stop and report the exact incompatibility before replacing the Next.js app or converting it to static export.
- [ ] **Step 4: Commit the working shell and its origin configuration.**

### Task 2: Add phone-specific behavior and app assets

**Files:**
- Modify: `frontend/capacitor.config.ts`
- Modify: `frontend/app/globals.css`
- Modify: `frontend/app/manifest.ts`
- Modify: `frontend/app/layout.tsx` only if native safe-area integration requires it
- Add/update: Capacitor Android and iOS app icons/splash assets from the existing ArvlFlix icon set
- Modify: `frontend/package.json` with `cap:sync`, `cap:open:android`, and `cap:open:ios` scripts
- Create: `docs/mobile-testing.md`

**Interfaces:**
- Consumes: Task 1's app origin and native platform projects.
- Produces: safe-area-aware app chrome, predictable Android back behavior, and correctly branded personal-install builds.

- [ ] **Step 1: Create a manual test checklist** in `docs/mobile-testing.md` covering back navigation, safe-area layout, app relaunch, device-local saved-list/watch-progress persistence, and external-link handling. Keep ArvlFlix routes inside the app and open external links in the system browser.
- [ ] **Step 2: Implement the phone-only polish without changing desktop or TV-browser behavior.**
- [ ] **Step 3: Run frontend lint/build and verify the Android app on a physical phone or emulator.**

Run: `npm run lint`, `npm run build`, then `npx cap sync android` and `gradlew.bat assembleDebug`
Expected: frontend checks pass and the installed app can browse and play a supported stream.

- [ ] **Step 4: Build and install the iOS app on macOS using Xcode signing for personal testing.** Verify cold start, back/navigation behavior, safe areas, and video playback on a real iPhone or simulator.
- [ ] **Step 5: Commit the phone-specific behavior and assets.**

### Task 3: Verify streaming and personal-install handoff

**Files:**
- Modify: `docs/deployment.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: configured Cloudflare frontend origin and separately deployed Node backend origin.
- Produces: repeatable personal-install instructions and an explicit required-environment checklist.

- [ ] **Step 1: Document required origins, HTTPS, Android installation steps, and the macOS/Xcode requirement for iOS installation.**
- [ ] **Step 2: Verify on both platforms that `/api/stream`, `/api/status`, video byte-range playback, and subtitles use the configured backend origin.**
- [ ] **Step 3: Confirm saved list and viewing progress remain local to each device; do not imply cross-device sync.**
- [ ] **Step 4: Commit the installation and validation documentation.**

