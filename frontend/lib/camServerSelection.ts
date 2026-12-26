import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";
import {
  parseResolutionTier,
  resolveAnimeResolutionSources,
  resolveMovieResolutionSources,
  resolveSeriesResolutionSources,
  type ResolutionTier,
} from "@/lib/mediaQuality";

export const MAIN_MOVIE_TV_SERVER_COUNT = 4;
export const MAIN_ANIME_SERVER_COUNT = 5;

/**
 * Preferred scan/failover order across main servers for CAM titles:
 * - Movies/TV: BingeAPI (0, live telemetry) -> EmbedWave (2, autoplays) ->
 *   VidLink (3, PLAYER_EVENT telemetry) -> VidPro (1, manual click-play).
 * - Anime Sub: MegaPlay Sub (0) -> BingeAPI (1) -> EmbedWave (3) -> VidPro (2) -> MegaPlay Dub (4).
 * - Anime Dub: MegaPlay Dub (4) -> BingeAPI (1) -> EmbedWave (3) -> VidPro (2) -> MegaPlay Sub (0).
 */
export const CAM_MOVIE_TV_SERVER_ORDER = [0, 2, 3, 1] as const;
export const CAM_ANIME_SUB_SERVER_ORDER = [0, 1, 3, 2, 4] as const;
export const CAM_ANIME_DUB_SERVER_ORDER = [4, 1, 3, 2, 0] as const;

/**
 * Preferred failover order across main servers for regular (non-CAM) titles:
 * tries both telemetry-monitored servers first (BingeAPI -> VidLink) so titles
 * missing on BingeAPI can keep auto-failing over cleanly before landing on
 * EmbedWave -> VidPro.
 */
export const STANDARD_MOVIE_TV_SERVER_ORDER = [0, 3, 2, 1] as const;

export function getCamMainServerOrder(
  type: "movie" | "tv" | "anime",
  preferAnimeAudio?: "sub" | "dub"
): readonly number[] {
  if (type === "anime") {
    return preferAnimeAudio === "dub"
      ? CAM_ANIME_DUB_SERVER_ORDER
      : CAM_ANIME_SUB_SERVER_ORDER;
  }
  return CAM_MOVIE_TV_SERVER_ORDER;
}

export function getStandardMainServerOrder(
  type: "movie" | "tv" | "anime",
  preferAnimeAudio?: "sub" | "dub"
): readonly number[] {
  if (type === "anime") {
    return preferAnimeAudio === "dub"
      ? CAM_ANIME_DUB_SERVER_ORDER
      : CAM_ANIME_SUB_SERVER_ORDER;
  }
  return STANDARD_MOVIE_TV_SERVER_ORDER;
}

/**
 * Main server indices whose iframe reliably emits postMessage playback/ready
 * telemetry when a stream loads, so silence past timeout means no stream loaded.
 */
export function serverEmitsPlaybackTelemetry(
  type: "movie" | "tv" | "anime",
  serverIndex: number
): boolean {
  if (type === "anime") {
    // BingeAPI is index 1 in ANIME_SERVERS
    return serverIndex === 1;
  }
  // BingeAPI (0) and VidLink (3) in MOVIE_SERVERS / TV_SERVERS
  return serverIndex === 0 || serverIndex === 3;
}

export interface CamProbeInput {
  ok: boolean;
  status: number;
  html: string;
  isMissing: boolean;
  serverIndex: number;
  priorityRank: number;
  latencyMs: number;
}

export interface CamProbeScore {
  working: boolean;
  score: number;
}

export interface CamServerCandidate {
  serverIndex: number;
  priorityRank: number;
  serverName: string;
  serverUrl: string;
  url: string;
  supportsSubtitles: boolean;
  working: boolean;
  score: number;
}

export interface CamServerSelectRequest {
  id: string;
  type: "movie" | "tv" | "anime";
  season?: number | string | null;
  episode?: number | string | null;
  subLang?: string | null;
  audio?: "sub" | "dub";
  signal?: AbortSignal;
}

export interface CamServerSelectResult {
  success: boolean;
  url?: string;
  serverIndex?: number;
  serverName?: string;
  availableServerIndices?: number[];
  deadServerIndices?: number[];
  supportsSubtitles?: boolean;
  camAutoSelected?: boolean;
  error?: string;
}

const BOT_BLOCK_RE =
  /<title[^>]*>[^<]*(?:just a moment|attention required|access denied|ddos-guard|checking your browser)[^<]*<\/title>|cf-error-details|cf-browser-verification/i;

export function isCamMovie(
  movie?: Pick<
    Movie,
    "quality" | "torrents" | "torrent_quality" | "embedded_quality"
  > | null
): boolean {
  const sources = resolveMovieResolutionSources(movie);
  return (
    sources.embedded === "CAM" ||
    (sources.embedded === null && sources.torrent === "CAM")
  );
}

