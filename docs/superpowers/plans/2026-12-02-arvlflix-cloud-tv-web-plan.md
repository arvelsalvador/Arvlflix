# ArvlFlix Cloud and TV Web Baseline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the existing Next.js website deployable on Cloudflare with a separately hosted streaming backend, and make its web UI practical to navigate on smart-TV browsers.

**Architecture:** Keep Next.js and Express/WebTorrent as separate services. Configure explicit web and backend origins, deploy the existing Next app using a Cloudflare-compatible adapter validated against the repository's Next.js features, then add a large-screen TV layout and scoped D-pad focus navigation to the web UI.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, Express 5, WebTorrent, Cloudflare Workers-compatible Next.js adapter (selected after the compatibility check).

**Spec:** `docs/superpowers/specs/2026-12-02-arvlflix-multi-platform-app-design.md`

## Global Constraints

- “Universal” TV coverage is a phased goal: TV-browser access first, followed by platform-specific installable TV apps.
- The first milestone is personal installation/testing, not public app-store release.
- “All smart TVs” is interpreted as broad coverage of major platform families over time, not a guarantee for every model, year, region, or TV browser.
- Cloudflare hosting the website does not make an installable app; mobile and TV packaging/builds are separate deliverables.
- The WebTorrent backend is a long-running Node service, so deployment must support its runtime and sustained video responses.
- Configure the frontend and clients to use the deployed backend over HTTPS; no production client may depend on `localhost`.
- Before changing an already-modified file, inspect and preserve the existing worktree changes; do not overwrite unrelated user work.

## Review Focus

- Missing production backend origin: the app must fail with an actionable message, not silently use a local default.
- Relative and absolute stream URLs: resolve each exactly once and preserve already-absolute URLs.
- Cross-origin video playback: a backend `206` byte-range response must remain readable from the HTTPS frontend origin.
- Cloudflare runtime support: dynamic pages and route handlers used by the app must work in the deployed preview, not just return a successful static homepage.
- TV remote input: text inputs, video controls, disabled controls, and modal focus scopes must not be broken by global arrow-key handling.

---

### Task 1: Configure and test backend origins

**Files:**
- Modify: `frontend/lib/backend.ts`
- Modify: `frontend/next.config.ts`
- Modify: `frontend/features/movies/view/MovieWatchView.tsx`
- Modify: `frontend/features/series/view/SeriesWatchView.tsx`
- Modify: `frontend/features/anime/view/AnimeWatchView.tsx`
- Modify: `frontend/components/LivePlayer.tsx`
- Test: `frontend/lib/backend.test.mjs`

**Interfaces:**
- Consumes: `BACKEND_URL` and `resolveBackendUrl(pathOrUrl: string): string` from `frontend/lib/backend.ts`.
- Produces: all client requests to backend endpoints and returned stream/subtitle URLs use the same origin-resolution helper.

- [ ] **Step 1: Add origin-resolution regression tests** for an empty backend base, a configured base with and without a trailing slash, a relative API path, and an already-absolute HTTPS URL. Preserve any existing origin helper that already satisfies these cases.
- [ ] **Step 2: Run the tests and confirm the current behavior.** If the tests pass, keep the existing implementation; if they fail, use the failing case to guide the smallest fix.

Run: `node --test lib/backend.test.mjs` from `frontend/`
Expected: PASS for correct existing behavior; a failing case identifies a specific origin-resolution gap.

- [ ] **Step 3: Route all movie, series, anime, and live-player backend requests through `resolveBackendUrl`.** Keep relative URLs for local Next rewrites when no public backend origin is configured; ensure production builds do not emit requests to `localhost`.
- [ ] **Step 4: Run the origin tests, lint, and production build.**

Run: `node --test lib/backend.test.mjs`, `npm run lint`, and `npm run build` from `frontend/`
Expected: all tests and checks pass.

- [ ] **Step 5: Commit the origin configuration and tests.**

