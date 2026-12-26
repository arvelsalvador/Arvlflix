import { NextResponse } from "next/server";
import {
  fetchYtsMovieDetails,
  fetchYtsMovies,
  fetchYtsMovieSuggestions,
} from "@/lib/yts";
import { fetchNyaaMovieFallbackTorrents } from "@/lib/nyaa";
import { fetchPirateBayMovieTorrents } from "@/lib/piratebay";
import { fetchTorrentioMovieTorrents } from "@/lib/torrentio";
import {
  fetchCinemetaMovieDetails,
  imdbIdToMovieId,
  movieIdToImdbId,
} from "@/lib/cinemeta";
import {
  fetchTmdbMovieCastByImdb,
  fetchTmdbMovieDetails,
  movieIdToTmdbId,
} from "@/lib/tmdb";
import {
  formatDualResolution,
  parseResolutionTier,
  resolveTorrentsResolution,
  resolveVerifiedDigitalTorrentsResolution,
} from "@/lib/mediaQuality";
import type { Movie, Torrent } from "@/types/movie";

const YTS_TIMEOUT_MS = 2200;
const FALLBACK_TIMEOUT_MS = 2200;
const NYAA_TIMEOUT_MS = 1800;
const SUGGESTIONS_TIMEOUT_MS = 1800;

interface CachedMoviePayload {
  movie: Movie;
  suggestions: Movie[];
}

interface CacheEntry {
  payload: CachedMoviePayload;
  expiresAt: number;
}

const CACHE_TTL_WITH_TORRENTS_MS = 5 * 60 * 1000;
const CACHE_TTL_EMPTY_TORRENTS_MS = 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MOVIE_DETAIL_CACHE = new Map<string, CacheEntry>();
const IN_FLIGHT_REQUESTS = new Map<string, Promise<CachedMoviePayload | null>>();

function getCachedPayload(key: string): CachedMoviePayload | null {
  const entry = MOVIE_DETAIL_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    MOVIE_DETAIL_CACHE.delete(key);
    return null;
  }
  return entry.payload;
}

function setCachedPayload(key: string, payload: CachedMoviePayload, lite = false): void {
  if (MOVIE_DETAIL_CACHE.size >= MAX_CACHE_ENTRIES && !MOVIE_DETAIL_CACHE.has(key)) {
    const oldestKey = MOVIE_DETAIL_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      MOVIE_DETAIL_CACHE.delete(oldestKey);
    }
  }
  const hasTorrents = (payload.movie.torrents?.length ?? 0) > 0;
  const ttl =
    lite || hasTorrents
      ? CACHE_TTL_WITH_TORRENTS_MS
      : CACHE_TTL_EMPTY_TORRENTS_MS;
  MOVIE_DETAIL_CACHE.set(key, {
    payload,
    expiresAt: Date.now() + ttl,
  });
}

async function runWithCacheAndDedupe(
  cacheKey: string,
  loader: () => Promise<CachedMoviePayload | null>,
  lite = false
): Promise<CachedMoviePayload | null> {
  const cached = getCachedPayload(cacheKey);
  if (cached) return cached;

  const existing = IN_FLIGHT_REQUESTS.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    const result = await loader();
    if (result) {
      setCachedPayload(cacheKey, result, lite);
    }
    return result;
  })();

  IN_FLIGHT_REQUESTS.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    if (IN_FLIGHT_REQUESTS.get(cacheKey) === promise) {
      IN_FLIGHT_REQUESTS.delete(cacheKey);
    }
  }
}

function mergeUniqueTorrents(...lists: (Torrent[] | undefined)[]): Torrent[] {
  const seen = new Set<string>();
  const merged: Torrent[] = [];
  for (const list of lists) {
    if (!list) continue;
    for (const t of list) {
      const key = (t.hash || t.url || "").toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(t);
    }
  }
  return merged;
}

function withTimeout<T>(promise: Promise<T>, fallback: T, ms = FALLBACK_TIMEOUT_MS): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