export function isCamSeries(
  show?: Pick<
    SeriesShow,
    "quality" | "torrent_quality" | "embedded_quality"
  > | null
): boolean {
  const sources = resolveSeriesResolutionSources(show);
  return (
    sources.embedded === "CAM" ||
    (sources.embedded === null && sources.torrent === "CAM")
  );
}

export function isCamAnime(
  show?: Pick<
    AnimeShow,
    "quality" | "torrent_quality" | "embedded_quality"
  > | null
): boolean {
  const sources = resolveAnimeResolutionSources(show);
  return (
    sources.embedded === "CAM" ||
    (sources.embedded === null && sources.torrent === "CAM")
  );
}

export function isBotChallengeHtml(html: string): boolean {
  if (!html) return false;
  return BOT_BLOCK_RE.test(html);
}

/**
 * Evaluate server-side reachability for an embed URL without trusting static
 * SPA template keywords (which falsely favor shells mentioning 4K/1080p even
 * when the title shows "Not available yet"). Reachable servers are ranked by
 * CAM priority order (BingeAPI -> EmbedWave -> VidLink -> VidPro).
 */
export function scoreCamServerProbe(input: CamProbeInput): CamProbeScore {
  if (
    !input.ok ||
    input.status < 200 ||
    input.status >= 400 ||
    input.isMissing ||
    isBotChallengeHtml(input.html)
  ) {
    return { working: false, score: -1 };
  }

  // Strictly honor CAM priority rank so SPA HTML boilerplate never overrides order.
  const score = 1000 - input.priorityRank * 50;
  return { working: true, score };
}

/**
 * Pick the highest-priority working main server candidate.
 * Falls back to the first buildable candidate in CAM priority order if all
 * server-side probes were blocked.
 */
export function pickBestCamCandidate<
  T extends Pick<CamServerCandidate, "serverIndex" | "priorityRank" | "working" | "score" | "url">,
>(candidates: readonly T[]): T | null {
  const working = candidates
    .filter((c) => c.working && Boolean(c.url))
    .sort((a, b) => b.score - a.score || a.priorityRank - b.priorityRank);
  if (working.length > 0) return working[0];

  const fallback = [...candidates]
    .filter((c) => Boolean(c.url))
    .sort((a, b) => a.priorityRank - b.priorityRank);
  return fallback[0] ?? null;
}

// Only actual media playback/metadata events prove a video source loaded.
// Generic shell events like "ready", "loaded", or "play" are excluded so an
// empty player showing "No streaming sources available" never cancels failover.
const MEDIA_PLAYBACK_EVENTS = new Set([
  "playing",
  "canplay",
  "loadeddata",
  "loadedmetadata",
]);

const NUMERIC_PROGRESS_EVENTS = new Set([
  "time",
  "timeupdate",
  "duration",
]);

const ERROR_EVENTS = new Set([
  "error",
  "media_error",
  "player_error",
  "stream_error",
  "playback_error",
  "load_error",
  "not_found",
  "notfound",
  "unavailable",
  "no_sources",
  "nosources",
  "no_streaming_sources",
  "failed",
  "fatal",
]);

/**
 * Classify cross-origin embed iframe postMessage payloads for client-side CAM
 * health monitoring & automatic failover.
 */
export function parseCamEmbedHealthEvent(rawData: unknown): "ready" | "error" | null {
  let payload: unknown = rawData;
  if (typeof payload === "string") {
    const trimmed = payload.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        payload = JSON.parse(trimmed);
      } catch {
        return null;
      }
    } else {
      const lower = trimmed.toLowerCase();
      if (ERROR_EVENTS.has(lower)) return "error";
      if (MEDIA_PLAYBACK_EVENTS.has(lower)) return "ready";
      return null;
    }
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const nested =
    record.data && typeof record.data === "object" && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : null;

  const eventCandidates = [
    record.event,
    record.type,
    record.status,
    nested?.event,
    nested?.type,
    nested?.state,
    nested?.status,
  ];

  for (const ev of eventCandidates) {
    if (typeof ev !== "string") continue;
    const norm = ev.trim().toLowerCase();
    if (ERROR_EVENTS.has(norm)) return "error";
  }

  // BingeAPI official player protocol
  if (record.source === "bingeapi_player" && typeof record.event === "string") {
    const ev = record.event.trim().toLowerCase();
    if (ERROR_EVENTS.has(ev)) return "error";
    if (NUMERIC_PROGRESS_EVENTS.has(ev)) {
      const val = Number(record.info);
      return Number.isFinite(val) && val > 0 ? "ready" : null;
    }
    if (MEDIA_PLAYBACK_EVENTS.has(ev)) return "ready";
    return null;
  }

  // Generic PLAYER_EVENT (VidLink / VidFast / etc.)
  if (record.type === "PLAYER_EVENT" && nested) {
    const ev = typeof nested.event === "string" ? nested.event.trim().toLowerCase() : "";
    if (ERROR_EVENTS.has(ev)) return "error";
    if (NUMERIC_PROGRESS_EVENTS.has(ev)) {
      const val = Number(nested.duration ?? nested.currentTime ?? nested.time);
      return Number.isFinite(val) && val > 0 ? "ready" : null;
    }
    if (MEDIA_PLAYBACK_EVENTS.has(ev)) return "ready";
    return null;
  }

  for (const ev of eventCandidates) {
    if (typeof ev !== "string") continue;
    const norm = ev.trim().toLowerCase();
    if (MEDIA_PLAYBACK_EVENTS.has(norm)) return "ready";
  }

  return null;
}

