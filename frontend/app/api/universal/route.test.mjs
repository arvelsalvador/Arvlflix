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
  const expectedMovieTv = [
    "BingeAPI",
    "VidPro",
    "EmbedWave",
    "VidLink",
    "VidFast",
    "CineSrc",
    "VidRock",
    "VixSrc",
    "Vidora",
  ];
  assert.deepStrictEqual(movieRoute, expectedMovieTv);
  assert.deepStrictEqual(tvRoute, expectedMovieTv);
  for (const removed of [
    "VidPlus",
    "MappleTV",
    "VidSrc V2",
    "VidSrc V1",
    "VidCore",
    "Rive",
    "Embed.su",
    "VidKing",
    "VidSpark",
    "VidBolt",
    "VidRush",
    "VidNest",
    "Videasy",
    "VidMoly",
  ]) {
    assert.ok(!movieRoute.includes(removed), `${removed} should be removed from MOVIE_SERVERS`);
    assert.ok(!tvRoute.includes(removed), `${removed} should be removed from TV_SERVERS`);
  }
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
    "VidPlus Sub",
    "JustPlay Sub",
    "VidPlus Dub",
    "JustPlay Dub",
  ]) {
    assert.ok(!animeRoute.includes(removedAnime), `${removedAnime} should be removed from ANIME_SERVERS`);
  }
  assert.deepStrictEqual(animeRoute, [
    "MegaPlay Sub",
    "BingeAPI",
    "VidPro",
    "EmbedWave",
    "MegaPlay Dub",
    "CineSrc",
    "VidNest",
  ]);
});

test("EmbedWave templates target web.nxsha.app with awsply, one_server, English, and autoplay for movie, tv, and anime", () => {
  const universalSrc = fs.readFileSync(
    path.join(root, "app/api/universal/route.ts"),
    "utf8"
  );
  assert.match(
    universalSrc,
    /const EMBEDWAVE_QUERY =\s*'server=awsply&one_server=true&lang=en&autoplay=1&disable_app_ad=true&disable_dl_button=true';/
  );
  assert.match(
    universalSrc,
    /https:\/\/web\.nxsha\.app\/embed\/movie\/\$\{id\}\?\$\{EMBEDWAVE_QUERY\}/
  );
  assert.match(
    universalSrc,
    /https:\/\/web\.nxsha\.app\/embed\/tv\/\$\{id\}\/\$\{s\}\/\$\{e\}\?\$\{EMBEDWAVE_QUERY\}/
  );
  assert.match(
    universalSrc,
    /https:\/\/web\.nxsha\.app\/embed\/movie\/\$\{encodeURIComponent\(targetId\)\}\?\$\{EMBEDWAVE_QUERY\}/
  );
  assert.match(
    universalSrc,
    /https:\/\/web\.nxsha\.app\/embed\/tv\/\$\{encodeURIComponent\(targetId\)\}\/\$\{s\}\/\$\{ep\}\?\$\{EMBEDWAVE_QUERY\}/
  );
});
