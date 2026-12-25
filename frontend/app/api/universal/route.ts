// frontend/app/api/universal/route.ts
import { NextResponse } from 'next/server';
import {
  getCamMainServerOrder,
  MAIN_ANIME_SERVER_COUNT,
  MAIN_MOVIE_TV_SERVER_COUNT,
  pickBestCamCandidate,
  scoreCamServerProbe,
  type CamServerCandidate,
} from '@/lib/camServerSelection';

interface AnimeExternalMapping {
  tmdbId: string | null;
  imdbId: string | null;
  malId: number | null;
  isMovie: boolean;
  seasonNumber: number;
}

export interface EmbedServer {
  name: string;
  url: string;
  idType?: 'imdb' | 'tmdb' | 'tmdb_or_imdb';
  episodeSep?: '-' | '/';
  movieTemplate?: (id: string) => string;
  tvTemplate?: (id: string, season: string, episode: string) => string;
  animeTemplate?: (
    id: string,
    ep: string,
    malId?: number | null,
    mapping?: AnimeExternalMapping | null
  ) => string;
  needsMalId?: boolean;
  needsAnimeMapping?: boolean;
  subtitleParam?: 'ds_lang' | 'sub';
}

const DEFAULT_SUBTITLE_LANG = 'en';
const EMBEDWAVE_QUERY =
  'server=awsply&one_server=true&lang=en&autoplay=1&disable_app_ad=true&disable_dl_button=true';

// Ordered best to last and grouped by section:
// 0..3: Main default servers (clean / working)
// 4..8: Alternative servers (full of ads; Vidora has minimal ads)
const MOVIE_SERVERS: EmbedServer[] = [
  // Main default servers
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/movie', idType: 'tmdb_or_imdb' },
  {
    name: 'VidPro',
    url: 'https://player.vidmario.net/embed/movie',
    idType: 'tmdb',
    movieTemplate: (id) => `https://player.vidmario.net/embed/movie/${id}?autoplay=false`,
  },
  {
    name: 'EmbedWave',
    url: 'https://web.nxsha.app/embed/movie',
    idType: 'tmdb',
    movieTemplate: (id) => `https://web.nxsha.app/embed/movie/${id}?${EMBEDWAVE_QUERY}`,
  },
  { name: 'VidLink', url: 'https://vidlink.pro/movie', idType: 'tmdb', subtitleParam: 'ds_lang' },
  // Alternative servers (full of ads; Vidora has minimal ads)
  { name: 'VidFast', url: 'https://vidfast.pro/movie', subtitleParam: 'sub' },
  { name: 'CineSrc', url: 'https://cinesrc.st/embed/movie', idType: 'tmdb_or_imdb' },
  { name: 'VidRock', url: 'https://vidrock.net/movie', idType: 'tmdb' },
  { name: 'VixSrc', url: 'https://vixsrc.to/movie', idType: 'tmdb' },
  { name: 'Vidora', url: 'https://vidora.ac/movie', idType: 'tmdb' },
];

