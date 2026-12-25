import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTmdbMovieSuggestions,
  classifyTmdbMovieAvailability,
  daysSinceReleaseDate,
  fetchTmdbSlice,
  hasDigitalReleaseOnOrBefore,
  orderTmdbCollectionParts,
  resolveRecentReleaseQuality,
  tmdbIdToMovieId,
} from "./tmdb.ts";

const NOW = new Date("2026-12-09T12:00:00.000Z");

test("rejects future/unreleased movies like Avengers: Doomsday", () => {
  assert.equal(daysSinceReleaseDate("2026-12-18", NOW), -9);
  assert.equal(
    classifyTmdbMovieAvailability(
      { release_date: "2026-12-18", vote_count: 0 },
      { now: NOW, minVotes: 15 }
    ),
    "reject"
  );
  assert.equal(
    classifyTmdbMovieAvailability(
      { release_date: "", vote_count: 100 },
      { now: NOW }
    ),
    "reject"
  );
  assert.equal(
    classifyTmdbMovieAvailability(
      { release_date: undefined, vote_count: 100 },
      { now: NOW }
    ),
    "reject"
  );
});

test("rejects released movies with too few votes when minVotes is set", () => {
  assert.equal(
    classifyTmdbMovieAvailability(
      { release_date: "2026-01-15", vote_count: 3 },
      { now: NOW, minVotes: 15 }
    ),
    "reject"
  );
});

test("accepts movies released 45+ days ago without extra digital check", () => {
  assert.equal(
    classifyTmdbMovieAvailability(
      { release_date: "2026-10-01", vote_count: 500 },
      { now: NOW, minVotes: 15 }
    ),
    "accept"
  );
});

test("marks recently released movies (< 45 days) as needs_digital_check", () => {
  assert.equal(
    classifyTmdbMovieAvailability(
      { release_date: "2026-12-05", vote_count: 250 },
      { now: NOW, minVotes: 15 }
    ),
    "needs_digital_check"
  );
});

test("hasDigitalReleaseOnOrBefore distinguishes cinema-only from digital/physical/TV", () => {
  const theatricalOnly = {
    results: [
      {
        iso_3166_1: "US",
        release_dates: [
          { type: 3, release_date: "2026-12-05T00:00:00.000Z" },
          { type: 4, release_date: "2027-01-20T00:00:00.000Z" },
        ],
      },
    ],
  };
  assert.equal(hasDigitalReleaseOnOrBefore(theatricalOnly, "2026-12-09"), false);

  const streamingOriginal = {
    results: [
      {
        iso_3166_1: "US",
        release_dates: [{ type: 4, release_date: "2026-12-05T00:00:00.000Z" }],
      },
    ],
  };
  assert.equal(
    hasDigitalReleaseOnOrBefore(streamingOriginal, "2026-12-09"),
    true
  );
});

test("resolveRecentReleaseQuality tags theatrical-only recent movies as CAM and digital releases as undefined", () => {
  assert.equal(resolveRecentReleaseQuality(7, false), "CAM");
  assert.equal(resolveRecentReleaseQuality(7, null), "CAM");
  assert.equal(resolveRecentReleaseQuality(7, true), undefined);
  assert.equal(resolveRecentReleaseQuality(35, null), undefined);
});

test("fetchTmdbSlice tops up across multiple filtered TMDB pages to fill limit", async () => {
  const fetchedPages = [];
  const res = await fetchTmdbSlice(
    async (tmdbPage) => {
      fetchedPages.push(tmdbPage);
      // Simulate filtering leaving 12 released items per 20-item TMDB page
      const base = tmdbPage * 100;
      return {
        items: Array.from({ length: 12 }, (_, i) => ({ id: base + i })),
        totalPages: 500,
      };
    },
    4,
    30
  );

  assert.equal(res.items.length, 30);
  assert.equal(res.hasMore, true);
  assert.deepEqual(fetchedPages, [5, 6, 7, 8]);
});

const HOTEL_TRANSYLVANIA_PARTS = [
  { id: 585083, title: "Hotel Transylvania: Transformania", release_date: "2022-02-25", poster_path: "/ht4.jpg" },
  { id: 76492, title: "Hotel Transylvania", release_date: "2012-09-20", poster_path: "/ht1.jpg" },
  { id: 400155, title: "Hotel Transylvania 3: Summer Vacation", release_date: "2018-06-28", poster_path: "/ht3.jpg" },
  { id: 159824, title: "Hotel Transylvania 2", release_date: "2015-09-21", poster_path: "/ht2.jpg" },
  { id: 999999, title: "Hotel Transylvania No Poster", release_date: "2024-01-01", poster_path: null },
];