const QUALITY_EVENT_NAMES = new Set([
  "quality",
  "qualitychange",
  "quality_change",
  "resolution",
  "resolutionchange",
  "level",
  "levelswitched",
  "level_switched",
]);

function heightToResolutionTier(raw: unknown): ResolutionTier | null {
  const height = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(height) || height <= 0) return null;
  if (height >= 2000) return "4K";
  if (height >= 700) return "HD";
  return null;
}

/**
 * Extract a normalized embedded resolution tier (`4K` / `HD` / `CAM`) from
 * cross-origin embed player postMessage payloads when quality or videoHeight
 * metadata is reported.
 */
export function parseEmbedResolutionEvent(rawData: unknown): ResolutionTier | null {
  let payload: unknown = rawData;
  if (typeof payload === "string") {
    const trimmed = payload.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        payload = JSON.parse(trimmed);
      } catch {
        return null;
      }
    } else {
      return null;
    }
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const nested =
    record.data && typeof record.data === "object" && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : null;

  const stringCandidates = [
    record.quality,
    record.resolution,
    record.currentQuality,
    record.level,
    nested?.quality,
    nested?.resolution,
    nested?.currentQuality,
    nested?.level,
  ];
  for (const candidate of stringCandidates) {
    if (typeof candidate === "string") {
      const tier = parseResolutionTier(candidate);
      if (tier) return tier;
    }
  }

  const heightCandidates = [
    record.videoHeight,
    record.height,
    record.resolutionHeight,
    nested?.videoHeight,
    nested?.height,
    nested?.resolutionHeight,
  ];
  for (const candidate of heightCandidates) {
    const tier = heightToResolutionTier(candidate);
    if (tier) return tier;
  }

  const evName = [record.event, record.type, nested?.event, nested?.type]
    .find((v): v is string => typeof v === "string")
    ?.trim()
    .toLowerCase();

  if (evName && QUALITY_EVENT_NAMES.has(evName)) {
    const infoCandidates = [record.info, record.value, nested?.info, nested?.value];
    for (const candidate of infoCandidates) {
      if (typeof candidate === "string") {
        const tier = parseResolutionTier(candidate);
        if (tier) return tier;
      }
      const fromHeight = heightToResolutionTier(candidate);
      if (fromHeight) return fromHeight;
    }
  }

  return null;
}

/**
 * Separate client-side server-selection function used ONLY for CAM titles.
 * Scans all available main servers via `/api/universal?cam=1&server=auto`
 * and returns the highest-priority reachable server plus failover order.
 */
export async function selectBestCamEmbedServer(
  req: CamServerSelectRequest
): Promise<CamServerSelectResult> {
  const params = new URLSearchParams({
    id: req.id,
    type: req.type,
    server: "auto",
    cam: "1",
  });
  if (
    req.type === "tv" &&
    req.season !== undefined &&
    req.season !== null &&
    String(req.season).trim() !== ""
  ) {
    params.set("season", String(req.season));
  }
  if (
    (req.type === "tv" || req.type === "anime") &&
    req.episode !== undefined &&
    req.episode !== null &&
    String(req.episode).trim() !== ""
  ) {
    params.set("episode", String(req.episode));
  }
  if (req.subLang) {
    params.set("sub", req.subLang);
  }
  if (req.audio) {
    params.set("audio", req.audio);
  }

  const res = await fetch(`/api/universal?${params.toString()}`, {
    signal: req.signal,
  });
  const data = (await res.json().catch(() => null)) as CamServerSelectResult | null;
  if (!res.ok || !data?.success || !data?.url) {
    return {
      success: false,
      error: data?.error || "No working server found for this CAM title.",
    };
  }
  return data;
}