const TV_SERVERS: EmbedServer[] = [
  // Main default servers
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/tv', idType: 'tmdb_or_imdb', episodeSep: '/' },
  {
    name: 'VidPro',
    url: 'https://player.vidmario.net/embed/tv',
    idType: 'tmdb',
    episodeSep: '/',
    tvTemplate: (id, s, e) =>
      `https://player.vidmario.net/embed/tv/${id}/${s}/${e}?autoplay=false`,
  },
  {
    name: 'EmbedWave',
    url: 'https://web.nxsha.app/embed/tv',
    idType: 'tmdb',
    episodeSep: '/',
    tvTemplate: (id, s, e) => `https://web.nxsha.app/embed/tv/${id}/${s}/${e}?${EMBEDWAVE_QUERY}`,
  },
  { name: 'VidLink', url: 'https://vidlink.pro/tv', idType: 'tmdb', episodeSep: '/', subtitleParam: 'ds_lang' },
  // Alternative servers (full of ads; Vidora has minimal ads)
  { name: 'VidFast', url: 'https://vidfast.pro/tv', episodeSep: '/', subtitleParam: 'sub' },
  {
    name: 'CineSrc',
    url: 'https://cinesrc.st/embed/tv',
    idType: 'tmdb_or_imdb',
    tvTemplate: (id, s, e) => `https://cinesrc.st/embed/tv/${id}?s=${s}&e=${e}`,
  },
  { name: 'VidRock', url: 'https://vidrock.net/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VixSrc', url: 'https://vixsrc.to/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'Vidora', url: 'https://vidora.ac/tv', idType: 'tmdb', episodeSep: '/' },
];

// Main default servers (working / clean): MegaPlay Sub, BingeAPI, VidPro, EmbedWave, MegaPlay Dub
// Alternative servers (full of ads): CineSrc, VidNest
const ANIME_SERVERS: EmbedServer[] = [
  // Main default servers (working / clean)
  {
    name: 'MegaPlay Sub',
    url: 'https://megaplay.buzz/stream/ani',
    animeTemplate: (id, ep) => `https://megaplay.buzz/stream/ani/${id}/${ep}/sub`,
  },
  {
    name: 'BingeAPI',
    url: 'https://bingeapi.st/embed/tv',
    needsAnimeMapping: true,
    animeTemplate: (_id, ep, _malId, mapping) => {
      const targetId = mapping?.tmdbId || mapping?.imdbId;
      if (!targetId) return '';
      if (mapping?.isMovie) return `https://bingeapi.st/embed/movie/${encodeURIComponent(targetId)}`;
      const s = mapping?.seasonNumber && mapping.seasonNumber > 0 ? mapping.seasonNumber : 1;
      return `https://bingeapi.st/embed/tv/${encodeURIComponent(targetId)}/${s}/${ep}`;
    },
  },
  {
    name: 'VidPro',
    url: 'https://player.vidmario.net/embed/tv',
    needsAnimeMapping: true,
    animeTemplate: (_id, ep, _malId, mapping) => {
      const targetId = mapping?.tmdbId;
      if (!targetId) return '';
      if (mapping?.isMovie) {
        return `https://player.vidmario.net/embed/movie/${encodeURIComponent(targetId)}?autoplay=false`;
      }
      const s = mapping?.seasonNumber && mapping.seasonNumber > 0 ? mapping.seasonNumber : 1;
      return `https://player.vidmario.net/embed/tv/${encodeURIComponent(targetId)}/${s}/${ep}?autoplay=false`;
    },
  },
  {
    name: 'EmbedWave',
    url: 'https://web.nxsha.app/embed/tv',
    needsAnimeMapping: true,
    animeTemplate: (_id, ep, _malId, mapping) => {
      const targetId = mapping?.tmdbId;
      if (!targetId) return '';
      if (mapping?.isMovie) return `https://web.nxsha.app/embed/movie/${encodeURIComponent(targetId)}?${EMBEDWAVE_QUERY}`;
      const s = mapping?.seasonNumber && mapping.seasonNumber > 0 ? mapping.seasonNumber : 1;
      return `https://web.nxsha.app/embed/tv/${encodeURIComponent(targetId)}/${s}/${ep}?${EMBEDWAVE_QUERY}`;
    },
  },
  {
    name: 'MegaPlay Dub',
    url: 'https://megaplay.buzz/stream/ani',
    animeTemplate: (id, ep) => `https://megaplay.buzz/stream/ani/${id}/${ep}/dub`,
  },
  // Alternative servers (full of ads)
  {
    name: 'CineSrc',
    url: 'https://cinesrc.st/embed/tv',
    needsAnimeMapping: true,
    animeTemplate: (_id, ep, _malId, mapping) => {
      const targetId = mapping?.tmdbId || mapping?.imdbId;
      if (!targetId) return '';
      if (mapping?.isMovie) return `https://cinesrc.st/embed/movie/${encodeURIComponent(targetId)}`;
      const s = mapping?.seasonNumber && mapping.seasonNumber > 0 ? mapping.seasonNumber : 1;
      return `https://cinesrc.st/embed/tv/${encodeURIComponent(targetId)}?s=${s}&e=${ep}`;
    },
  },
  {
    name: 'VidNest',
    url: 'https://vidnest.fun/anime',
    animeTemplate: (id, ep) => `https://vidnest.fun/anime/${id}/${ep}/sub`,
  },
];

function normalizeSubtitleParam(raw: string | null): string {
  if (!raw) return DEFAULT_SUBTITLE_LANG;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return DEFAULT_SUBTITLE_LANG;
  if (trimmed === 'off') return '';
  if (/^[a-z]{2,3}(?:-[a-z]{2})?$/.test(trimmed)) return trimmed;
  return DEFAULT_SUBTITLE_LANG;
}

function appendSubtitleParam(
  rawUrl: string,
  subtitleParam?: 'ds_lang' | 'sub',
  lang = DEFAULT_SUBTITLE_LANG
): string {
  if (!subtitleParam || !lang) return rawUrl;
  const sep = rawUrl.includes('?') ? '&' : '?';
  return `${rawUrl}${sep}${subtitleParam}=${encodeURIComponent(lang)}`;
}

function applySubtitleLangToUrl(
  rawUrl: string,
  subtitleParam?: 'ds_lang' | 'sub',
  lang = DEFAULT_SUBTITLE_LANG
): string {
  if (!subtitleParam) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (!lang) {
      parsed.searchParams.delete(subtitleParam);
    } else {
      parsed.searchParams.set(subtitleParam, lang);
    }
    return parsed.toString();
  } catch {
    return appendSubtitleParam(rawUrl, subtitleParam, lang);
  }
}

