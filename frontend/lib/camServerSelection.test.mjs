import test from "node:test";
import assert from "node:assert/strict";
import {
  isCamAnime,
  isCamMovie,
  isCamSeries,
  pickBestCamCandidate,
  scoreCamServerProbe,
} from "./camServerSelection.ts";

test("isCamMovie / isCamSeries / isCamAnime detect only CAM titles and leave regular titles untouched", () => {
  assert.equal(isCamMovie({ quality: "CAM", torrents: [] }), true);
  assert.equal(
    isCamMovie({ torrents: [{ hash: "a", url: "", quality: "HDCAM" }] }),
    true
  );
  assert.equal(isCamMovie({ quality: "4K", torrents: [] }), false);
  assert.equal(isCamMovie({ torrents: [] }), false);

  assert.equal(isCamSeries({ quality: "CAM" }), true);
  assert.equal(isCamSeries({}), false);

  assert.equal(isCamAnime({ quality: "CAM" }), true);
  assert.equal(isCamAnime({}), false);
});

test("scoreCamServerProbe rejects 404, missing media, and bot challenge pages", () => {
  assert.equal(
    scoreCamServerProbe({
      ok: false,
      status: 404,
      html: "Not Found",
      isMissing: true,
      serverIndex: 0,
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
      latencyMs: 200,
    }).working,
    false
  );
});

test("pickBestCamCandidate selects the highest-quality working HD/4K main server over CAM or dead servers", () => {
  const dead = scoreCamServerProbe({
    ok: true,
    status: 200,
    html: "Media not found",
    isMissing: true,
    serverIndex: 0,
    latencyMs: 150,
  });
  const camStream = scoreCamServerProbe({
    ok: true,
    status: 200,
    html: "<html><video src='movie.m3u8'></video><script>var quality='HDCAM';</script></html>",
    isMissing: false,
    serverIndex: 1,
    latencyMs: 300,
  });
  const hdStream = scoreCamServerProbe({
    ok: true,
    status: 200,
    html: "<html><video src='stream.m3u8'></video><script>var sources=[{label:'1080p'}];</script></html>",
    isMissing: false,
    serverIndex: 2,
    latencyMs: 450,
  });
  const uhdStream = scoreCamServerProbe({
    ok: true,
    status: 200,
    html: "<html><video src='uhd.m3u8'></video><script>var sources=[{label:'2160p 4K'}];</script></html>",
    isMissing: false,
    serverIndex: 3,
    latencyMs: 500,
  });

  const best = pickBestCamCandidate([
    { serverIndex: 0, url: "https://s0", ...dead },
    { serverIndex: 1, url: "https://s1", ...camStream },
    { serverIndex: 2, url: "https://s2", ...hdStream },
    { serverIndex: 3, url: "https://s3", ...uhdStream },
  ]);

  assert.equal(best?.serverIndex, 3);
  assert.equal(best?.detectedQuality, "4K");

  // Without 4K, 1080p HD beats CAM even if CAM has a lower server index
  const bestNo4k = pickBestCamCandidate([
    { serverIndex: 0, url: "https://s0", ...dead },
    { serverIndex: 1, url: "https://s1", ...camStream },
    { serverIndex: 2, url: "https://s2", ...hdStream },
  ]);
  assert.equal(bestNo4k?.serverIndex, 2);
  assert.equal(bestNo4k?.detectedQuality, "HD");
});

test("pickBestCamCandidate falls back to first buildable main server when all server-side probes fail", () => {
  const best = pickBestCamCandidate([
    { serverIndex: 0, url: "", working: false, score: -1 },
    { serverIndex: 1, url: "https://s1", working: false, score: -1 },
    { serverIndex: 2, url: "https://s2", working: false, score: -1 },
  ]);
  assert.equal(best?.serverIndex, 1);
  assert.equal(best?.url, "https://s1");
});
