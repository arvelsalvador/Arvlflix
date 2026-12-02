# Recent Watch for Series and Anime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add series and anime playback to Continue Watching and reopen the episode last selected.

**Architecture:** Reuse the current Continue Watching local-storage entry and update it from each watch view. Put the selected episode in each entry's subtitle and URL query, then initialize the watch page from that query with the existing first-playable fallback.

**Tech Stack:** Next.js 16, React 19, TypeScript, existing localStorage-based `upsertContinueWatching`.

**Spec:** `docs/superpowers/specs/2026-12-02-recent-watch-series-anime-design.md`

## Global Constraints

- Reuse `upsertContinueWatching` and the existing local-storage format.
- Use a stable key per show and available title/artwork/rating metadata.
- Track native video time/progress at the same coarse cadence as movies.
- For cross-origin embeds, save the show and episode with the same minimal progress approach already used for movie embeds.
- Include season/episode (series) or episode number (anime) in the card subtitle.
- Select the requested episode when it exists; otherwise keep the current first-playable-episode fallback.
- Do not change movie tracking or the existing completed-item behavior.
- Embedded players do not expose playback time, so this change remembers the episode, not an in-episode timestamp.

## Review Focus

- A valid series season/episode query must select that episode; verify from a Continue Watching link.
- A valid anime episode query must select that episode; verify from a Continue Watching link.
- Missing, malformed, or unavailable episode query values must use the existing first-playable fallback.
- Embedded playback must still create/update the show entry and preserve the selected episode despite unavailable playback time.
- No selected episode or non-finite native video duration must not produce an invalid entry or runtime error.

---

### Task 1: Track and resume series/anime episodes

**Files:**
- Modify: `frontend/features/series/view/SeriesWatchView.tsx`
- Modify: `frontend/features/anime/view/AnimeWatchView.tsx`
- Create: `frontend/lib/continueWatchingRoutes.ts`
- Test: `frontend/lib/continueWatchingRoutes.test.mjs`

**Interfaces:**
- Consumes: `upsertContinueWatching` from `frontend/lib/continueWatching.ts`; `SeriesShow`, `SeriesEpisode`, `AnimeShow`, and `AnimeEpisode` from `frontend/types`.
- Produces: Continue Watching entries keyed per show, with a subtitle naming the last-played episode and an `href` carrying its episode selection.

- [ ] **Step 1: Write and run failing episode-selection tests**

Add Node built-in tests for selecting a requested series season/episode, selecting a requested anime episode, falling back to the first playable (or first available) episode when the query is invalid or unavailable, and building valid recent-watch entries for both content kinds with unavailable playback times.

Run from `frontend`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test lib/continueWatchingRoutes.test.mjs`

Expected: FAIL because the episode-selection helpers are not implemented yet.

- [ ] **Step 2: Implement the episode-selection helpers**

In `continueWatchingRoutes.ts`, implement typed series/anime selectors that choose a valid requested episode and otherwise use the first episode with torrents, falling back to the first episode or `null`. Also implement tested entry builders used by both watch views to create per-show keys, episode subtitles/URLs, and safe progress values. Run the test command again; expected: PASS.

- [ ] **Step 3: Add series tracking and query-based episode selection**

In `SeriesWatchView.tsx`, read the `season` and `episode` query values. When series details load, select the matching episode and season if it exists; otherwise use the tested selector fallback. Use `upsertContinueWatching` for native video playback and embedded playback, keyed as `series-${show.id}`. Save available show metadata, an episode subtitle such as `S01E02 · Episode name`, and `/series/${show.id}?season=${season}&episode=${number}`. Use native video time/duration for progress; use minimal progress for embeds, which cannot expose their time.

- [ ] **Step 4: Add anime tracking and query-based episode selection**

In `AnimeWatchView.tsx`, read the `episode` query value. When anime details load, select that episode if it exists; otherwise use the tested selector fallback. Use `upsertContinueWatching` for native video playback and embedded playback, keyed as `anime-${anime.id}`. Save available anime metadata, an episode subtitle such as `EP 2 · Episode name`, and `/anime/${anime.id}?episode=${number}` when an episode is selected. Use native video time/duration for progress and minimal progress for embeds.

- [ ] **Step 5: Validate the acceptance cases**

Confirm in the browser that:
- Starting native playback for a series and anime adds one entry per show and updates its episode subtitle as episodes change.
- Starting embedded playback for a series and anime adds an entry even though its playback time is unavailable.
- Selecting each entry opens the same show with the saved episode selected.
- Missing, invalid, and unavailable query values fall back to the first playable episode.
- Completed-item removal and movie Continue Watching behavior remain unchanged.

- [ ] **Step 6: Run focused checks**

Run from `frontend`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test lib/continueWatchingRoutes.test.mjs`

Run from `frontend`: `npm run lint -- features/series/view/SeriesWatchView.tsx features/anime/view/AnimeWatchView.tsx lib/continueWatchingRoutes.ts`

Run from `frontend`: `npx tsc --noEmit`

Run from `frontend`: `npm run build`

Expected: all commands pass.