async function handleImdbMovieRequest(imdbCode: string, numericId: number, lite = false) {
  const cachedFull = lite ? getCachedPayload(`imdb:${imdbCode}`) : null;
  const payload =
    cachedFull ??
    (await runWithCacheAndDedupe(
      lite ? `imdb-lite:${imdbCode}` : `imdb:${imdbCode}`,
      async () => {
        if (lite) {
          const cinemetaMovie = await fetchCinemetaMovieDetails(imdbCode).catch(() => null);
          if (!cinemetaMovie) return null;
          const baseMovie: Movie = { ...cinemetaMovie, id: numericId };
          const suggestions = baseMovie.genres?.[0]
            ? await withTimeout(
                fetchYtsMovies({
                  genre: baseMovie.genres[0],
                  sort_by: "rating",
                  order_by: "desc",
                  limit: 6,
                }).catch(() => []),
                [] as Movie[],
                SUGGESTIONS_TIMEOUT_MS
              )
            : [];
          return {
            movie: { ...baseMovie, torrents: [] },
            suggestions: suggestions
              .filter((s) => (s.imdb_code || "").toLowerCase() !== imdbCode.toLowerCase())
              .slice(0, 6),
          };
        }

        // Stage 1: Fetch Cinemeta metadata, optional YTS match by IMDb code, TMDB cast headshots, Torrentio, and Pirate Bay torrents in parallel
    const [cinemetaMovie, ytsMatches, tmdbCast, torrentioTorrents, tpbByImdb] = await Promise.all([
      fetchCinemetaMovieDetails(imdbCode).catch(() => null),
      withTimeout(
        fetchYtsMovies({ query_term: imdbCode, limit: 1 }),
        [] as Movie[],
        YTS_TIMEOUT_MS
      ),
      withTimeout(
        fetchTmdbMovieCastByImdb(imdbCode),
        null,
        FALLBACK_TIMEOUT_MS
      ),
      withTimeout(
        fetchTorrentioMovieTorrents(imdbCode, 6),
        [] as Torrent[],
        FALLBACK_TIMEOUT_MS
      ),
      withTimeout(
        fetchPirateBayMovieTorrents({ imdbCode, limit: 5 }),
        [] as Torrent[],
        FALLBACK_TIMEOUT_MS
      ),
    ]);

    const ytsMovie = ytsMatches.find(
      (m) => (m.imdb_code || "").toLowerCase() === imdbCode.toLowerCase()
    );

    if (!cinemetaMovie && !ytsMovie) {
      return null;
    }

    const enrichedCast =
      tmdbCast && tmdbCast.length > 0
        ? tmdbCast
        : ytsMovie?.cast?.some((c) => Boolean(c.url_small_image))
          ? ytsMovie.cast
          : cinemetaMovie?.cast || ytsMovie?.cast;

    const baseMovie: Movie = cinemetaMovie
      ? {
          ...cinemetaMovie,
          id: numericId,
          cast: enrichedCast,
          // Enrich with YTS fields when YTS actually had the movie
          yt_trailer_code:
            cinemetaMovie.yt_trailer_code || ytsMovie?.yt_trailer_code,
          rating: cinemetaMovie.rating || ytsMovie?.rating || 0,
          runtime: cinemetaMovie.runtime || ytsMovie?.runtime,
          large_screenshot_image1: ytsMovie?.large_screenshot_image1,
          large_screenshot_image2: ytsMovie?.large_screenshot_image2,
          large_screenshot_image3: ytsMovie?.large_screenshot_image3,
        }
      : {
          ...ytsMovie!,
          id: numericId,
          cast: enrichedCast,
        };

    const title = baseMovie.title_english || baseMovie.title || "";
    const year = baseMovie.year;

    const primaryAndTpb = mergeUniqueTorrents(
      ytsMovie?.torrents,
      torrentioTorrents,
      tpbByImdb
    );
    const wellSeededCount = primaryAndTpb.filter((t) => (t.seeds ?? 0) >= 10).length;

    // Stage 2: Run title-based TPB fallback, Nyaa fallback, and suggestions in parallel
    const [tpbTitleTorrents, nyaaTorrents, suggestions] = await Promise.all([
      primaryAndTpb.length === 0 && title
        ? withTimeout(
            fetchPirateBayMovieTorrents({ title, year, limit: 5 }),
            [] as Torrent[],
            FALLBACK_TIMEOUT_MS
          )
        : Promise.resolve([] as Torrent[]),
      wellSeededCount >= 2 || !title
        ? Promise.resolve([] as Torrent[])
        : withTimeout(
            fetchNyaaMovieFallbackTorrents(title, year),
            [] as Torrent[],
            NYAA_TIMEOUT_MS
          ),
      withTimeout(
        ytsMovie?.id
          ? fetchYtsMovieSuggestions(ytsMovie.id).catch(() => [])
          : baseMovie.genres?.[0]
            ? fetchYtsMovies({
                genre: baseMovie.genres[0],
                sort_by: "rating",
                order_by: "desc",
                limit: 6,
              }).catch(() => [])
            : Promise.resolve([] as Movie[]),
        [] as Movie[],
        SUGGESTIONS_TIMEOUT_MS
      ),
    ]);

    const mergedTorrents = mergeUniqueTorrents(
      primaryAndTpb,
      tpbTitleTorrents,
      nyaaTorrents
    );
    const torrentTier = resolveTorrentsResolution(mergedTorrents);
    const embeddedTier =
      parseResolutionTier(baseMovie.embedded_quality) ??
      (torrentTier === "CAM" ? "CAM" : "HD");

    return {
      movie: {
        ...baseMovie,
        torrent_quality: torrentTier ?? undefined,
        embedded_quality: embeddedTier ?? undefined,
        quality:
          formatDualResolution(torrentTier, embeddedTier) ??
          baseMovie.quality,
        torrents: mergedTorrents,
      },
      suggestions: suggestions
        .filter((s) => (s.imdb_code || "").toLowerCase() !== imdbCode.toLowerCase())
        .slice(0, 4),
    };
  }, lite));

  if (!payload) {
    return NextResponse.json({ error: "Movie not found." }, { status: 404 });
  }

  const hasTorrents = (payload.movie.torrents?.length ?? 0) > 0;
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control":
        lite || hasTorrents
          ? "public, s-maxage=300, stale-while-revalidate=600"
          : "public, s-maxage=60, stale-while-revalidate=120",
    },
  });
}

