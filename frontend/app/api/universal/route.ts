// frontend/app/api/universal/route.ts
import { NextResponse } from 'next/server';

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

// Ordered best to last and grouped by function:
// 0..8: Multi-Server players (built-in server selector inside player; BingeAPI #1, VidPlus #2)
// 9..18: Direct players (no built-in server selector)
const MOVIE_SERVERS: EmbedServer[] = [
  // Multi-Server players
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/movie', idType: 'tmdb_or_imdb' },
  { name: 'VidPlus', url: 'https://player.vidplus.to/embed/movie', idType: 'tmdb' },
  { name: 'VidFast', url: 'https://vidfast.pro/movie', subtitleParam: 'sub' },
  { name: 'CineSrc', url: 'https://cinesrc.st/embed/movie', idType: 'tmdb_or_imdb' },
  {
    name: 'VidPro',
    url: 'https://player.vidmario.net/embed/movie',
    idType: 'tmdb',
    movieTemplate: (id) => `https://player.vidmario.net/embed/movie/${id}?autoplay=true`,
  },
  { name: 'EmbedWave', url: 'https://embedwave.cc/embed/movie', idType: 'tmdb' },
  { name: 'VidRock', url: 'https://vidrock.net/movie', idType: 'tmdb' },
  { name: 'VixSrc', url: 'https://vixsrc.to/movie', idType: 'tmdb' },
  { name: 'Vidora', url: 'https://vidora.ac/movie', idType: 'tmdb' },
  { name: 'MappleTV', url: 'https://www.2embed.cc/embed' },
  // Direct players (no built-in server selector)
  { name: 'VidLink', url: 'https://vidlink.pro/movie', idType: 'tmdb', subtitleParam: 'ds_lang' },
  { name: 'VidSrc V2', url: 'https://vidsrc.me/embed/movie', subtitleParam: 'ds_lang' },
  { name: 'VidSrc V1', url: 'https://vidsrc.to/embed/movie' },
  { name: 'VidCore', url: 'https://vidcore.org/embed/movie', idType: 'tmdb' },
  {
    name: 'Rive',
    url: 'https://rivestream.org/embed',
    idType: 'tmdb',
    movieTemplate: (id) => `https://rivestream.org/embed?type=movie&id=${id}`,
  },
  { name: 'Embed.su', url: 'https://embed.su/embed/movie', idType: 'tmdb' },
  { name: 'VidKing', url: 'https://www.vidking.net/embed/movie', idType: 'tmdb' },
  { name: 'VidSpark', url: 'https://vidspark.to/embed/movie', idType: 'tmdb' },
  { name: 'VidBolt', url: 'https://vidbolt.io/embed/movie' },
  { name: 'VidRush', url: 'https://vidrush.xyz/embed/movie' },
];

