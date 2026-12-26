import test from "node:test";
import assert from "node:assert/strict";
import {
  extractYearFromDate,
  formatDualResolution,
  formatResolutionTooltip,
  isCamResolution,
  parseResolutionLabel,
  parseResolutionTier,
  resolveAnimeResolution,
  resolveMovieResolution,
  resolveMovieResolutionSources,
  resolveSeriesResolution,
  resolveSportsResolution,
} from "./mediaQuality.ts";

test("parseResolutionTier distinguishes CAM, HD, and 4K and rejects unknown/SD", () => {
  assert.equal(parseResolutionTier("CAM"), "CAM");
  assert.equal(parseResolutionTier("HDCAM 1080p"), "CAM");
  assert.equal(parseResolutionTier("1080p HDTC"), "CAM");
  assert.equal(parseResolutionTier("1080p 1XBET"), "CAM");
  assert.equal(parseResolutionTier("TS"), "CAM");
  assert.equal(parseResolutionTier("Telesync"), "CAM");
  assert.equal(parseResolutionTier("HD"), "HD");
  assert.equal(parseResolutionTier("1080p"), "HD");
  assert.equal(parseResolutionTier("720p BluRay"), "HD");
  assert.equal(parseResolutionTier("4K"), "4K");
  assert.equal(parseResolutionTier("2160p"), "4K");
  assert.equal(parseResolutionTier("UHD"), "4K");
  assert.equal(parseResolutionTier("SD"), null);
  assert.equal(parseResolutionTier("480p"), null);
  assert.equal(parseResolutionTier(""), null);
  assert.equal(parseResolutionTier(null), null);
});

test("formatDualResolution combines different Torrent/Embedded tiers and deduplicates matching tiers", () => {
  // Different resolutions separated by slash (Torrent / Embedded)
  assert.equal(formatDualResolution("HD", "4K"), "HD/4K");
  assert.equal(formatDualResolution("CAM", "HD"), "CAM/HD");
  assert.equal(formatDualResolution("4K", "HD"), "4K/HD");
  assert.equal(formatDualResolution("CAM", "4K"), "CAM/4K");

  // Matching resolutions deduplicated
  assert.equal(formatDualResolution("HD", "HD"), "HD");
  assert.equal(formatDualResolution("4K", "4K"), "4K");
  assert.equal(formatDualResolution("CAM", "CAM"), "CAM");

  // Single available source or neither
  assert.equal(formatDualResolution("HD", null), "HD");
  assert.equal(formatDualResolution(null, "4K"), "4K");
  assert.equal(formatDualResolution(null, null), null);
});

test("parseResolutionLabel parses single and dual labels with deduplication", () => {
  assert.equal(parseResolutionLabel("HD/4K"), "HD/4K");
  assert.equal(parseResolutionLabel("CAM/HD"), "CAM/HD");
  assert.equal(parseResolutionLabel("1080p/2160p"), "HD/4K");
  assert.equal(parseResolutionLabel("HD/HD"), "HD");
  assert.equal(parseResolutionLabel("4K/4K"), "4K");
  assert.equal(parseResolutionLabel("CAM/CAM"), "CAM");
  assert.equal(parseResolutionLabel("1080p"), "HD");
  assert.equal(parseResolutionLabel("2160p"), "4K");
  assert.equal(parseResolutionLabel("HDCAM 1080p"), "CAM");
  assert.equal(parseResolutionLabel("SD"), null);
  assert.equal(parseResolutionLabel(null), null);

  assert.equal(isCamResolution("CAM"), true);
  assert.equal(isCamResolution("CAM/CAM"), true);
  assert.equal(isCamResolution("CAM/HD"), false);
  assert.equal(isCamResolution("HD/CAM"), true);
  assert.equal(isCamResolution("HD/4K"), false);
});

