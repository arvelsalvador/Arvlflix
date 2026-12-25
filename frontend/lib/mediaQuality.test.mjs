import test from "node:test";
import assert from "node:assert/strict";
import {
  extractYearFromDate,
  parseResolutionTier,
  resolveAnimeResolution,
  resolveMovieResolution,
  resolveSeriesResolution,
  resolveSportsResolution,
} from "./mediaQuality.ts";

test("parseResolutionTier classifies CAM, maps HD to 4K, and rejects unknown/SD", () => {
  assert.equal(parseResolutionTier("CAM"), "CAM");
  assert.equal(parseResolutionTier("HDCAM 1080p"), "CAM");
  assert.equal(parseResolutionTier("1080p HDTC"), "CAM");
  assert.equal(parseResolutionTier("1080p 1XBET"), "CAM");
  assert.equal(parseResolutionTier("TS"), "CAM");
  assert.equal(parseResolutionTier("Telesync"), "CAM");
  assert.equal(parseResolutionTier("HD"), "4K");
  assert.equal(parseResolutionTier("1080p"), "4K");
  assert.equal(parseResolutionTier("720p BluRay"), "4K");
  assert.equal(parseResolutionTier("4K"), "4K");
  assert.equal(parseResolutionTier("2160p"), "4K");
  assert.equal(parseResolutionTier("UHD"), "4K");
  assert.equal(parseResolutionTier("SD"), null);
  assert.equal(parseResolutionTier("480p"), null);
  assert.equal(parseResolutionTier(""), null);
  assert.equal(parseResolutionTier(null), null);
});

test("resolveMovieResolution picks highest tier across torrents and respects explicit CAM/4K", () => {
  assert.equal(resolveMovieResolution({ quality: "CAM", torrents: [] }), "CAM");
  assert.equal(resolveMovieResolution({ quality: "4K", torrents: [] }), "4K");
  assert.equal(resolveMovieResolution({ quality: "HD", torrents: [] }), "4K");
  assert.equal(
    resolveMovieResolution({
      torrents: [
        { hash: "a", url: "", quality: "720p" },
        { hash: "b", url: "", quality: "2160p" },
      ],
    }),
    "4K"
  );
  assert.equal(
    resolveMovieResolution({
      torrents: [{ hash: "a", url: "", quality: "HDCAM", title: "Movie HDCAM" }],
    }),
    "CAM"
  );
  assert.equal(
    resolveMovieResolution({
      quality: "CAM",
      torrents: [{ hash: "a", url: "", quality: "1080p", type: "torrentio", title: "Movie.2026.1080p" }],
    }),
    "CAM"
  );
  assert.equal(
    resolveMovieResolution({
      quality: "CAM",
      torrents: [{ hash: "a", url: "", quality: "1080p", type: "torrentio", title: "Movie.2026.1080p.WEB-DL" }],
    }),
    "4K"
  );
  assert.equal(resolveMovieResolution({ torrents: [] }), "4K");
});

test("resolveSeriesResolution and resolveAnimeResolution honor explicit quality and default to 4K", () => {
  assert.equal(resolveSeriesResolution({ quality: "4K" }), "4K");
  assert.equal(resolveSeriesResolution({ quality: "HD" }), "4K");
  assert.equal(resolveSeriesResolution({}), "4K");
  assert.equal(resolveAnimeResolution({ quality: "CAM" }), "CAM");
  assert.equal(resolveAnimeResolution({}), "4K");
});

test("resolveSportsResolution maps HD/4K streams to 4K and returns null when SD-only or missing", () => {
  assert.equal(
    resolveSportsResolution({
      embed_streams: [
        { label: "Server 1", url: "https://a", quality: "SD" },
        { label: "Server 2", url: "https://b", quality: "HD" },
      ],
    }),
    "4K"
  );
  assert.equal(
    resolveSportsResolution({
      embed_streams: [{ label: "UHD 4K Feed", url: "https://a", quality: "HD" }],
    }),
    "4K"
  );
  assert.equal(
    resolveSportsResolution({
      embed_streams: [{ label: "Backup", url: "https://a", quality: "SD" }],
    }),
    null
  );
  assert.equal(resolveSportsResolution({ embed_streams: [] }), null);
});

test("extractYearFromDate parses numbers, ISO dates, and rejects invalid values", () => {
  assert.equal(extractYearFromDate(2026), 2026);
  assert.equal(extractYearFromDate("2026-12-25T18:00:00.000Z"), 2026);
  assert.equal(extractYearFromDate("2025"), 2025);
  assert.equal(extractYearFromDate(0), null);
  assert.equal(extractYearFromDate(""), null);
  assert.equal(extractYearFromDate(null), null);
});
