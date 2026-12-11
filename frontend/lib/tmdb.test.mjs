import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyTmdbMovieAvailability,
  daysSinceReleaseDate,
  fetchTmdbSlice,
  hasDigitalReleaseOnOrBefore,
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
