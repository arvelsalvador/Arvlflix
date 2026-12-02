import assert from "node:assert/strict";
import { test } from "node:test";

let routeHelpers;
try {
  routeHelpers = await import("./continueWatchingRoutes.ts");
} catch (error) {
  if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
  routeHelpers = {};
}

const seriesEpisodes = [
  { season: 1, number: 2, torrents: [] },
  { season: 2, number: 2, torrents: [{}] },
  { season: 2, number: 3, torrents: [{}] },
];

test("selects the requested series season and episode", () => {
  assert.equal(typeof routeHelpers.selectSeriesEpisodeForResume, "function");
  assert.strictEqual(
    routeHelpers.selectSeriesEpisodeForResume(seriesEpisodes, "2", "2"),
    seriesEpisodes[1]
  );
});

test("falls back to the first playable series episode for invalid queries", () => {
  assert.equal(typeof routeHelpers.selectSeriesEpisodeForResume, "function");
  assert.strictEqual(
    routeHelpers.selectSeriesEpisodeForResume(seriesEpisodes, "bad", "99"),
    seriesEpisodes[1]
  );
});

test("selects the requested anime episode", () => {
  const episodes = [
    { number: 1, torrents: [{}] },
    { number: 2, torrents: [{}] },
  ];

  assert.equal(typeof routeHelpers.selectAnimeEpisodeForResume, "function");
  assert.strictEqual(
    routeHelpers.selectAnimeEpisodeForResume(episodes, "2"),
    episodes[1]
  );
});

test("falls back to the first anime episode when none is playable", () => {
  const episodes = [
    { number: 1, torrents: [] },
    { number: 2, torrents: [] },
  ];

  assert.equal(typeof routeHelpers.selectAnimeEpisodeForResume, "function");
  assert.strictEqual(
    routeHelpers.selectAnimeEpisodeForResume(episodes, "99"),
    episodes[0]
  );
});

test("builds a series entry with its episode link and progress", () => {
  assert.equal(typeof routeHelpers.createSeriesContinueWatchingEntry, "function");
  const entry = routeHelpers.createSeriesContinueWatchingEntry(
    {
      id: 12,
      name: "Example Series",
      poster: "/poster.jpg",
      backdrop: "/backdrop.jpg",
      year: 2024,
      genres: ["Drama"],
      rating: 8,
    },
    {
      season: 2,
      number: 3,
      name: "The Episode",
      runtime: 40,
      torrents: [],
    },
    600,
    1200
  );

  assert.equal(entry.kind, "series");
  assert.equal(entry.key, "series-12");
  assert.equal(entry.href, "/series/12?season=2&episode=3");
  assert.equal(entry.subtitle, "S02E03 · The Episode");
  assert.equal(entry.progress, 50);
});

test("builds an anime entry safely when playback time is unavailable", () => {
  assert.equal(typeof routeHelpers.createAnimeContinueWatchingEntry, "function");
  const entry = routeHelpers.createAnimeContinueWatchingEntry(
    {
      id: 34,
      title: "Example Anime",
      type: "TV",
      year: 2025,
      rating: 9,
      genres: ["Adventure"],
      poster: "/anime-poster.jpg",
      backdrop: "/anime-backdrop.jpg",
    },
    { number: 7, title: "The Episode", torrents: [] },
    Number.NaN,
    Number.POSITIVE_INFINITY
  );

  assert.equal(entry.kind, "anime");
  assert.equal(entry.key, "anime-34");
  assert.equal(entry.href, "/anime/34?episode=7");
  assert.equal(entry.subtitle, "EP 7 · The Episode");
  assert.equal(entry.currentTime, 0);
  assert.equal(entry.duration, 0);
  assert.equal(entry.progress, 1);
});

test("builds a valid anime entry even without a selected episode", () => {
  const entry = routeHelpers.createAnimeContinueWatchingEntry(
    {
      id: 35,
      title: "Standalone Anime",
      type: "Movie",
      year: 2025,
      rating: 8,
      genres: [],
      poster: "/poster.jpg",
      backdrop: "/backdrop.jpg",
    },
    null,
    0,
    0
  );

  assert.equal(entry.href, "/anime/35");
  assert.equal(entry.subtitle, "Movie");
  assert.equal(entry.progress, 1);
});