### Task 2: Deploy the existing Next.js app through Cloudflare

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/next.config.ts` only if the selected adapter requires it
- Create: `frontend/wrangler.jsonc`
- Create: `docs/deployment.md`

**Interfaces:**
- Consumes: configured frontend/backend origins from Task 1.
- Produces: preview and deploy commands for the existing Next.js application; the Express/WebTorrent service remains separately hosted.

- [ ] **Step 1: Check the repository's installed Next.js deployment guidance and current Cloudflare adapter compatibility** for this app's route handlers, server components, image usage, and Next.js configuration. Do not migrate frameworks as a shortcut; stop and report a blocker if the supported adapter cannot run the current app.
- [ ] **Step 2: Add the minimal Cloudflare configuration and scripts for the compatible adapter**, including a local preview command and a deployment command.
- [ ] **Step 3: Require non-local production frontend/backend origins in the deployment configuration, then run a Cloudflare-compatible preview and verify `/`, a movie route, a series route, `/api/search`, and `/api/sports/events` return usable responses. Also request a video byte range from the configured backend and verify a valid `206` response.**

Run: the configured Cloudflare preview command from `frontend/`
Expected: routes render or return their documented API responses without worker/runtime errors; deployment validation rejects missing or localhost backend configuration.

- [ ] **Step 4: Document required frontend environment variables and the separate Node backend requirements**, including HTTPS origin, sustained HTTP video responses, temporary stream storage, and the need to validate WebTorrent/FFmpeg support on the chosen host.
- [ ] **Step 5: Commit the deployment configuration and instructions.**

### Task 3: Add reusable TV remote focus navigation

**Files:**
- Create: `frontend/lib/tvNavigation.ts`
- Test: `frontend/lib/tvNavigation.test.mjs`
- Create: `frontend/components/TvRemoteNavigation.tsx`
- Modify: `frontend/features/home/view/HomeView.tsx`
- Modify: `frontend/features/movies/view/MovieWatchView.tsx`
- Modify: `frontend/features/series/view/SeriesWatchView.tsx`
- Modify: `frontend/features/anime/view/AnimeWatchView.tsx`
- Modify: `frontend/components/SportsEventsBoard.tsx`
- Modify: `frontend/components/SportsPlayer.tsx`
- Modify: `frontend/components/SearchCommandOverlay.tsx`
- Modify: `frontend/components/SavedListOverlay.tsx`
- Modify: `frontend/components/ResolutionPickerModal.tsx`
- Modify: `frontend/components/SubtitleControls.tsx`
- Modify: `frontend/components/VideoPlayer.tsx`

**Interfaces:**
- Produces: `TvDirection = "up" | "down" | "left" | "right"` and `FocusRect = { left: number; top: number; right: number; bottom: number }`.
- Produces: `findNextTvFocusTarget(current: FocusRect, candidates: readonly FocusRect[], direction: TvDirection): number | null`, selecting the nearest candidate in the requested direction.
- Produces: `useTvRemoteNavigation(rootRef: RefObject<HTMLElement | null>): void`, which moves focus only among enabled, visible elements marked `data-tv-focusable` within the current focus scope.

- [ ] **Step 1: Write tests** for all four directions, no candidate in a direction, an empty candidate list, and a nearest directional candidate winning over a farther one.
- [ ] **Step 2: Run the tests and verify directional cases fail.**

Run: `node --test lib/tvNavigation.test.mjs` from `frontend/`
Expected: FAIL for the missing focus-target helper.

- [ ] **Step 3: Implement the geometry helper and the focus hook.** Do not intercept arrow keys from text entry, native video controls, disabled controls, or when no candidate exists; preserve modal focus scope.
- [ ] **Step 4: Mark the home, catalog, watch, and sports controls as focusable and connect each screen root to the hook.**
- [ ] **Step 5: Run focus tests, lint, and build.**

Run: `node --test lib/tvNavigation.test.mjs`, `npm run lint`, and `npm run build` from `frontend/`
Expected: all checks pass.

- [ ] **Step 6: Commit the focus navigation.**

### Task 4: Add a TV-friendly responsive presentation and validate

**Files:**
- Modify: `frontend/app/globals.css`
- Modify: `frontend/components/Navbar.tsx`
- Modify: `frontend/components/HeroSection.tsx`
- Modify: `frontend/features/shared/catalog/view/CatalogGrid.tsx`
- Modify: `frontend/components/ContinueWatchingRow.tsx`
- Modify: `frontend/components/TopTenRow.tsx`
- Modify: `frontend/components/TrendingBento.tsx`
- Modify: `frontend/components/NewReleasesRow.tsx`
- Modify: `frontend/features/movies/view/MovieCard.tsx`
- Modify: `frontend/features/series/view/SeriesCard.tsx`
- Modify: `frontend/features/anime/view/AnimeCard.tsx`

**Interfaces:**
- Consumes: the focus behavior from Task 3.
- Produces: a large-screen layout retaining existing phone and desktop behavior, with visible focus, readable text, and remote-sized interactive targets.

- [ ] **Step 1: Add a TV viewport style pass** using existing branding and responsive patterns; do not add TV-device detection based on user-agent strings.
- [ ] **Step 2: Run lint and build.**
- [ ] **Step 3: Verify the deployed preview at 1920×1080 with keyboard arrows/Enter/Escape**, checking home navigation, catalog cards, search, dialogs, playback, and browser back.
- [ ] **Step 4: Record a manual TV-browser check when a representative device is available. Verify arrows move focus between cards, text inputs retain arrow editing, disabled controls are skipped, video controls retain their keys, and focus stays in the active dialog; document unsupported browser behavior rather than claiming universal compatibility.**
- [ ] **Step 5: Commit the TV web presentation and validation notes.**

