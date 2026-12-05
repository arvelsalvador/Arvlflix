// frontend/app/api/universal/route.ts
import { NextResponse } from 'next/server';

export interface EmbedServer {
  name: string;
  url: string;
  idType?: 'imdb' | 'tmdb' | 'tmdb_or_imdb';
  episodeSep?: '-' | '/';
  movieTemplate?: (id: string) => string;
  tvTemplate?: (id: string, season: string, episode: string) => string;
  animeTemplate?: (id: string, ep: string, malId?: number | null) => string;
  needsMalId?: boolean;
  needsTmdbId?: boolean;
  subtitleParam?: 'ds_lang' | 'sub';
}

const DEFAULT_SUBTITLE_LANG = 'en';

// Main ad-free sources first, followed by secondary clean & fallback options
const MOVIE_SERVERS: EmbedServer[] = [
  { name: 'EmbedWave', url: 'https://embedwave.cc/embed/movie', idType: 'tmdb' },
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/movie', idType: 'tmdb_or_imdb' },
  { name: 'VidCore', url: 'https://vidcore.org/embed/movie', idType: 'tmdb' },
  { name: 'CineSrc', url: 'https://cinesrc.st/embed/movie', idType: 'tmdb_or_imdb' },
  { name: 'VidLink', url: 'https://vidlink.pro/movie', idType: 'tmdb' },
  { name: 'VidRock', url: 'https://vidrock.net/movie', idType: 'tmdb' },
  { name: 'Videasy', url: 'https://player.videasy.net/movie', idType: 'tmdb' },
  { name: 'VidKing', url: 'https://www.vidking.net/embed/movie', idType: 'tmdb' },
  { name: 'VidPlus', url: 'https://player.vidplus.to/embed/movie', idType: 'tmdb' },
  { name: 'Embed.su', url: 'https://embed.su/embed/movie', idType: 'tmdb' },
  { name: 'VidSrc V2', url: 'https://vidsrc.me/embed/movie', subtitleParam: 'ds_lang' },
  { name: 'VidSrc V1', url: 'https://vidsrc.to/embed/movie' },
  { name: 'VidFast', url: 'https://vidfast.pro/movie', subtitleParam: 'sub' },
  { name: 'VidBolt', url: 'https://vidbolt.io/embed/movie' },
  { name: 'VidRush', url: 'https://vidrush.xyz/embed/movie' },
  { name: 'VidMoly', url: 'https://vidmoly.to/embed-movie' },
  { name: 'MappleTV', url: 'https://www.2embed.cc/embed' },
  { name: 'VixSrc', url: 'https://vixsrc.to/movie', needsTmdbId: true },
  { name: 'EmbedWave', url: 'https://embedwave.cc/embed/movie', needsTmdbId: true },
  { name: 'VidLink', url: 'https://vidlink.pro/movie', needsTmdbId: true, subtitleParam: 'ds_lang' },
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/movie' },
  { name: 'VidCore', url: 'https://vidcore.org/embed/movie', needsTmdbId: true },
  { name: 'VidSpark', url: 'https://vidspark.to/embed/movie', needsTmdbId: true },
  { name: 'CineSrc', url: 'https://cinesrc.st/embed/movie', needsTmdbId: true },
  { name: 'Vidora', url: 'https://vidora.ac/movie', needsTmdbId: true },
  {
    name: 'Rive',
    url: 'https://rivestream.org/embed',
    needsTmdbId: true,
    movieTemplate: (id) => `https://rivestream.org/embed?type=movie&id=${id}`,
  },
];