test("orderTmdbCollectionParts orders sequels 2, 3, 4 when viewing Part 1", () => {
  const ordered = orderTmdbCollectionParts(
    HOTEL_TRANSYLVANIA_PARTS,
    76492,
    "2012-09-20"
  );
  assert.deepEqual(
    ordered.map((p) => p.title),
    [
      "Hotel Transylvania 2",
      "Hotel Transylvania 3: Summer Vacation",
      "Hotel Transylvania: Transformania",
    ]
  );
});

test("orderTmdbCollectionParts puts later sequels before earlier parts when viewing a middle entry", () => {
  const ordered = orderTmdbCollectionParts(
    HOTEL_TRANSYLVANIA_PARTS,
    159824,
    "2015-09-21"
  );
  assert.deepEqual(
    ordered.map((p) => p.title),
    [
      "Hotel Transylvania 3: Summer Vacation",
      "Hotel Transylvania: Transformania",
      "Hotel Transylvania",
    ]
  );
});

test("orderTmdbCollectionParts returns parts 1, 2, 3 in chronological order when viewing the last movie", () => {
  const ordered = orderTmdbCollectionParts(
    HOTEL_TRANSYLVANIA_PARTS,
    585083,
    "2022-02-25"
  );
  assert.deepEqual(
    ordered.map((p) => p.title),
    [
      "Hotel Transylvania",
      "Hotel Transylvania 2",
      "Hotel Transylvania 3: Summer Vacation",
    ]
  );
});

test("buildTmdbMovieSuggestions puts franchise sequels first without recency penalty and deduplicates recommendations", () => {
  const collectionParts = [
    { id: tmdbIdToMovieId(159824), title: "Hotel Transylvania 2", year: 2015 },
    { id: tmdbIdToMovieId(400155), title: "Hotel Transylvania 3: Summer Vacation", year: 2018 },
    { id: tmdbIdToMovieId(585083), title: "Hotel Transylvania: Transformania", year: 2022 },
  ];

  const recommendations = [
    { id: 1001, title: "Hexed", release_date: "2026-01-10", popularity: 95, vote_count: 800, vote_average: 7.4, poster_path: "/hex.jpg" },
    { id: 585083, title: "Hotel Transylvania: Transformania", release_date: "2022-02-25", popularity: 80, vote_count: 2000, vote_average: 7.1, poster_path: "/ht4.jpg" },
    { id: 1002, title: "The Twits", release_date: "2025-10-17", popularity: 60, vote_count: 500, vote_average: 6.5, poster_path: "/twits.jpg" },
    { id: 1003, title: "Old Classic", release_date: "2010-05-01", popularity: 120, vote_count: 9000, vote_average: 8.2, poster_path: "/old.jpg" },
  ];

  const result = buildTmdbMovieSuggestions({
    currentTmdbId: 76492,
    collectionParts,
    recommendations,
    similar: [],
    now: NOW,
    limit: 5,
  });

  assert.deepEqual(
    result.map((m) => m.title),
    [
      "Hotel Transylvania 2",
      "Hotel Transylvania 3: Summer Vacation",
      "Hotel Transylvania: Transformania",
      "Hexed",
      "The Twits",
    ]
  );
});

test("buildTmdbMovieSuggestions keeps recent popular related movies first for standalone films", () => {
  const recommendations = [
    { id: 2001, title: "Older Hit", release_date: "2014-03-01", popularity: 150, vote_count: 8000, vote_average: 8.1, poster_path: "/old.jpg" },
    { id: 2002, title: "Recent Hit", release_date: "2024-06-15", popularity: 75, vote_count: 1500, vote_average: 7.3, poster_path: "/new1.jpg" },
    { id: 2003, title: "Newer Hit", release_date: "2025-09-20", popularity: 90, vote_count: 2000, vote_average: 7.8, poster_path: "/new2.jpg" },
  ];

  const result = buildTmdbMovieSuggestions({
    currentTmdbId: 999,
    collectionParts: [],
    recommendations,
    similar: [],
    now: NOW,
    limit: 5,
  });

  assert.deepEqual(
    result.map((m) => m.title),
    ["Newer Hit", "Recent Hit", "Older Hit"]
  );
});
