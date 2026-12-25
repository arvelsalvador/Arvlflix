import test from "node:test";
import assert from "node:assert/strict";
import {
  getCamMainServerOrder,
  isCamAnime,
  isCamMovie,
  isCamSeries,
  parseCamEmbedHealthEvent,
  pickBestCamCandidate,
  scoreCamServerProbe,
} from "./camServerSelection.ts";

test("isCamMovie / isCamSeries / isCamAnime detect only CAM titles and override stale CAM when HD torrents exist", () => {
  assert.equal(isCamMovie({ quality: "CAM", torrents: [] }), true);
  assert.equal(
    isCamMovie({ torrents: [{ hash: "a", url: "", quality: "HDCAM" }] }),
    true
  );
  // Verified 1080p/4K torrent overrides stale CAM tag (e.g. Werwulf with 1080p Torrentio)
  assert.equal(
    isCamMovie({
      quality: "CAM",
      torrents: [{ hash: "a", url: "", quality: "1080p" }],
    }),
    false
  );
  assert.equal(isCamMovie({ quality: "4K", torrents: [] }), false);
  assert.equal(isCamMovie({ torrents: [] }), false);

  assert.equal(isCamSeries({ quality: "CAM" }), true);
  assert.equal(isCamSeries({}), false);

  assert.equal(isCamAnime({ quality: "CAM" }), true);
  assert.equal(isCamAnime({}), false);
});

test("scoreCamServerProbe rejects 404, missing media, and bot challenges, and ignores SPA keyword boilerplate", () => {
  assert.equal(
    scoreCamServerProbe({
      ok: false,
      status: 404,
      html: "Not Found",
      isMissing: true,
      serverIndex: 0,
      priorityRank: 0,
      latencyMs: 200,
    }).working,
    false
  );

  assert.equal(
    scoreCamServerProbe({
      ok: true,
      status: 200,
      html: "<html><title>Just a moment...</title><div class='cf-browser-verification'></div></html>",
      isMissing: false,
      serverIndex: 0,
      priorityRank: 0,
      latencyMs: 200,
    }).working,
    false
  );

  // Even if VidPro's SPA HTML mentions "4K 1080p hls.js", BingeAPI (priorityRank 0) wins over VidPro (priorityRank 3)
  const binge = scoreCamServerProbe({
    ok: true,
    status: 200,
    html: "<html><body><div id='root'></div></body></html>",
    isMissing: false,
    serverIndex: 0,
    priorityRank: 0,
    latencyMs: 400,
  });
  const vidPro = scoreCamServerProbe({
    ok: true,
    status: 200,
    html: "<html><title>Watch 4K 1080p HD Stream</title><script src='hls.js'></script></html>",
    isMissing: false,
    serverIndex: 1,
    priorityRank: 3,
    latencyMs: 120,
  });

  const picked = pickBestCamCandidate([
    { serverIndex: 0, priorityRank: 0, url: "https://binge", ...binge },
    { serverIndex: 1, priorityRank: 3, url: "https://vidpro", ...vidPro },
  ]);
  assert.equal(picked?.serverIndex, 0);
});

test("getCamMainServerOrder prioritizes BingeAPI -> EmbedWave -> VidLink -> VidPro for movies/tv", () => {
  assert.deepEqual([...getCamMainServerOrder("movie")], [0, 2, 3, 1]);
  assert.deepEqual([...getCamMainServerOrder("tv")], [0, 2, 3, 1]);
  assert.deepEqual([...getCamMainServerOrder("anime", "sub")], [0, 1, 3, 2, 4]);
  assert.deepEqual([...getCamMainServerOrder("anime", "dub")], [4, 1, 3, 2, 0]);
});

test("parseCamEmbedHealthEvent detects ready and error postMessages cleanly", () => {
  assert.equal(
    parseCamEmbedHealthEvent({ source: "bingeapi_player", event: "duration", info: 5400 }),
    "ready"
  );
  assert.equal(
    parseCamEmbedHealthEvent({ source: "bingeapi_player", event: "duration", info: 0 }),
    null
  );
  assert.equal(
    parseCamEmbedHealthEvent({ type: "PLAYER_EVENT", data: { event: "play" } }),
    "ready"
  );
  assert.equal(
    parseCamEmbedHealthEvent({ type: "PLAYER_EVENT", data: { event: "error" } }),
    "error"
  );
  assert.equal(
    parseCamEmbedHealthEvent(JSON.stringify({ event: "not_found" })),
    "error"
  );
  assert.equal(parseCamEmbedHealthEvent({ unrelated: true }), null);
});

test("pickBestCamCandidate falls back in CAM priority order when all server-side probes fail", () => {
  const best = pickBestCamCandidate([
    { serverIndex: 1, priorityRank: 3, url: "https://vidpro", working: false, score: -1 },
    { serverIndex: 2, priorityRank: 1, url: "https://embedwave", working: false, score: -1 },
    { serverIndex: 0, priorityRank: 0, url: "", working: false, score: -1 },
  ]);
  assert.equal(best?.serverIndex, 2);
});