const TV_SERVERS: EmbedServer[] = [
  // Multi-Server players
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/tv', idType: 'tmdb_or_imdb', episodeSep: '/' },
  { name: 'VidPlus', url: 'https://player.vidplus.to/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidFast', url: 'https://vidfast.pro/tv', episodeSep: '/', subtitleParam: 'sub' },
  {
    name: 'CineSrc',
    url: 'https://cinesrc.st/embed/tv',
    idType: 'tmdb_or_imdb',
    tvTemplate: (id, s, e) => `https://cinesrc.st/embed/tv/${id}?s=${s}&e=${e}`,
  },
  {
    name: 'VidPro',
    url: 'https://player.vidmario.net/embed/tv',
    idType: 'tmdb',
    episodeSep: '/',
    tvTemplate: (id, s, e) =>
      `https://player.vidmario.net/embed/tv/${id}/${s}/${e}?autoplay=true`,
  },
  { name: 'EmbedWave', url: 'https://embedwave.cc/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidRock', url: 'https://vidrock.net/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VixSrc', url: 'https://vixsrc.to/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'Vidora', url: 'https://vidora.ac/tv', idType: 'tmdb', episodeSep: '/' },
  {
    name: 'MappleTV',
    url: 'https://www.2embed.cc/embedtv',
    tvTemplate: (id, s, e) => `https://www.2embed.cc/embedtv/${id}&s=${s}&e=${e}`,
  },
  // Direct players (no built-in server selector)
  { name: 'VidLink', url: 'https://vidlink.pro/tv', idType: 'tmdb', episodeSep: '/', subtitleParam: 'ds_lang' },
  { name: 'VidSrc V2', url: 'https://vidsrc.me/embed/tv', episodeSep: '-', subtitleParam: 'ds_lang' },
  { name: 'VidSrc V1', url: 'https://vidsrc.to/embed/tv', episodeSep: '/' },
  { name: 'VidCore', url: 'https://vidcore.org/embed/tv', idType: 'tmdb', episodeSep: '/' },
  {
    name: 'Rive',
    url: 'https://rivestream.org/embed',
    idType: 'tmdb',
    tvTemplate: (id, s, e) => `https://rivestream.org/embed?type=tv&id=${id}&season=${s}&episode=${e}`,
  },
  { name: 'Embed.su', url: 'https://embed.su/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidKing', url: 'https://www.vidking.net/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidSpark', url: 'https://vidspark.to/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidBolt', url: 'https://vidbolt.io/embed/tv', episodeSep: '/' },
  { name: 'VidRush', url: 'https://vidrush.xyz/embed/tv', episodeSep: '/' },
];

// Ordered best to last — ad-free / popup-free anime servers (no QR pop-up spam):
// MegaPlay Sub/Dub, VidPlus Sub/Dub & JustPlay Sub/Dub use native AniList IDs directly (works even without TMDB mapping)
// BingeAPI, CineSrc, EmbedWave, VixSrc use AniList -> TMDB/IMDb + season mapping (via api.ani.zip)
const ANIME_SERVERS: EmbedServer[] = [
  {
    name: 'MegaPlay Sub',
    url: 'https://megaplay.buzz/stream/ani',
    animeTemplate: (id, ep) => `https://megaplay.buzz/stream/ani/${id}/${ep}/sub`,
  },
  {
    name: 'VidPlus Sub',
    url: 'https://player.vidplus.to/embed/anime',
    animeTemplate: (id, ep) => `https://player.vidplus.to/embed/anime/${id}/${ep}?dub=false`,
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
    name: 'JustPlay Sub',
    url: 'https://justplay.boo/embed',
    animeTemplate: (id, ep) => `https://justplay.boo/embed/?ani=${id}&ep=${ep}&lang=sub`,
  },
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
    name: 'VidPro',
    url: 'https://player.vidmario.net/embed/tv',
    needsAnimeMapping: true,
    animeTemplate: (_id, ep, _malId, mapping) => {
      const targetId = mapping?.tmdbId;
      if (!targetId) return '';
      if (mapping?.isMovie) {
        return `https://player.vidmario.net/embed/movie/${encodeURIComponent(targetId)}?autoplay=true`;
      }
      const s = mapping?.seasonNumber && mapping.seasonNumber > 0 ? mapping.seasonNumber : 1;
      return `https://player.vidmario.net/embed/tv/${encodeURIComponent(targetId)}/${s}/${ep}?autoplay=true`;
    },
  },
  {
    name: 'EmbedWave',
    url: 'https://embedwave.cc/embed/tv',
    needsAnimeMapping: true,
    animeTemplate: (_id, ep, _malId, mapping) => {
      const targetId = mapping?.tmdbId;
      if (!targetId) return '';
      if (mapping?.isMovie) return `https://embedwave.cc/embed/movie/${encodeURIComponent(targetId)}`;
      const s = mapping?.seasonNumber && mapping.seasonNumber > 0 ? mapping.seasonNumber : 1;
      return `https://embedwave.cc/embed/tv/${encodeURIComponent(targetId)}/${s}/${ep}`;
    },
  },
  {
    name: 'VixSrc',
    url: 'https://vixsrc.to/tv',
    needsAnimeMapping: true,
    animeTemplate: (_id, ep, _malId, mapping) => {
      const targetId = mapping?.tmdbId;
      if (!targetId) return '';
      if (mapping?.isMovie) return `https://vixsrc.to/movie/${encodeURIComponent(targetId)}`;
      const s = mapping?.seasonNumber && mapping.seasonNumber > 0 ? mapping.seasonNumber : 1;
      return `https://vixsrc.to/tv/${encodeURIComponent(targetId)}/${s}/${ep}`;
    },
  },
  {
    name: 'MegaPlay Dub',
    url: 'https://megaplay.buzz/stream/ani',
    animeTemplate: (id, ep) => `https://megaplay.buzz/stream/ani/${id}/${ep}/dub`,
  },
  {
    name: 'VidPlus Dub',
    url: 'https://player.vidplus.to/embed/anime',
    animeTemplate: (id, ep) => `https://player.vidplus.to/embed/anime/${id}/${ep}?dub=true`,
  },
  {
    name: 'JustPlay Dub',
    url: 'https://justplay.boo/embed',
    animeTemplate: (id, ep) => `https://justplay.boo/embed/?ani=${id}&ep=${ep}&lang=dub`,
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
const PROBE_ACCEPT_HEADER =
  'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
const PROBE_TIMEOUT_MS = 2500;
const HOST_HEALTH_TIMEOUT_MS = 2500;
const HOST_HEALTH_BATCH_SIZE = 5;
const PRIMARY_PROBE_BATCH_SIZE = 5;
const SECONDARY_PROBE_BATCH_SIZE = 5;

interface HostHealthEntry {
  alive: boolean;
  expiresAt: number;
}

const HOST_HEALTH_TTL_ALIVE_MS = 15 * 60 * 1000;
const HOST_HEALTH_TTL_DEAD_MS = 5 * 60 * 1000;
const HOST_HEALTH_CACHE = new Map<string, HostHealthEntry>();
const IN_FLIGHT_HOST_HEALTH = new Map<string, Promise<boolean>>();

async function isHostAlive(rawUrl: string): Promise<boolean> {
  let origin: string;
  try {
    origin = new URL(rawUrl).origin;
  } catch {
    return false;
  }

  const cached = HOST_HEALTH_CACHE.get(origin);
  if (cached) {
    if (Date.now() < cached.expiresAt) return cached.alive;
    HOST_HEALTH_CACHE.delete(origin);
  }

  const existing = IN_FLIGHT_HOST_HEALTH.get(origin);
  if (existing) return existing;

  const promise = (async (): Promise<boolean> => {
    try {
      const res = await fetch(`${origin}/`, {
        method: 'HEAD',
        redirect: 'manual',
        cache: 'no-store',
        headers: {
          'User-Agent': PROBE_USER_AGENT,
          Accept: PROBE_ACCEPT_HEADER,
        },
        signal: AbortSignal.timeout(HOST_HEALTH_TIMEOUT_MS),
      });
      return res.status < 500;
    } catch {
      return false;
    }
  })();

  IN_FLIGHT_HOST_HEALTH.set(origin, promise);
  try {
    const alive = await promise;
    HOST_HEALTH_CACHE.set(origin, {
      alive,
      expiresAt:
        Date.now() + (alive ? HOST_HEALTH_TTL_ALIVE_MS : HOST_HEALTH_TTL_DEAD_MS),
    });
    return alive;
  } finally {
    if (IN_FLIGHT_HOST_HEALTH.get(origin) === promise) {
      IN_FLIGHT_HOST_HEALTH.delete(origin);
    }
  }
}

async function checkServersHostHealth(servers: EmbedServer[]): Promise<boolean[]> {
  const results = new Array<boolean>(servers.length).fill(true);
  for (let i = 0; i < servers.length; i += HOST_HEALTH_BATCH_SIZE) {
    const batch = servers.slice(i, i + HOST_HEALTH_BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map((entry) => isHostAlive(entry.url))
    );
    for (let j = 0; j < batchResults.length; j++) {
      results[i + j] = batchResults[j];
    }
  }
  return results;
}

interface ProbeOutcome {
  available: boolean;
  url: string;
  server: string;
  serverIndex: number;
  serverName: string;
  availableServerIndices: number[];
  deadServerIndices: number[];
}

interface ProbeCacheEntry {
  outcome: ProbeOutcome;
  expiresAt: number;
}

const PROBE_CACHE_TTL_AVAILABLE_MS = 5 * 60 * 1000;
const PROBE_CACHE_TTL_UNAVAILABLE_MS = 2 * 60 * 1000;
const MAX_PROBE_CACHE_ENTRIES = 300;
const PROBE_CACHE = new Map<string, ProbeCacheEntry>();
const IN_FLIGHT_PROBES = new Map<string, Promise<ProbeOutcome>>();

function getCachedProbe(key: string): ProbeOutcome | null {
  const entry = PROBE_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    PROBE_CACHE.delete(key);
    return null;
  }
  return entry.outcome;
}

function setCachedProbe(key: string, outcome: ProbeOutcome): void {
  if (PROBE_CACHE.size >= MAX_PROBE_CACHE_ENTRIES && !PROBE_CACHE.has(key)) {
    const oldestKey = PROBE_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      PROBE_CACHE.delete(oldestKey);
    }
  }
  const ttl = outcome.available
    ? PROBE_CACHE_TTL_AVAILABLE_MS
    : PROBE_CACHE_TTL_UNAVAILABLE_MS;
  PROBE_CACHE.set(key, {
    outcome,
    expiresAt: Date.now() + ttl,
  });
}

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
    /\b(?:no (?:sources?|episodes?) found|404\s+not\s+found|this media is unavailable|we\s+couldn'?t\s+find|please\s+check\s+back\s+another\s+time)\b/i.test(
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

async function probeSingleServer(
  entry: EmbedServer,
  imdbId: string,
  type: 'movie' | 'tv' | 'anime',
  season?: string | null,
  episode?: string | null,
  malId?: number | null,
  tmdbId?: string | null,
  animeMapping?: AnimeExternalMapping | null
): Promise<boolean> {
  if (type === 'anime' && !isPositiveInt(episode)) {
    return false;
  }
  const url = buildServerUrl(
    entry,
    imdbId,
    type,
    season,
    episode,
    malId,
    tmdbId,
    DEFAULT_SUBTITLE_LANG,
    animeMapping
  );
  if (!url) return false;
  try {
    const probeHeaders: Record<string, string> = {
      'User-Agent': PROBE_USER_AGENT,
      Accept: PROBE_ACCEPT_HEADER,
    };
    if (/megaplay\.buzz/i.test(url)) {
      probeHeaders.Referer = 'https://arvlflix.vercel.app/';
    }
    const response = await fetch(url, {
      headers: probeHeaders,
      cache: 'no-store',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });

    if (!response.ok) {
      // VidPlus and BingeAPI can sit behind Cloudflare bot protection that returns 403
      // to server-side probes while still working normally inside browser/TV iframes.
      if (response.status === 403 && /(?:vidplus\.to|bingeapi\.st)/i.test(url)) {
        return true;
      }
      return false;
    }

    const html = await response.text();
    if (isMissingMediaHtml(html)) {
      return false;
    }

    // Handle JS-redirect challenge/wrapper pages (e.g. VidMoly)
    const jsRedirect = html.match(
      /window\.location\.(?:replace|href)\s*(?:\(\s*|=\s*)['"]([^'"]+)['"]/i
    );
    if (jsRedirect && html.trim().length < 1200) {
      const targetUrl = jsRedirect[1].startsWith('//')
        ? `https:${jsRedirect[1]}`
        : jsRedirect[1];
      const redirectedRes = await fetch(targetUrl, {
        headers: { 'User-Agent': PROBE_USER_AGENT, Referer: url },
        cache: 'no-store',
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      });
      if (!redirectedRes.ok) return false;
      const redirectedHtml = await redirectedRes.text();
      if (isMissingMediaHtml(redirectedHtml)) return false;
      return true;
    }

    // Handle thin wrapper pages that delegate to an inner player iframe (e.g. vidsrc.to -> vidsrc.sh)
    const iframeMatch = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (iframeMatch) {
      const iframeSrc = iframeMatch[1].startsWith('//')
        ? `https:${iframeMatch[1]}`
        : iframeMatch[1];
      if (/vidsrc\.sh/i.test(iframeSrc)) {
        return await verifyVidsrcShAvailability(imdbId, type, season, episode);
      }
    }

    if (/vidsrc\.sh/i.test(url) || /data-api=["']\/vs_src\.php/i.test(html)) {
      return await verifyVidsrcShAvailability(imdbId, type, season, episode);
    }

    return true;
  } catch {
    return false;
  }
}

async function probeAllServers(
  servers: EmbedServer[],
  imdbId: string,
  type: 'movie' | 'tv' | 'anime',
  season?: string | null,
  episode?: string | null
): Promise<ProbeOutcome> {
  const cacheKey = `${type}:${imdbId.toLowerCase()}:${season || ''}:${episode || ''}`;
  const cached = getCachedProbe(cacheKey);
  if (cached) return cached;

  const existing = IN_FLIGHT_PROBES.get(cacheKey);
  if (existing) return existing;

  const promise = (async (): Promise<ProbeOutcome> => {
    let malId: number | null = null;
    let tmdbId: string | null = null;
    let animeMapping: AnimeExternalMapping | null = null;
    if (type === 'anime') {
      const [animeCheck, resolvedMapping] = await Promise.all([
        verifyAnimeEpisodeAvailability(imdbId, episode),
        resolveAnimeExternalMapping(imdbId, episode),
      ]);
      animeMapping = resolvedMapping;
      malId = animeCheck.malId ?? resolvedMapping.malId;
      if (!animeCheck.available) {
        const unavailableOutcome: ProbeOutcome = {
          available: false,
          url: '',
          server: '',
          serverIndex: -1,
          serverName: '',
          availableServerIndices: [],
          deadServerIndices: [],
        };
        setCachedProbe(cacheKey, unavailableOutcome);
        return unavailableOutcome;
      }
    } else {
      tmdbId = await resolveTmdbId(imdbId, type);
    }

    // Probe primary servers first (fits in 1 wave of Cloudflare Workers' 6-connection limit)
    // instead of firing all 21 servers at once and waiting up to 14s for slow tail servers.
    const primaryCount = Math.min(servers.length, PRIMARY_PROBE_BATCH_SIZE);
    const primaryChecks = await Promise.all(
      servers
        .slice(0, primaryCount)
        .map((entry) =>
          probeSingleServer(entry, imdbId, type, season, episode, malId, tmdbId, animeMapping)
        )
    );

    const availableServerIndices: number[] = [];
    for (let i = 0; i < primaryChecks.length; i++) {
      if (primaryChecks[i]) availableServerIndices.push(i);
    }

    let probedUpTo = primaryCount;
    if (availableServerIndices.length === 0 && servers.length > primaryCount) {
      const secondaryEnd = Math.min(
        servers.length,
        primaryCount + SECONDARY_PROBE_BATCH_SIZE
      );
      const secondaryChecks = await Promise.all(
        servers
          .slice(primaryCount, secondaryEnd)
          .map((entry) =>
            probeSingleServer(entry, imdbId, type, season, episode, malId, tmdbId, animeMapping)
          )
      );
      for (let i = 0; i < secondaryChecks.length; i++) {
        if (secondaryChecks[i]) availableServerIndices.push(primaryCount + i);
      }
      probedUpTo = secondaryEnd;
    }

    // Keep unprobed fallback servers selectable in the switcher when the title is available,
    // excluding hosts that fail DNS/TLS/reachability checks (cached per host).
    const hostHealth = await checkServersHostHealth(servers);
    const allFailedHealth = hostHealth.every((alive) => !alive);
    const deadServerIndices: number[] = [];
    if (!allFailedHealth) {
      for (let i = 0; i < hostHealth.length; i++) {
        if (!hostHealth[i]) deadServerIndices.push(i);
      }
    }
    const deadSet = new Set(deadServerIndices);

    if (availableServerIndices.length > 0 && probedUpTo < servers.length) {
      for (let i = probedUpTo; i < servers.length; i++) {
        if (!deadSet.has(i)) {
          availableServerIndices.push(i);
        }
      }
    }

    const healthyAvailableIndices = availableServerIndices.filter(
      (idx) => !deadSet.has(idx)
    );

    // Keep BingeAPI (index 0) as the default main server for movies and series
    // whenever the title is available and BingeAPI's host is healthy.
    if (
      (type === 'movie' || type === 'tv') &&
      healthyAvailableIndices.length > 0 &&
      !deadSet.has(0) &&
      servers[0]?.name === 'BingeAPI' &&
      !healthyAvailableIndices.includes(0)
    ) {
      healthyAvailableIndices.unshift(0);
    }

    let outcome: ProbeOutcome;
    if (healthyAvailableIndices.length > 0) {
      const firstIdx = healthyAvailableIndices[0];
      const entry = servers[firstIdx];
      outcome = {
        available: true,
        url: buildServerUrl(
          entry,
          imdbId,
          type,
          season,
          episode,
          malId,
          tmdbId,
          DEFAULT_SUBTITLE_LANG,
          animeMapping
        ),
        server: entry.url,
        serverIndex: firstIdx,
        serverName: entry.name,
        availableServerIndices: healthyAvailableIndices,
        deadServerIndices,
      };
    } else {
      outcome = {
        available: false,
        url: '',
        server: '',
        serverIndex: -1,
        serverName: '',
        availableServerIndices: [],
        deadServerIndices,
      };
    }

    setCachedProbe(cacheKey, outcome);
    return outcome;
  })();

  IN_FLIGHT_PROBES.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    if (IN_FLIGHT_PROBES.get(cacheKey) === promise) {
      IN_FLIGHT_PROBES.delete(cacheKey);
    }
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const imdbId = searchParams.get('id')?.trim();
  const rawType = searchParams.get('type');
  const type: 'movie' | 'tv' | 'anime' =
    rawType === 'tv' ? 'tv' : rawType === 'anime' ? 'anime' : 'movie';
  const serverParam = searchParams.get('server');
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

  // If the user explicitly picked a server index, return that server directly
  if (
    !checkOnly &&
    serverParam !== null &&
    serverParam !== '' &&
    serverParam !== 'auto'
  ) {
    const idx = Number.parseInt(serverParam, 10);
    if (!Number.isNaN(idx) && idx >= 0 && idx < servers.length) {
      const picked = servers[idx];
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
      const alive = await isHostAlive(pickedUrl);
      if (!alive) {
        return NextResponse.json(
          {
            success: false,
            available: false,
            deadServer: true,
            serverIndex: idx,
            serverName: picked.name,
            error: `${picked.name} is currently offline or unreachable. Please choose another server below.`,
          },
          { status: 503 }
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
          supportsSubtitles: Boolean(picked.subtitleParam),
        },
        {
          headers: {
            'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
          },
        }
      );
    }
  }

  // Probe all matching servers in parallel to determine real availability
  const outcome = await probeAllServers(servers, imdbId, type, season, episode);

  if (outcome.available) {
    const winningEntry = servers[outcome.serverIndex];
    const finalUrl = applySubtitleLangToUrl(
      outcome.url,
      winningEntry?.subtitleParam,
      subLang
    );
    return NextResponse.json(
      {
        success: true,
        available: true,
        url: finalUrl,
        server: outcome.server,
        serverIndex: outcome.serverIndex,
        serverName: outcome.serverName,
        availableServerIndices: outcome.availableServerIndices,
        deadServerIndices: outcome.deadServerIndices,
        supportsSubtitles: Boolean(winningEntry?.subtitleParam),
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  }

  const mediaLabel =
    type === 'tv' ? 'episode' : type === 'anime' ? 'anime' : 'movie';

  return NextResponse.json(
    {
      success: false,
      available: false,
      availableServerIndices: [],
      deadServerIndices: outcome.deadServerIndices,
      error: `This ${mediaLabel} is not available on any server.`,
    },
    {
      status: checkOnly ? 200 : 404,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    }
  );
}