const TV_SERVERS: EmbedServer[] = [
  { name: 'EmbedWave', url: 'https://embedwave.cc/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/tv', idType: 'tmdb_or_imdb', episodeSep: '/' },
  { name: 'VidCore', url: 'https://vidcore.org/embed/tv', idType: 'tmdb', episodeSep: '/' },
  {
    name: 'CineSrc',
    url: 'https://cinesrc.st/embed/tv',
    idType: 'tmdb_or_imdb',
    tvTemplate: (id, s, e) => `https://cinesrc.st/embed/tv/${id}?s=${s}&e=${e}`,
  },
  { name: 'VidLink', url: 'https://vidlink.pro/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidRock', url: 'https://vidrock.net/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'Videasy', url: 'https://player.videasy.net/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidKing', url: 'https://www.vidking.net/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidPlus', url: 'https://player.vidplus.to/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'Embed.su', url: 'https://embed.su/embed/tv', idType: 'tmdb', episodeSep: '/' },
  { name: 'VidSrc V2', url: 'https://vidsrc.me/embed/tv', episodeSep: '-', subtitleParam: 'ds_lang' },
  { name: 'VidSrc V1', url: 'https://vidsrc.to/embed/tv', episodeSep: '/' },
  { name: 'VidFast', url: 'https://vidfast.pro/tv', episodeSep: '/', subtitleParam: 'sub' },
  { name: 'VidBolt', url: 'https://vidbolt.io/embed/tv', episodeSep: '/' },
  { name: 'VidRush', url: 'https://vidrush.xyz/embed/tv', episodeSep: '/' },
  { name: 'VidMoly', url: 'https://vidmoly.to/embed-tv', episodeSep: '/' },
  {
    name: 'MappleTV',
    url: 'https://www.2embed.cc/embedtv',
    tvTemplate: (id, s, e) => `https://www.2embed.cc/embedtv/${id}&s=${s}&e=${e}`,
  },
  { name: 'VixSrc', url: 'https://vixsrc.to/tv', episodeSep: '/', needsTmdbId: true },
  { name: 'EmbedWave', url: 'https://embedwave.cc/embed/tv', episodeSep: '/', needsTmdbId: true },
  { name: 'VidLink', url: 'https://vidlink.pro/tv', episodeSep: '/', needsTmdbId: true, subtitleParam: 'ds_lang' },
  { name: 'BingeAPI', url: 'https://bingeapi.st/embed/tv', episodeSep: '/' },
  { name: 'VidCore', url: 'https://vidcore.org/embed/tv', episodeSep: '/', needsTmdbId: true },
  { name: 'VidSpark', url: 'https://vidspark.to/embed/tv', episodeSep: '/', needsTmdbId: true },
  { name: 'CineSrc', url: 'https://cinesrc.st/embed/tv', episodeSep: '/', needsTmdbId: true },
  { name: 'Vidora', url: 'https://vidora.ac/tv', episodeSep: '/', needsTmdbId: true },
  {
    name: 'Rive',
    url: 'https://rivestream.org/embed',
    needsTmdbId: true,
    tvTemplate: (id, s, e) => `https://rivestream.org/embed?type=tv&id=${id}&season=${s}&episode=${e}`,
  },
];

const ANIME_SERVERS: EmbedServer[] = [
  {
    name: 'VidSrc CC',
    url: 'https://vidsrc.cc/v2/embed/anime',
    animeTemplate: (id, ep) => `https://vidsrc.cc/v2/embed/anime/ani${id}/${ep}/sub`,
  },
  {
    name: 'VidSrc ICU',
    url: 'https://vidsrc.icu/embed/anime',
    animeTemplate: (id, ep) => `https://vidsrc.icu/embed/anime/${id}/${ep}/0`,
  },
  {
    name: 'Videasy',
    url: 'https://player.videasy.net/anime',
    animeTemplate: (id, ep) => `https://player.videasy.net/anime/${id}/${ep}`,
  },
  {
    name: 'VidLink',
    url: 'https://vidlink.pro/anime',
    needsMalId: true,
    animeTemplate: (_id, ep, malId) =>
      malId ? `https://vidlink.pro/anime/${malId}/${ep}/sub` : '',
    subtitleParam: 'ds_lang',
  },
  {
    name: 'AutoEmbed',
    url: 'https://player.autoembed.cc/embed/anime',
    animeTemplate: (id, ep) => `https://player.autoembed.cc/embed/anime/${id}/${ep}`,
  },
];

function appendSubtitleParam(
  rawUrl: string,
  subtitleParam?: 'ds_lang' | 'sub',
  lang = DEFAULT_SUBTITLE_LANG
): string {
  if (!subtitleParam || !lang) return rawUrl;
  const sep = rawUrl.includes('?') ? '&' : '?';
  return `${rawUrl}${sep}${subtitleParam}=${encodeURIComponent(lang)}`;
}

function buildServerUrl(
  entry: EmbedServer,
  imdbId: string,
  type: 'movie' | 'tv' | 'anime',
  season?: string | null,
  episode?: string | null,
  malId?: number | null,
<<<<<<< HEAD
  tmdbId?: string | null
=======
  tmdbId?: number | null
>>>>>>> a3610e9a26cf9b513c8089ac7e050dfb87a24828
): string {
  if (type === 'anime' && entry.animeTemplate) {
    const ep =
      episode && /^\d+$/.test(episode) && Number(episode) > 0 ? episode : '1';
    const built = entry.animeTemplate(encodeURIComponent(imdbId), ep, malId);
    if (!built) return '';
    return appendSubtitleParam(built, entry.subtitleParam);
  }
<<<<<<< HEAD

  let effectiveId = imdbId;
  if (entry.idType === 'tmdb') {
    if (!tmdbId) return '';
    effectiveId = tmdbId;
  } else if (entry.idType === 'tmdb_or_imdb') {
    effectiveId = tmdbId || imdbId;
  }

=======
  if (entry.needsTmdbId && !tmdbId) {
    return '';
  }
  const effectiveId = entry.needsTmdbId ? String(tmdbId) : imdbId;
  if (type === 'movie' && entry.movieTemplate) {
    return appendSubtitleParam(
      entry.movieTemplate(encodeURIComponent(effectiveId)),
      entry.subtitleParam
    );
  }
>>>>>>> a3610e9a26cf9b513c8089ac7e050dfb87a24828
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
      entry.subtitleParam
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
  return appendSubtitleParam(url, entry.subtitleParam);
}

const PROBE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const PROBE_TIMEOUT_MS = 3500;

interface ProbeOutcome {
  available: boolean;
  url: string;
  server: string;
  serverIndex: number;
  serverName: string;
  availableServerIndices: number[];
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
<<<<<<< HEAD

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
=======
const MAX_TMDB_CACHE_ENTRIES = 500;
const TMDB_ID_CACHE = new Map<string, number | null>();

// shortcut: resolves TMDB ID via Cinemeta's moviedb_id field (keyless); upgrade to TMDB /find if TMDB_API_KEY is added
async function resolveTmdbId(
  imdbId: string,
  type: 'movie' | 'tv'
): Promise<number | null> {
  if (/^\d+$/.test(imdbId)) {
    const num = Number(imdbId);
    return num > 0 ? num : null;
  }
  const normalized = imdbId.trim().toLowerCase();
  const cacheKey = `${type}:${normalized}`;
  if (TMDB_ID_CACHE.has(cacheKey)) {
    return TMDB_ID_CACHE.get(cacheKey) ?? null;
  }

  let resolved: number | null = null;
  try {
    const mediaType = type === 'tv' ? 'series' : 'movie';
    const res = await fetch(
      `${CINEMETA_META_BASE}/${mediaType}/${encodeURIComponent(normalized)}.json`,
      {
        headers: { 'User-Agent': PROBE_USER_AGENT },
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        meta?: { moviedb_id?: number | string | null };
      };
      const rawId = data?.meta?.moviedb_id;
      const parsed = typeof rawId === 'number' ? rawId : Number.parseInt(String(rawId ?? ''), 10);
      if (Number.isInteger(parsed) && parsed > 0) {
        resolved = parsed;
      }
    }
  } catch {
    resolved = null;
  }

  if (TMDB_ID_CACHE.size >= MAX_TMDB_CACHE_ENTRIES) {
    const oldestKey = TMDB_ID_CACHE.keys().next().value;
    if (oldestKey !== undefined) TMDB_ID_CACHE.delete(oldestKey);
  }
  TMDB_ID_CACHE.set(cacheKey, resolved);
  return resolved;
>>>>>>> a3610e9a26cf9b513c8089ac7e050dfb87a24828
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
<<<<<<< HEAD
  tmdbId?: string | null
=======
  tmdbId?: number | null
>>>>>>> a3610e9a26cf9b513c8089ac7e050dfb87a24828
): Promise<boolean> {
  if (type === 'anime' && !isPositiveInt(episode)) {
    return false;
  }
  const url = buildServerUrl(entry, imdbId, type, season, episode, malId, tmdbId);
  if (!url) return false;
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': PROBE_USER_AGENT },
      cache: 'no-store',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });

    if (!response.ok) {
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
    if (type === 'anime') {
      const animeCheck = await verifyAnimeEpisodeAvailability(imdbId, episode);
      malId = animeCheck.malId;
      if (!animeCheck.available) {
        const unavailableOutcome: ProbeOutcome = {
          available: false,
          url: '',
          server: '',
          serverIndex: -1,
          serverName: '',
          availableServerIndices: [],
        };
        setCachedProbe(cacheKey, unavailableOutcome);
        return unavailableOutcome;
      }
    } else {
      tmdbId = await resolveTmdbId(imdbId, type);
    }

    let tmdbId: number | null = null;
    if (type !== 'anime' && servers.some((s) => s.needsTmdbId)) {
      tmdbId = await resolveTmdbId(imdbId, type);
    }

    const checks = await Promise.all(
<<<<<<< HEAD
      servers.map((entry) =>
        probeSingleServer(entry, imdbId, type, season, episode, malId, tmdbId)
      )
=======
      servers.map((entry) => probeSingleServer(entry, imdbId, type, season, episode, malId, tmdbId))
>>>>>>> a3610e9a26cf9b513c8089ac7e050dfb87a24828
    );

    const availableServerIndices: number[] = [];
    for (let i = 0; i < checks.length; i++) {
      if (checks[i]) availableServerIndices.push(i);
    }

    let outcome: ProbeOutcome;
    if (availableServerIndices.length > 0) {
      const firstIdx = availableServerIndices[0];
      const entry = servers[firstIdx];
      outcome = {
        available: true,
        url: buildServerUrl(entry, imdbId, type, season, episode, malId, tmdbId),
        server: entry.url,
        serverIndex: firstIdx,
        serverName: entry.name,
        availableServerIndices,
      };
    } else {
      outcome = {
        available: false,
        url: '',
        server: '',
        serverIndex: -1,
        serverName: '',
        availableServerIndices: [],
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
      if (type === 'anime' && picked.needsMalId) {
        const animeCheck = await verifyAnimeEpisodeAvailability(imdbId, episode);
        malId = animeCheck.malId;
      } else if (
        type !== 'anime' &&
        (picked.idType === 'tmdb' || picked.idType === 'tmdb_or_imdb')
      ) {
        tmdbId = await resolveTmdbId(imdbId, type);
      }
<<<<<<< HEAD
=======
      let tmdbId: number | null = null;
      if (type !== 'anime' && picked.needsTmdbId) {
        tmdbId = await resolveTmdbId(imdbId, type);
      }
>>>>>>> a3610e9a26cf9b513c8089ac7e050dfb87a24828
      const pickedUrl = buildServerUrl(picked, imdbId, type, season, episode, malId, tmdbId);
      if (!pickedUrl) {
        return NextResponse.json(
          { success: false, available: false, error: `${picked.name} is unavailable for this title.` },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        available: true,
        url: pickedUrl,
        server: picked.url,
        serverIndex: idx,
        serverName: picked.name,
      });
    }
  }

  // Probe all matching servers in parallel to determine real availability
  const outcome = await probeAllServers(servers, imdbId, type, season, episode);

  if (outcome.available) {
    return NextResponse.json({
      success: true,
      available: true,
      url: outcome.url,
      server: outcome.server,
      serverIndex: outcome.serverIndex,
      serverName: outcome.serverName,
      availableServerIndices: outcome.availableServerIndices,
    });
  }

  const mediaLabel =
    type === 'tv' ? 'episode' : type === 'anime' ? 'anime' : 'movie';

  return NextResponse.json(
    {
      success: false,
      available: false,
      availableServerIndices: [],
      error: `This ${mediaLabel} is not available on any server.`,
    },
    { status: checkOnly ? 200 : 404 }
  );
}