async function handleTmdbMovieRequest(tmdbId: number, numericId: number, lite = false) {
  const cachedFull = lite ? getCachedPayload(`tmdb:${tmdbId}`) : null;
  const payload =
    cachedFull ??
    (await runWithCacheAndDedupe(
      lite ? `tmdb-lite:${tmdbId}` : `tmdb:${tmdbId}`,
      async () => {
        const tmdbData = await fetchTmdbMovieDetails(tmdbId);
        if (!tmdbData) return null;

        const { movie: tmdbMovie, imdbCode } = tmdbData;
        const tmdbSuggestions = Array.isArray(tmdbData.suggestions)
          ? tmdbData.suggestions
          : [];

        if (lite) {
          return {
            movie: {
              ...tmdbMovie,
              id: numericId,
              torrents: [],
            },
            suggestions: tmdbSuggestions
              .filter((s) => !imdbCode || (s.imdb_code || "").toLowerCase() !== imdbCode.toLowerCase())
              .slice(0, 6),
          };
        }

        const title = tmdbMovie.title_english || tmdbMovie.title || "";
        const year = tmdbMovie.year;

    // Fetch YTS, Torrentio, and Pirate Bay torrents in parallel using IMDb ID (or title+year)
    const [ytsMatches, torrentioTorrents, tpbTorrents] = await Promise.all([
      imdbCode
        ? withTimeout(
            fetchYtsMovies({ query_term: imdbCode, limit: 1 }),
            [] as Movie[],
            YTS_TIMEOUT_MS
          )
        : title
          ? withTimeout(
              fetchYtsMovies({ query_term: title, limit: 4 }),
              [] as Movie[],
              YTS_TIMEOUT_MS
            )
          : Promise.resolve([] as Movie[]),
      imdbCode
        ? withTimeout(
            fetchTorrentioMovieTorrents(imdbCode, 6),
            [] as Torrent[],
            FALLBACK_TIMEOUT_MS
          )
        : Promise.resolve([] as Torrent[]),
      withTimeout(
        fetchPirateBayMovieTorrents({ imdbCode, title, year, limit: 5 }),
        [] as Torrent[],
        FALLBACK_TIMEOUT_MS
      ),
    ]);

    const ytsMovie = imdbCode
      ? ytsMatches.find(
          (m) => (m.imdb_code || "").toLowerCase() === imdbCode.toLowerCase()
        )
      : ytsMatches.find(
          (m) =>
            m.year === year &&
            (m.title_english || m.title || "").toLowerCase() === title.toLowerCase()
        );

    const primaryTorrents = mergeUniqueTorrents(
      ytsMovie?.torrents,
      torrentioTorrents,
      tpbTorrents
    );
    const wellSeededCount = primaryTorrents.filter((t) => (t.seeds ?? 0) >= 10).length;

    const [nyaaTorrents, fallbackSuggestions] = await Promise.all([
      wellSeededCount >= 2 || !title
        ? Promise.resolve([] as Torrent[])
        : withTimeout(
            fetchNyaaMovieFallbackTorrents(title, year),
            [] as Torrent[],
            NYAA_TIMEOUT_MS
          ),
      tmdbSuggestions.length >= 5
        ? Promise.resolve([] as Movie[])
        : withTimeout(
            ytsMovie?.id
              ? fetchYtsMovieSuggestions(ytsMovie.id).catch(() => [])
              : tmdbMovie.genres?.[0]
                ? fetchYtsMovies({
                    genre: tmdbMovie.genres[0],
                    sort_by: "seeds",
                    order_by: "desc",
                    limit: 6,
                  }).catch(() => [])
                : Promise.resolve([] as Movie[]),
            [] as Movie[],
            SUGGESTIONS_TIMEOUT_MS
          ),
    ]);

    const mergedTorrents = mergeUniqueTorrents(primaryTorrents, nyaaTorrents);
    const combinedSuggestions =
      tmdbSuggestions.length > 0 ? tmdbSuggestions : fallbackSuggestions;
    const verifiedDigitalTier =
      resolveVerifiedDigitalTorrentsResolution(mergedTorrents);
    const torrentTier =
      tmdbMovie.quality === "CAM"
        ? verifiedDigitalTier ?? (mergedTorrents.length > 0 ? "CAM" : null)
        : resolveTorrentsResolution(mergedTorrents);
    const embeddedTier =
      tmdbMovie.quality === "CAM"
        ? verifiedDigitalTier
          ? "HD"
          : "CAM"
        : parseResolutionTier(tmdbMovie.embedded_quality) ?? "HD";
    const resolvedQuality =
      formatDualResolution(torrentTier, embeddedTier) ?? undefined;

    return {
      movie: {
        ...tmdbMovie,
        id: numericId,
        quality: resolvedQuality,
        torrent_quality: torrentTier ?? undefined,
        embedded_quality: embeddedTier ?? undefined,
        yt_trailer_code: tmdbMovie.yt_trailer_code || ytsMovie?.yt_trailer_code,
        large_screenshot_image1: ytsMovie?.large_screenshot_image1,
        large_screenshot_image2: ytsMovie?.large_screenshot_image2,
        large_screenshot_image3: ytsMovie?.large_screenshot_image3,
        torrents: mergedTorrents,
      },
      suggestions: combinedSuggestions
        .filter((s) => !imdbCode || (s.imdb_code || "").toLowerCase() !== imdbCode.toLowerCase())
        .slice(0, 6),
    };
  }, lite));

  if (!payload) {
    return NextResponse.json({ error: "Movie not found." }, { status: 404 });
  }

  const hasTorrents = (payload.movie.torrents?.length ?? 0) > 0;
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control":
        lite || hasTorrents
          ? "public, s-maxage=300, stale-while-revalidate=600"
          : "public, s-maxage=60, stale-while-revalidate=120",
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const rawId = id.trim();
  const lite = new URL(request.url).searchParams.get("lite") === "1";

  // Support direct IMDb IDs (e.g. /api/movies/tt15398776)
  if (/^tt\d{5,9}$/i.test(rawId)) {
    const encodedId = imdbIdToMovieId(rawId);
    if (!encodedId) {
      return NextResponse.json({ error: "Invalid movie ID." }, { status: 400 });
    }
    return handleImdbMovieRequest(rawId.toLowerCase(), encodedId, lite);
  }

  const movieId = Number(rawId);
  if (!Number.isInteger(movieId) || movieId <= 0) {
    return NextResponse.json({ error: "Invalid movie ID." }, { status: 400 });
  }

  // Option 0: TMDB-encoded numeric ID (>= 2,000,000,000)
  const decodedTmdb = movieIdToTmdbId(movieId);
  if (decodedTmdb) {
    return handleTmdbMovieRequest(decodedTmdb, movieId, lite);
  }

  // Option 1: Cinemeta / IMDb-encoded numeric ID (1,000,000,000 .. 1,999,999,999)
  const decodedImdb = movieIdToImdbId(movieId);
  if (decodedImdb) {
    return handleImdbMovieRequest(decodedImdb, movieId, lite);
  }

  try {
    const cachedFull = lite ? getCachedPayload(`yts:${movieId}`) : null;
    const payload =
      cachedFull ??
      (await runWithCacheAndDedupe(
        lite ? `yts-lite:${movieId}` : `yts:${movieId}`,
        async () => {
          const [movie, suggestions] = await Promise.all([
            fetchYtsMovieDetails(movieId),
            withTimeout(
              fetchYtsMovieSuggestions(movieId).catch(() => []),
              [] as Movie[],
              SUGGESTIONS_TIMEOUT_MS
            ),
          ]);

          if (!movie) {
            return null;
          }

          if (lite) {
            return {
              movie: { ...movie, torrents: [] },
              suggestions,
            };
          }

      const existingTorrents = movie.torrents ?? [];
      const wellSeededCount = existingTorrents.filter(
        (t) => (t.seeds ?? 0) >= 10
      ).length;

      const needsCastPhotos = !movie.cast?.some((c) => Boolean(c.url_small_image));

      // Option 2: Query Torrentio alongside YTS, and fall back to Pirate Bay + Nyaa
      // when YTS has few or no well-seeded streams
      const [tmdbCast, torrentioFallback, tpbFallback, nyaaFallback] = await Promise.all([
        needsCastPhotos && movie.imdb_code
          ? withTimeout(
              fetchTmdbMovieCastByImdb(movie.imdb_code),
              null,
              FALLBACK_TIMEOUT_MS
            )
          : Promise.resolve(null),
        movie.imdb_code
          ? withTimeout(
              fetchTorrentioMovieTorrents(movie.imdb_code, 6),
              [] as Torrent[],
              FALLBACK_TIMEOUT_MS
            )
          : Promise.resolve([] as Torrent[]),
        wellSeededCount >= 2
          ? Promise.resolve([] as Torrent[])
          : withTimeout(
              fetchPirateBayMovieTorrents({
                imdbCode: movie.imdb_code,
                title: movie.title_english || movie.title || "",
                year: movie.year,
                limit: 4,
              }),
              [] as Torrent[],
              FALLBACK_TIMEOUT_MS
            ),
        wellSeededCount >= 2
          ? Promise.resolve([] as Torrent[])
          : withTimeout(
              fetchNyaaMovieFallbackTorrents(
                movie.title_english || movie.title || "",
                movie.year
              ),
              [] as Torrent[],
              NYAA_TIMEOUT_MS
            ),
      ]);

      const mergedTorrents = mergeUniqueTorrents(
        existingTorrents,
        torrentioFallback,
        tpbFallback,
        nyaaFallback
      );
      const torrentTier = resolveTorrentsResolution(mergedTorrents);
      const embeddedTier =
        parseResolutionTier(movie.embedded_quality) ??
        (torrentTier === "CAM" ? "CAM" : "HD");

      return {
        movie: {
          ...movie,
          cast: tmdbCast && tmdbCast.length > 0 ? tmdbCast : movie.cast,
          torrent_quality: torrentTier ?? undefined,
          embedded_quality: embeddedTier ?? undefined,
          quality:
            formatDualResolution(torrentTier, embeddedTier) ?? movie.quality,
          torrents: mergedTorrents,
        },
        suggestions,
      };
    }, lite));

    if (!payload) {
      return NextResponse.json({ error: "Movie not found." }, { status: 404 });
    }

    const hasTorrents = (payload.movie.torrents?.length ?? 0) > 0;
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control":
          lite || hasTorrents
            ? "public, s-maxage=300, stale-while-revalidate=600"
            : "public, s-maxage=60, stale-while-revalidate=120",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load movie details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