function buildServerUrl(
  entry: EmbedServer,
  imdbId: string,
  type: 'movie' | 'tv' | 'anime',
  season?: string | null,
  episode?: string | null,
  malId?: number | null,
  tmdbId?: string | null,
  subLang = DEFAULT_SUBTITLE_LANG,
  animeMapping?: AnimeExternalMapping | null
): string {
  if (type === 'anime' && entry.animeTemplate) {
    const ep =
      episode && /^\d+$/.test(episode) && Number(episode) > 0 ? episode : '1';
    const built = entry.animeTemplate(
      encodeURIComponent(imdbId),
      ep,
      malId,
      animeMapping
    );
    if (!built) return '';
    return appendSubtitleParam(built, entry.subtitleParam, subLang);
  }

  let effectiveId = imdbId;
  if (entry.idType === 'tmdb') {
    if (!tmdbId) return '';
    effectiveId = tmdbId;
  } else if (entry.idType === 'tmdb_or_imdb') {
    effectiveId = tmdbId || imdbId;
  }

  if (type === 'movie' && entry.movieTemplate) {
    return appendSubtitleParam(
      entry.movieTemplate(encodeURIComponent(effectiveId)),
      entry.subtitleParam,
      subLang
    );
  }
  if (
    type === 'tv' &&
    entry.tvTemplate &&
    season &&
    episode &&
    /^\d+$/.test(season) &&
    /^\d+$/.test(episode) &&
    Number(season) > 0 &&
    Number(episode) > 0
  ) {
    return appendSubtitleParam(
      entry.tvTemplate(encodeURIComponent(effectiveId), season, episode),
      entry.subtitleParam,
      subLang
    );
  }
  const [base, query] = entry.url.split('?');
  let path = `${base}/${encodeURIComponent(effectiveId)}`;
  if (
    type === 'tv' &&
    season &&
    episode &&
    /^\d+$/.test(season) &&
    /^\d+$/.test(episode) &&
    Number(season) > 0 &&
    Number(episode) > 0
  ) {
    path += `/${season}${entry.episodeSep ?? '/'}${episode}`;
  }
  const url = query ? `${path}?${query}` : path;
  return appendSubtitleParam(url, entry.subtitleParam, subLang);
}

const PROBE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const PROBE_TIMEOUT_MS = 2500;

const ANILIST_API_URL = 'https://graphql.anilist.co';
const CINEMETA_META_BASE = 'https://v3-cinemeta.strem.io/meta';

