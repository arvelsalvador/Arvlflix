# ArvlFlix Multi-Platform App Design

## Intent

Make ArvlFlix usable on Android phones, iPhones, and a broad range of smart TVs, while preserving the existing website. The user wants to host the web experience on Cloudflare and install apps on their own devices. “Universal” TV coverage is a phased goal: TV-browser access first, followed by platform-specific installable TV apps.

## Current state

- The frontend is a Next.js/React application in `frontend/`.
- The existing web manifest describes ArvlFlix as a standalone installable web app, but does not package it as a native phone or TV app.
- The backend is a separate Express/Node.js service in `backend/` using WebTorrent and HTTP video streaming endpoints.
- The frontend's Next.js rewrites route streaming requests to a separately configured backend URL.
- The local launcher runs frontend and backend as separate processes.

## Goals

- Keep the current web application available on the web.
- Provide installable iOS and Android phone apps.
- Provide a TV-sized, remote-friendly web experience that can serve as a broad baseline.
- Add installable TV apps for major platform families, starting with Google TV / Android TV.
- Reuse the current backend streaming service and its APIs where practical.
- Support a deployment where Cloudflare serves the web frontend and a separate suitable host runs the streaming backend.

## Non-goals

- A single native app package that runs on every smart TV platform.
- A rewrite of the streaming engine or media catalog.
- Assuming that a PWA or a Cloudflare upload alone creates a native TV or mobile app.
- Public app-store release in the first milestone; the first milestone is for personal installation/testing.
- Account-based cross-device profiles or synchronized saved-list/watch-progress data in the first release.

## Approaches considered

1. **TV browsers only.** Lowest effort and broad potential reach, but browser capabilities and remote-control behavior differ, and this does not provide a native installable app on each TV.
2. **Native apps on every TV platform immediately.** Provides the most consistent app experience where published, but requires separate platform builds, testing, and distribution work up front.
3. **Phased browser baseline plus platform-native apps (recommended).** First make the web experience work well with TV remotes, then add native TV apps by platform, starting with Google TV. This provides a broad baseline without assuming one package works on all TV operating systems.

The user selected a hybrid, phased route, with Google TV as the first native TV target and broad smart-TV coverage as the longer-term goal. The concrete implementation proposal is Capacitor for the phone apps and a native Android TV client for Google TV. Samsung Tizen, LG webOS, Roku, and other platform families would be evaluated for later platform-specific clients.

## Proposed design

- **Web:** retain the Next.js site and deploy it using a Cloudflare-compatible Next.js deployment path. Keep web access as a supported way to use ArvlFlix.
- **Phones:** package the web experience with Capacitor for iOS and Android. The app will use the hosted application and backend; it is not intended to run the existing WebTorrent server on the phone.
- **TV baseline:** adapt the web interface for large screens, remote/keyboard focus navigation, and TV-browser constraints. Treat this as a compatibility layer, not a guarantee that every TV browser supports every feature.
- **Google TV first native TV app:** create an Android TV application with a TV-friendly layout, visible focus states, and navigation/playback controls usable from a remote. The client will call the existing backend APIs and play the returned HTTP stream where the device supports its format.
- **Other smart TV platforms:** add separate apps for additional platform families in later phases, based on their APIs, certification requirements, and supported device versions.
- **Backend:** deploy the existing Express/WebTorrent service separately from Cloudflare's static/web hosting, on a Node.js-capable service that supports its runtime and streaming requirements. Configure the frontend and clients to use the deployed backend over HTTPS.
- **Configuration:** make public frontend and backend URLs deployment configuration, rather than relying on local `localhost` defaults.
- **Saved list and viewing progress:** keep this data on each device for the first release; account-based cross-device sync is not included.

## Constraints and risks

- Cloudflare hosting the website does not make an installable app; mobile and TV packaging/builds are separate deliverables.
- The WebTorrent backend is a long-running Node service, so deployment must support its runtime and sustained video responses. Its suitability for a particular hosting provider must be verified before release.
- TV remote navigation, browser support, codec support, and playback behavior need testing on representative devices for each supported platform family.
- Capacitor packaging must be validated against the Next.js app's runtime behavior; server-rendered routes and API calls may require the frontend to remain hosted.
- Personal iOS installation requires Apple signing and Xcode tooling; public app-store release is a separate future scope.
- Only content the operator has rights to distribute should be streamed.

## Acceptance direction

- The existing web app remains usable through its public URL.
- A signed/ installable iOS and Android app can reach the deployed frontend and backend.
- The TV-browser experience can be navigated with a remote on a tested browser.
- A Google TV app can be installed on a target device, navigated with its remote, and play a supported stream.
- Later platform-specific TV apps can be added without assuming Google TV packages run on other TV operating systems.
- Streaming succeeds without any client relying on a `localhost` backend.

## Decisions and remaining planning notes

- The first milestone is personal installation/testing, not public app-store release.
- The exact TV model for playback validation is not yet known; use representative devices as platform targets are selected.
- “All smart TVs” is interpreted as broad coverage of major platform families over time, not a guarantee for every model, year, region, or TV browser.
