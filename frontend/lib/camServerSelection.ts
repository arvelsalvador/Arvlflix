import type { Movie } from "@/types/movie";
import type { SeriesShow } from "@/types/series";
import type { AnimeShow } from "@/types/anime";
import {
  resolveAnimeResolution,
  resolveMovieResolution,
  resolveSeriesResolution,
} from "@/lib/mediaQuality";

export const MAIN_MOVIE_TV_SERVER_COUNT = 4;
export const MAIN_ANIME_SERVER_COUNT = 5;

export type CamDetectedQuality = "4K" | "HD" | "CAM" | "UNKNOWN";

export interface CamProbeInput {
  ok: boolean;
  status: number;
  html: string;
  isMissing: boolean;
  serverIndex: number;
  latencyMs: number;
  serverName?: string;
  preferAnimeAudio?: "sub" | "dub";
}

export interface CamProbeScore {
  working: boolean;
  score: number;
  detectedQuality: CamDetectedQuality;
}

export interface CamServerCandidate {
  serverIndex: number;
  serverName: string;
  serverUrl: string;
  url: string;
  supportsSubtitles: boolean;
  working: boolean;
  score: number;
  detectedQuality: CamDetectedQuality;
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
  detectedQuality?: CamDetectedQuality;
  camAutoSelected?: boolean;
  error?: string;
}

const BOT_BLOCK_RE =
  /<title[^>]*>[^<]*(?:just a moment|attention required|access denied|ddos-guard|checking your browser)[^<]*<\/title>|cf-error-details|cf-browser-verification/i;
const CAM_SIGNAL_RE =
  /\b(cam|camrip|hdcam|hd-?ts|telesync|telecine|workprint|dvdscr|screener)\b/i;
const FOUR_K_SIGNAL_RE = /\b(2160p|4k|uhd|ultra\s*hd)\b/i;
const FULL_HD_SIGNAL_RE = /\b(1080p|fhd|full\s*hd)\b/i;
const HD_SIGNAL_RE = /\b(720p|hdrip|web-?dl|bluray|blu-ray|\bhd\b)\b/i;
const PLAYER_STREAM_SIGNAL_RE =
  /(\.m3u8|hls\.js|jwplayer|artplayer|plyr|video\.js|videojs|<video\b|"sources"\s*:|playlist|stream)/i;

export function isCamMovie(
  movie?: Pick<Movie, "quality" | "torrents"> | null
): boolean {
  return resolveMovieResolution(movie) === "CAM";
}

export function isCamSeries(
  show?: Pick<SeriesShow, "quality"> | null
): boolean {
  return resolveSeriesResolution(show) === "CAM";
}

export function isCamAnime(
  show?: Pick<AnimeShow, "quality"> | null
): boolean {
  return resolveAnimeResolution(show) === "CAM";
}

export function isBotChallengeHtml(html: string): boolean {
  if (!html) return false;
  return BOT_BLOCK_RE.test(html);
}

/**
 * Score an embed server probe response for CAM playback.
 * Prioritizes verified working servers with the highest detected HD/4K quality,
 * demoting CAM-labeled streams when a cleaner HD stream is available.
 */
export function scoreCamServerProbe(input: CamProbeInput): CamProbeScore {
  if (
    !input.ok ||
    input.status < 200 ||
    input.status >= 400 ||
    input.isMissing ||
    isBotChallengeHtml(input.html)
  ) {
    return { working: false, score: -1, detectedQuality: "UNKNOWN" };
  }

  let score = 100;
  let detectedQuality: CamDetectedQuality = "UNKNOWN";
  const text = input.html || "";

  const hasCamSignal = CAM_SIGNAL_RE.test(text);
  const has4kSignal = FOUR_K_SIGNAL_RE.test(text);
  const has1080Signal = FULL_HD_SIGNAL_RE.test(text);
  const has720Signal = HD_SIGNAL_RE.test(text);

  if (has4kSignal && !hasCamSignal) {
    score += 45;
    detectedQuality = "4K";
  } else if (has1080Signal && !hasCamSignal) {
    score += 35;
    detectedQuality = "HD";
  } else if (has720Signal && !hasCamSignal) {
    score += 22;
    detectedQuality = "HD";
  } else if (hasCamSignal) {
    score -= 25;
    detectedQuality = "CAM";
  }

  if (PLAYER_STREAM_SIGNAL_RE.test(text)) {
    score += 15;
  }

  if (input.preferAnimeAudio && input.serverName) {
    const isDub = /\bdub\b/i.test(input.serverName);
    if (
      (input.preferAnimeAudio === "dub" && isDub) ||
      (input.preferAnimeAudio === "sub" && !isDub)
    ) {
      score += 12;
    }
  }

  // Gentle priority order and latency tie-breakers
  score += Math.max(0, 6 - input.serverIndex) * 3;
  if (input.latencyMs > 0 && input.latencyMs < 900) {
    score += 5;
  } else if (input.latencyMs > 0 && input.latencyMs < 1800) {
    score += 2;
  }

  return { working: true, score, detectedQuality };
}

/**
 * Pick the best working main server candidate by score (tie-breaking by index).
 * Falls back to the first buildable candidate if all server-side probes were blocked.
 */
export function pickBestCamCandidate<T extends Pick<CamServerCandidate, "serverIndex" | "working" | "score" | "url">>(
  candidates: readonly T[]
): T | null {
  const working = candidates
    .filter((c) => c.working && Boolean(c.url))
    .sort((a, b) => b.score - a.score || a.serverIndex - b.serverIndex);
  if (working.length > 0) return working[0];

  const fallback = candidates.find((c) => Boolean(c.url));
  return fallback ?? null;
}

/**
 * Separate client-side server-selection function used ONLY for CAM titles.
 * Scans all available main servers via `/api/universal?cam=1&server=auto`
 * and returns the best working, highest-quality server.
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
