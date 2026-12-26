import test from "node:test";
import assert from "node:assert/strict";
import {
  applyQualityIndexToMovies,
  buildYtsQualityIndex,
  matchesQualityIndex,
  normalizeMovieTitleForMatch,
} from "./movieQualityEnrich.ts";

test("normalizeMovieTitleForMatch strips diacritics, punctuation, and normalizes &", () => {
  assert.equal(normalizeMovieTitleForMatch("The Odyssey"), "the odyssey");
  assert.equal(normalizeMovieTitleForMatch("Fast & Furious: X"), "fast and furious x");
  assert.equal(normalizeMovieTitleForMatch("Amélie"), "amelie");
});

test("matchesQualityIndex matches by IMDb code or normalized title + year (+-1 tolerance)", () => {
  const index = buildYtsQualityIndex([
    {
      id: 1,
      imdb_code: "tt1234567",
      title_english: "The Odyssey",
      year: 2026,
      rating: 8.4,
      large_cover_image: "",
    },
    {
      id: 2,
      title_english: "Dune: Part Two",
      year: 2024,
      rating: 8.5,
      large_cover_image: "",
    },
  ]);

  // Match by IMDb code even if title differs
  assert.equal(
    matchesQualityIndex({ imdb_code: "TT1234567", title_english: "Odyssey Alt", year: 2026 }, index),
    true
  );
  // Match TMDB movie (numeric imdb_code, no tt prefix) by title + exact year
  assert.equal(
    matchesQualityIndex({ imdb_code: "999999", title_english: "The Odyssey", year: 2026 }, index),
    true
  );
  // Match with +-1 year tolerance
  assert.equal(
    matchesQualityIndex({ imdb_code: "888888", title_english: "Dune Part Two", year: 2023 }, index),
    true
  );
  // Do not false-match remake from a very different year
  assert.equal(
    matchesQualityIndex({ imdb_code: "777777", title_english: "The Odyssey", year: 1997 }, index),
    false
  );
});

test("applyQualityIndexToMovies upgrades matched TMDB movies to 4K while preserving explicit CAM/torrents", () => {
  const index = buildYtsQualityIndex([
    {
      id: 10,
      title_english: "The Odyssey",
      year: 2026,
      rating: 8.4,
      large_cover_image: "",
    },
  ]);

  const enriched = applyQualityIndexToMovies(
    [
      {
        id: 2000001,
        title_english: "The Odyssey",
        year: 2026,
        rating: 8.4,
        large_cover_image: "",
        torrents: [],
      },
      {
        id: 2000002,
        title_english: "Some Indie Film",
        year: 2026,
        rating: 7.0,
        large_cover_image: "",
        torrents: [],
      },
      {
        id: 2000003,
        title_english: "The Odyssey",
        year: 2026,
        rating: 8.4,
        large_cover_image: "",
        quality: "CAM",
      },
    ],
    index
  );

  assert.equal(enriched[0].quality, "4K");
  assert.equal(enriched[0].torrent_quality, "4K");
  assert.equal(enriched[1].quality, undefined);
  assert.equal(enriched[2].quality, "CAM");
});

test("buildYtsQualityIndex distinguishes 4K vs HD YTS releases and preserves higher tier", () => {
  const index = buildYtsQualityIndex(
    [
      {
        id: 11,
        imdb_code: "tt1111111",
        title_english: "Anime Anthology",
        year: 2026,
        rating: 8.0,
        large_cover_image: "",
        torrents: [{ hash: "h1", url: "", quality: "1080p" }],
      },
      {
        id: 12,
        imdb_code: "tt2222222",
        title_english: "Blockbuster",
        year: 2026,
        rating: 8.2,
        large_cover_image: "",
        torrents: [
          { hash: "h2", url: "", quality: "1080p" },
          { hash: "h3", url: "", quality: "2160p" },
        ],
      },
    ],
    "HD"
  );

  const enriched = applyQualityIndexToMovies(
    [
      {
        id: 2000011,
        imdb_code: "tt1111111",
        title_english: "Anime Anthology",
        year: 2026,
        rating: 8.0,
        large_cover_image: "",
        torrents: [],
      },
      {
        id: 2000012,
        imdb_code: "tt2222222",
        title_english: "Blockbuster",
        year: 2026,
        rating: 8.2,
        large_cover_image: "",
        torrents: [],
      },
    ],
    index
  );

  assert.equal(enriched[0].quality, "HD");
  assert.equal(enriched[0].torrent_quality, "HD");
  assert.equal(enriched[1].quality, "4K");
  assert.equal(enriched[1].torrent_quality, "4K");

  // TMDB movies with embedded_quality="HD" combine cleanly into dual labels (4K/HD) or dedupe (HD)
  const dualEnriched = applyQualityIndexToMovies(
    [
      {
        id: 2000013,
        imdb_code: "tt1111111",
        title_english: "Anime Anthology",
        year: 2026,
        rating: 8.0,
        large_cover_image: "",
        embedded_quality: "HD",
        torrents: [],
      },
      {
        id: 2000014,
        imdb_code: "tt2222222",
        title_english: "Blockbuster",
        year: 2026,
        rating: 8.2,
        large_cover_image: "",
        embedded_quality: "HD",
        torrents: [],
      },
    ],
    index
  );
  assert.equal(dualEnriched[0].quality, "HD");
  assert.equal(dualEnriched[1].quality, "4K/HD");
});