test("resolveMovieResolution supports dual-source display, avoids fake 4K default, and respects verified digital torrents", () => {
  assert.equal(resolveMovieResolution({ quality: "CAM", torrents: [] }), "CAM");
  assert.equal(resolveMovieResolution({ quality: "4K", torrents: [] }), "4K");
  assert.equal(resolveMovieResolution({ quality: "HD", torrents: [] }), "HD");

  // Unknown movies without verified torrents or embed stream omit badge (no fake 4K default)
  assert.equal(resolveMovieResolution({ torrents: [] }), null);

  // Torrent-only resolution accurately distinguishes HD vs 4K
  assert.equal(
    resolveMovieResolution({
      torrents: [
        { hash: "a", url: "", quality: "720p" },
        { hash: "b", url: "", quality: "1080p" },
      ],
    }),
    "HD"
  );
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

  // Unverified bare 1080p rip does not override TMDB CAM tag
  assert.equal(
    resolveMovieResolution({
      quality: "CAM",
      torrents: [{ hash: "a", url: "", quality: "1080p", type: "torrentio", title: "Movie.2026.1080p" }],
    }),
    "CAM"
  );
  // Verified WEB-DL 1080p torrent upgrades stale CAM tag to HD (not fake 4K)
  assert.equal(
    resolveMovieResolution({
      quality: "CAM",
      torrents: [{ hash: "a", url: "", quality: "1080p", type: "torrentio", title: "Movie.2026.1080p.WEB-DL" }],
    }),
    "HD"
  );

  // Dual-source Torrent / Embedded display
  assert.equal(
    resolveMovieResolution(
      { torrents: [{ hash: "a", url: "", quality: "1080p" }] },
      { embeddedResolution: "4K" }
    ),
    "HD/4K"
  );
  assert.equal(
    resolveMovieResolution(
      { torrents: [{ hash: "a", url: "", quality: "1080p" }] },
      { embeddedResolution: "HD" }
    ),
    "HD"
  );
  assert.equal(
    resolveMovieResolution(
      { torrents: [{ hash: "a", url: "", quality: "HDCAM" }] },
      { embeddedResolution: "HD" }
    ),
    "CAM/HD"
  );
  assert.equal(
    resolveMovieResolution(
      { torrents: [{ hash: "a", url: "", quality: "2160p" }] },
      { embeddedResolution: "4K" }
    ),
    "4K"
  );
  // When embed has no streaming sources (embeddedResolution: null), fall back to torrent-only or omit
  assert.equal(
    resolveMovieResolution(
      { torrents: [{ hash: "a", url: "", quality: "1080p" }] },
      { embeddedResolution: null }
    ),
    "HD"
  );
  assert.equal(
    resolveMovieResolution({ torrents: [] }, { embeddedResolution: null }),
    null
  );

  const dualSources = resolveMovieResolutionSources(
    { torrents: [{ hash: "a", url: "", quality: "1080p" }] },
    { embeddedResolution: "4K" }
  );
  assert.equal(formatResolutionTooltip(dualSources), "Torrent: HD / Embedded: 4K");
});

test("resolveSeriesResolution and resolveAnimeResolution support dual-source display and avoid fake 4K default", () => {
  assert.equal(resolveSeriesResolution({ quality: "4K" }), "4K");
  assert.equal(resolveSeriesResolution({ quality: "HD" }), "HD");
  assert.equal(resolveSeriesResolution({}), null);
  assert.equal(
    resolveSeriesResolution(
      {},
      {
        torrents: [{ quality: "1080p", title: "Show.S01E01.1080p" }],
        embeddedResolution: "4K",
      }
    ),
    "HD/4K"
  );
  assert.equal(
    resolveSeriesResolution(
      {},
      {
        torrents: [{ quality: "1080p", title: "Show.S01E01.1080p" }],
        embeddedResolution: "HD",
      }
    ),
    "HD"
  );

  assert.equal(resolveAnimeResolution({ quality: "CAM" }), "CAM");
  assert.equal(resolveAnimeResolution({}), null);
  assert.equal(
    resolveAnimeResolution(
      {},
      {
        torrents: [{ quality: "1080p", title: "Anime.01.1080p" }],
        embeddedResolution: null,
      }
    ),
    "HD"
  );
});

test("resolveSportsResolution distinguishes HD vs 4K streams and returns null when SD-only or missing", () => {
  assert.equal(
    resolveSportsResolution({
      embed_streams: [
        { label: "Server 1", url: "https://a", quality: "SD" },
        { label: "Server 2", url: "https://b", quality: "HD" },
      ],
    }),
    "HD"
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
