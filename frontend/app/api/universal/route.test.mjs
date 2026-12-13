import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "../../..");

test("universal MOVIE_SERVERS and TV_SERVERS stay aligned with watch view server lists", () => {
  const universalSrc = fs.readFileSync(
    path.join(root, "app/api/universal/route.ts"),
    "utf8"
  );
  const movieViewSrc = fs.readFileSync(
    path.join(root, "features/movies/view/MovieWatchView.tsx"),
    "utf8"
  );
  const seriesViewSrc = fs.readFileSync(
    path.join(root, "features/series/view/SeriesWatchView.tsx"),
    "utf8"
  );
  const animeViewSrc = fs.readFileSync(
    path.join(root, "features/anime/view/AnimeWatchView.tsx"),
    "utf8"
  );

  const extractRouteNames = (blockRe) => {
    const match = universalSrc.match(blockRe);
    assert.ok(match, `Missing block ${blockRe}`);
    return [...match[1].matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1]);
  };
  const extractViewNames = (src, blockRe) => {
    const match = src.match(blockRe);
    assert.ok(match, `Missing block ${blockRe}`);
    return [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  };

  const movieRoute = extractRouteNames(/const MOVIE_SERVERS[\s\S]*?=\s*\[([\s\S]*?)\];/);
  const tvRoute = extractRouteNames(/const TV_SERVERS[\s\S]*?=\s*\[([\s\S]*?)\];/);
  const animeRoute = extractRouteNames(/const ANIME_SERVERS[\s\S]*?=\s*\[([\s\S]*?)\];/);
  const movieView = extractViewNames(movieViewSrc, /const EMBED_SERVERS\s*=\s*\[([\s\S]*?)\]/);
  const tvView = extractViewNames(seriesViewSrc, /const TV_EMBED_SERVERS\s*=\s*\[([\s\S]*?)\]/);
  const animeView = extractViewNames(animeViewSrc, /const ANIME_EMBED_SERVERS\s*=\s*\[([\s\S]*?)\]/);

  assert.deepStrictEqual(movieRoute, movieView);
  assert.deepStrictEqual(tvRoute, tvView);
  assert.deepStrictEqual(animeRoute, animeView);
  assert.strictEqual(new Set(movieRoute).size, movieRoute.length, "Duplicate movie server names");
  assert.strictEqual(new Set(tvRoute).size, tvRoute.length, "Duplicate TV server names");
  assert.strictEqual(new Set(animeRoute).size, animeRoute.length, "Duplicate anime server names");
  for (const required of [
    "VidFast",
    "VidNest",
    "EmbedWave",
    "VidLink",
    "BingeAPI",
    "VidCore",
    "VidSpark",
    "CineSrc",
    "Vidora",
    "Rive",
  ]) {
    assert.ok(movieRoute.includes(required), `Missing ${required} in MOVIE_SERVERS`);
    assert.ok(tvRoute.includes(required), `Missing ${required} in TV_SERVERS`);
  }
  for (const removed of ["Videasy", "VixSrc", "VidMoly"]) {
    assert.ok(!movieRoute.includes(removed), `${removed} should be removed from MOVIE_SERVERS`);
    assert.ok(!tvRoute.includes(removed), `${removed} should be removed from TV_SERVERS`);
  }
  assert.deepStrictEqual(movieRoute.slice(0, 10), [
    "BingeAPI",
    "VidPlus",
    "VidFast",
    "CineSrc",
    "VidPro",
    "EmbedWave",
    "VidRock",
    "VidNest",
    "Vidora",
    "MappleTV",
  ]);
  for (const removedAnime of [
    "VidRock",
    "VidSrc CC",
    "VidSrc ICU",
    "AutoEmbed",
    "VixSrc",
    "VidNest Sub",
    "VidLink Sub",
    "Vidora Sub",
    "VidSrc Su Sub",
  ]) {
    assert.ok(!animeRoute.includes(removedAnime), `${removedAnime} should be removed from ANIME_SERVERS`);
  }
  assert.deepStrictEqual(animeRoute, [
    "MegaPlay Sub",
    "VidPlus Sub",
    "BingeAPI",
    "JustPlay Sub",
    "CineSrc",
    "VidPro",
    "EmbedWave",
    "VidNest",
    "MegaPlay Dub",
    "VidPlus Dub",
    "JustPlay Dub",
  ]);
});