interface TmdbCacheEntry {
  tmdbId: string | null;
  expiresAt: number;
}

const TMDB_CACHE_TTL_FOUND_MS = 6 * 60 * 60 * 1000;
const TMDB_CACHE_TTL_MISS_MS = 10 * 60 * 1000;
const MAX_TMDB_CACHE_ENTRIES = 500;
const TMDB_ID_CACHE = new Map<string, TmdbCacheEntry>();
const IN_FLIGHT_TMDB_LOOKUPS = new Map<string, Promise<string | null>>();

async function resolveTmdbId(
  imdbId: string,
  type: 'movie' | 'tv'
): Promise<string | null> {
  const trimmed = imdbId.trim();
  if (/^\d+$/.test(trimmed)) return trimmed;

  const cacheKey = `${type}:${trimmed.toLowerCase()}`;
  const cached = TMDB_ID_CACHE.get(cacheKey);
  if (cached) {
    if (Date.now() < cached.expiresAt) return cached.tmdbId;
    TMDB_ID_CACHE.delete(cacheKey);
  }

  const existing = IN_FLIGHT_TMDB_LOOKUPS.get(cacheKey);
  if (existing) return existing;

  const promise = (async (): Promise<string | null> => {
    try {
      const cinemetaType = type === 'tv' ? 'series' : 'movie';
      const res = await fetch(
        `${CINEMETA_META_BASE}/${cinemetaType}/${encodeURIComponent(trimmed)}.json`,
        {
          headers: { 'User-Agent': PROBE_USER_AGENT, Accept: 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        meta?: { moviedb_id?: number | string | null } | null;
      };
      const rawId = data?.meta?.moviedb_id;
      const numId = typeof rawId === 'number' ? rawId : Number.parseInt(String(rawId ?? ''), 10);
      return Number.isFinite(numId) && numId > 0 ? String(numId) : null;
    } catch {
      return null;
    }
  })();

  IN_FLIGHT_TMDB_LOOKUPS.set(cacheKey, promise);
  try {
    const tmdbId = await promise;
    if (TMDB_ID_CACHE.size >= MAX_TMDB_CACHE_ENTRIES && !TMDB_ID_CACHE.has(cacheKey)) {
      const oldestKey = TMDB_ID_CACHE.keys().next().value;
      if (oldestKey !== undefined) TMDB_ID_CACHE.delete(oldestKey);
    }
    TMDB_ID_CACHE.set(cacheKey, {
      tmdbId,
      expiresAt: Date.now() + (tmdbId ? TMDB_CACHE_TTL_FOUND_MS : TMDB_CACHE_TTL_MISS_MS),
    });
    return tmdbId;
  } finally {
    if (IN_FLIGHT_TMDB_LOOKUPS.get(cacheKey) === promise) {
      IN_FLIGHT_TMDB_LOOKUPS.delete(cacheKey);
    }
  }
}

function isPositiveInt(value?: string | null): value is string {
  return Boolean(value && /^\d+$/.test(value) && Number(value) > 0);
}

function isMissingMediaHtml(html: string): boolean {
  const trimmed = html.trim();
  if (trimmed.length < 120) return true;
  if (/<title[^>]*>[^<]*(?:\b404\b|not found|unavailable|error)[^<]*<\/title>/i.test(trimmed)) {
    return true;
  }
  if (
    /\b(?:media|movie|anime|episode|video|title|content|file|stream)\s+(?:not found|is unavailable|unavailable|removed|deleted|does not exist)\b/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (
    /\b(?:no (?:streaming\s+)?(?:sources?|streams?|episodes?)\s+(?:found|available)|not available yet|404\s+not\s+found|this media is unavailable|we\s+couldn'?t\s+find|please\s+check\s+back\s+another\s+time)\b/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

async function verifyAnimeEpisodeAvailability(
  animeId: string,
  episode?: string | null
): Promise<{ available: boolean; malId: number | null }> {
  if (!isPositiveInt(animeId) || !isPositiveInt(episode)) {
    return { available: false, malId: null };
  }

  const idNum = Number(animeId);
  const epNum = Number(episode);

  try {
    const res = await fetch(ANILIST_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': PROBE_USER_AGENT,
      },
      body: JSON.stringify({
        query: `query ($id: Int) {
          Media(id: $id, type: ANIME) {
            id
            idMal
            status
            episodes
            nextAiringEpisode {
              episode
            }
          }
        }`,
        variables: { id: idNum },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });

    if (!res.ok) return { available: false, malId: null };

    const payload = (await res.json()) as {
      data?: {
        Media?: {
          id?: number;
          idMal?: number | null;
          status?: string | null;
          episodes?: number | null;
          nextAiringEpisode?: { episode?: number | null } | null;
        } | null;
      };
    };

    const media = payload?.data?.Media;
    const malId = typeof media?.idMal === 'number' && media.idMal > 0 ? media.idMal : null;
    if (!media || media.id !== idNum) return { available: false, malId: null };
    if (media.status === 'NOT_YET_RELEASED' || media.status === 'CANCELLED') {
      return { available: false, malId };
    }

    const nextEp = media.nextAiringEpisode?.episode;
    if (typeof nextEp === 'number' && nextEp > 0 && epNum >= nextEp) {
      return { available: false, malId };
    }

    if (
      typeof media.episodes === 'number' &&
      media.episodes > 0 &&
      epNum > media.episodes
    ) {
      return { available: false, malId };
    }

    return { available: true, malId };
  } catch {
    return { available: false, malId: null };
  }
}

const ANILIST_MAPPING_CACHE = new Map<
  string,
  { mapping: AnimeExternalMapping; expiresAt: number }
>();
const ANILIST_MAPPING_TTL_MS = 6 * 60 * 60 * 1000;

async function resolveAnimeExternalMapping(
  anilistId: string,
  episode?: string | null
): Promise<AnimeExternalMapping> {
  const empty: AnimeExternalMapping = {
    tmdbId: null,
    imdbId: null,
    malId: null,
    isMovie: false,
    seasonNumber: 1,
  };
  const cleanId = anilistId.trim();
  if (!/^\d+$/.test(cleanId)) return empty;

  const epKey = episode && /^\d+$/.test(episode) ? episode : '1';
  const cacheKey = `${cleanId}:${epKey}`;
  const cached = ANILIST_MAPPING_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.mapping;
  }

  try {
    const res = await fetch(
      `https://api.ani.zip/mappings?anilist_id=${encodeURIComponent(cleanId)}`,
      {
        headers: { Accept: 'application/json', 'User-Agent': PROBE_USER_AGENT },
        cache: 'no-store',
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      }
    );
    if (!res.ok) return empty;
    const data = (await res.json()) as {
      mappings?: {
        themoviedb_id?: string | number | null;
        imdb_id?: string | null;
        mal_id?: number | null;
        type?: string | null;
      };
      episodes?: Record<
        string,
        { seasonNumber?: number | null; episodeNumber?: number | null }
      >;
    };
    const m = data?.mappings;
    const tmdbRaw = m?.themoviedb_id != null ? String(m.themoviedb_id).trim() : '';
    const tmdbId = /^\d+$/.test(tmdbRaw) ? tmdbRaw : null;
    const imdbRaw = typeof m?.imdb_id === 'string' ? m.imdb_id.trim() : '';
    const imdbId = /^tt\d+$/i.test(imdbRaw) ? imdbRaw : null;
    const malId = typeof m?.mal_id === 'number' && m.mal_id > 0 ? m.mal_id : null;
    const isMovie = String(m?.type || '').toUpperCase() === 'MOVIE';
    const epObj = data?.episodes?.[epKey] || data?.episodes?.['1'];
    const seasonNumber =
      typeof epObj?.seasonNumber === 'number' && epObj.seasonNumber > 0
        ? epObj.seasonNumber
        : 1;

    const mapping: AnimeExternalMapping = {
      tmdbId,
      imdbId,
      malId,
      isMovie,
      seasonNumber,
    };
    ANILIST_MAPPING_CACHE.set(cacheKey, {
      mapping,
      expiresAt: Date.now() + ANILIST_MAPPING_TTL_MS,
    });
    return mapping;
  } catch {
    return empty;
  }
}

async function verifyVidsrcShAvailability(
  imdbId: string,
  type: 'movie' | 'tv' | 'anime',
  season?: string | null,
  episode?: string | null
): Promise<boolean> {
  // vidsrc.sh/api.php only supports IMDb movie/tv lookups, not AniList anime IDs.
  if (type === 'anime') return false;
  try {
    const params = new URLSearchParams({
      type: type === 'tv' ? 'tv' : 'movie',
      imdb: imdbId,
    });
    if (
      type === 'tv' &&
      season &&
      episode &&
      /^\d+$/.test(season) &&
      /^\d+$/.test(episode) &&
      Number(season) > 0 &&
      Number(episode) > 0
    ) {
      params.set('season', season);
      params.set('episode', episode);
    }
    const res = await fetch(`https://data.vidsrc.sh/api.php?${params.toString()}`, {
      headers: {
        'User-Agent': PROBE_USER_AGENT,
        Referer: 'https://vidsrc.sh/',
      },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      status_code?: string | number;
      data?: Record<string, unknown> | null;
    };
    return String(data?.status_code) === '200' && Boolean(data?.data);
  } catch {
    return false;
  }
}

const CAM_PROBE_TIMEOUT_MS = 2800;
const CAM_PROBE_MAX_BYTES = 64 * 1024;
const CAM_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CAM_CACHE_ENTRIES = 200;

interface CamSelectionPayload {
  url: string;
  server: string;
  serverIndex: number;
  serverName: string;
  availableServerIndices: number[];
  deadServerIndices: number[];
  supportsSubtitles: boolean;
  camAutoSelected: true;
}

const CAM_SELECTION_CACHE = new Map<
  string,
  { payload: CamSelectionPayload; expiresAt: number }
>();

async function readCappedText(res: Response, maxBytes = CAM_PROBE_MAX_BYTES): Promise<string> {
  if (!res.body) return (await res.text().catch(() => '')).slice(0, maxBytes);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let out = '';
  let received = 0;
  try {
    while (received < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        received += value.byteLength;
        out += decoder.decode(value, { stream: true });
      }
    }
  } catch {
    // Ignore truncated stream reads
  } finally {
    void reader.cancel().catch(() => {});
  }
  return out.slice(0, maxBytes);
}

async function probeMainServerForCam(
  entry: EmbedServer,
  serverIndex: number,
  priorityRank: number,
  url: string
): Promise<CamServerCandidate> {
  if (!url) {
    return {
      serverIndex,
      priorityRank,
      serverName: entry.name,
      serverUrl: entry.url,
      url: '',
      supportsSubtitles: Boolean(entry.subtitleParam),
      working: false,
      score: -1,
    };
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': PROBE_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(CAM_PROBE_TIMEOUT_MS),
    });
    const html = res.ok ? await readCappedText(res) : '';
    const latencyMs = Date.now() - startedAt;
    const scored = scoreCamServerProbe({
      ok: res.ok,
      status: res.status,
      html,
      isMissing: isMissingMediaHtml(html),
      serverIndex,
      priorityRank,
      latencyMs,
    });
    return {
      serverIndex,
      priorityRank,
      serverName: entry.name,
      serverUrl: entry.url,
      url,
      supportsSubtitles: Boolean(entry.subtitleParam),
      working: scored.working,
      score: scored.score,
    };
  } catch {
    return {
      serverIndex,
      priorityRank,
      serverName: entry.name,
      serverUrl: entry.url,
      url,
      supportsSubtitles: Boolean(entry.subtitleParam),
      working: false,
      score: -1,
    };
  }
}

/**
 * Separate server-selection path exclusively for CAM Movies, Series, and Anime.
 * Scans all available main servers in parallel and selects the best working,
 * highest-quality stream without affecting normal non-CAM single-server flow.
 */
async function selectBestCamServer(options: {
  servers: EmbedServer[];
  imdbId: string;
  type: 'movie' | 'tv' | 'anime';
  season?: string | null;
  episode?: string | null;
  subLang: string;
  preferAnimeAudio?: 'sub' | 'dub';
}): Promise<CamSelectionPayload | null> {
  const { servers, imdbId, type, season, episode, subLang, preferAnimeAudio } = options;
  const mainCount = Math.min(
    servers.length,
    type === 'anime' ? MAIN_ANIME_SERVER_COUNT : MAIN_MOVIE_TV_SERVER_COUNT
  );
  const mainServers = servers.slice(0, mainCount);

  const cacheKey = `${type}:${imdbId}:${season || ''}:${episode || ''}:${subLang}:${preferAnimeAudio || ''}`;
  const cached = CAM_SELECTION_CACHE.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.payload;
  }

  // Resolve shared IDs once across all main servers
  let malId: number | null = null;
  let tmdbId: string | null = null;
  let animeMapping: AnimeExternalMapping | null = null;

  if (type === 'anime') {
    const needsMal = mainServers.some((s) => s.needsMalId);
    const needsMap = mainServers.some((s) => s.needsAnimeMapping);
    const [animeCheck, resolvedMapping] = await Promise.all([
      needsMal
        ? verifyAnimeEpisodeAvailability(imdbId, episode)
        : Promise.resolve({ available: true, malId: null }),
      needsMap
        ? resolveAnimeExternalMapping(imdbId, episode)
        : Promise.resolve(null),
    ]);
    animeMapping = resolvedMapping;
    malId = animeCheck.malId ?? resolvedMapping?.malId ?? null;
  } else {
    tmdbId = await resolveTmdbId(imdbId, type);
  }

  const priorityOrder = getCamMainServerOrder(type, preferAnimeAudio).filter(
    (idx) => idx >= 0 && idx < mainCount
  );

  const candidates = await Promise.all(
    priorityOrder.map((serverIndex, priorityRank) => {
      const entry = mainServers[serverIndex];
      const builtUrl = buildServerUrl(
        entry,
        imdbId,
        type,
        season,
        episode,
        malId,
        tmdbId,
        subLang,
        animeMapping
      );
      return probeMainServerForCam(entry, serverIndex, priorityRank, builtUrl);
    })
  );

  const best = pickBestCamCandidate(candidates);
  if (!best || !best.url) return null;

  const workingIndices = candidates.filter((c) => c.working).map((c) => c.serverIndex);
  const buildableIndices = candidates.filter((c) => Boolean(c.url)).map((c) => c.serverIndex);
  const alternativeIndices = servers.slice(mainCount).map((_, i) => mainCount + i);

  // Preserve CAM priority order in availableServerIndices so client-side failover
  // steps cleanly through BingeAPI -> EmbedWave -> VidLink -> VidPro.
  const availableMain = workingIndices.length > 0 ? workingIndices : buildableIndices;
  const deadMain =
    workingIndices.length > 0
      ? candidates.filter((c) => !c.working).map((c) => c.serverIndex)
      : candidates.filter((c) => !c.url).map((c) => c.serverIndex);

  const payload: CamSelectionPayload = {
    url: best.url,
    server: best.serverUrl,
    serverIndex: best.serverIndex,
    serverName: best.serverName,
    availableServerIndices: [...availableMain, ...alternativeIndices],
    deadServerIndices: deadMain,
    supportsSubtitles: best.supportsSubtitles,
    camAutoSelected: true,
  };

  if (CAM_SELECTION_CACHE.size >= MAX_CAM_CACHE_ENTRIES && !CAM_SELECTION_CACHE.has(cacheKey)) {
    const oldestKey = CAM_SELECTION_CACHE.keys().next().value;
    if (oldestKey !== undefined) CAM_SELECTION_CACHE.delete(oldestKey);
  }
  CAM_SELECTION_CACHE.set(cacheKey, {
    payload,
    expiresAt: Date.now() + CAM_CACHE_TTL_MS,
  });

  return payload;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imdbId = searchParams.get('id')?.trim();
  const rawType = searchParams.get('type');
  const type: 'movie' | 'tv' | 'anime' =
    rawType === 'tv' ? 'tv' : rawType === 'anime' ? 'anime' : 'movie';
  const serverParam = searchParams.get('server');
  const isCamScan = searchParams.get('cam') === '1';
  const rawAudio = searchParams.get('audio')?.trim().toLowerCase();
  const preferAnimeAudio: 'sub' | 'dub' | undefined =
    rawAudio === 'dub' ? 'dub' : rawAudio === 'sub' ? 'sub' : undefined;
  const checkOnly = searchParams.get('check') === '1';
  const season = searchParams.get('season')?.trim();
  const episode = searchParams.get('episode')?.trim();
  const subLang = normalizeSubtitleParam(searchParams.get('sub'));

  if (!imdbId) {
    return NextResponse.json({ error: 'Missing IMDB ID' }, { status: 400 });
  }

  const servers =
    type === 'tv'
      ? TV_SERVERS
      : type === 'anime'
        ? ANIME_SERVERS
        : MOVIE_SERVERS;

  // Dedicated CAM path: scan main servers only when cam=1 and no explicit manual server index was picked
  const isExplicitServer =
    serverParam !== null && serverParam !== '' && serverParam !== 'auto';
  if (isCamScan && !checkOnly && !isExplicitServer) {
    const camResult = await selectBestCamServer({
      servers,
      imdbId,
      type,
      season,
      episode,
      subLang,
      preferAnimeAudio,
    });
    if (!camResult) {
      return NextResponse.json(
        { success: false, available: false, error: 'No working server found for this CAM title.' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      {
        success: true,
        available: true,
        ...camResult,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
        },
      }
    );
  }

  // Regular non-CAM path: serve the requested server directly (defaulting to index 0) with no scanning.
  const parsedIdx =
    serverParam !== null && serverParam !== '' && serverParam !== 'auto'
      ? Number.parseInt(serverParam, 10)
      : 0;
  const idx =
    !Number.isNaN(parsedIdx) && parsedIdx >= 0 && parsedIdx < servers.length
      ? parsedIdx
      : 0;
  const picked = servers[idx];

  if (checkOnly) {
    return NextResponse.json(
      {
        success: true,
        available: true,
        url: '',
        server: picked.url,
        serverIndex: idx,
        serverName: picked.name,
        availableServerIndices: servers.map((_, i) => i),
        deadServerIndices: [],
        supportsSubtitles: Boolean(picked.subtitleParam),
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  }

  let malId: number | null = null;
  let tmdbId: string | null = null;
  let animeMapping: AnimeExternalMapping | null = null;
  if (type === 'anime' && (picked.needsMalId || picked.needsAnimeMapping)) {
    const [animeCheck, resolvedMapping] = await Promise.all([
      picked.needsMalId
        ? verifyAnimeEpisodeAvailability(imdbId, episode)
        : Promise.resolve({ available: true, malId: null }),
      picked.needsAnimeMapping
        ? resolveAnimeExternalMapping(imdbId, episode)
        : Promise.resolve(null),
    ]);
    animeMapping = resolvedMapping;
    malId = animeCheck.malId ?? resolvedMapping?.malId ?? null;
  } else if (
    type !== 'anime' &&
    (picked.idType === 'tmdb' || picked.idType === 'tmdb_or_imdb')
  ) {
    tmdbId = await resolveTmdbId(imdbId, type);
  }

  const pickedUrl = buildServerUrl(
    picked,
    imdbId,
    type,
    season,
    episode,
    malId,
    tmdbId,
    subLang,
    animeMapping
  );

  if (!pickedUrl) {
    return NextResponse.json(
      { success: false, available: false, error: `${picked.name} is unavailable for this title.` },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      available: true,
      url: pickedUrl,
      server: picked.url,
      serverIndex: idx,
      serverName: picked.name,
      availableServerIndices: servers.map((_, i) => i),
      deadServerIndices: [],
      supportsSubtitles: Boolean(picked.subtitleParam),
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    }
  );
}
