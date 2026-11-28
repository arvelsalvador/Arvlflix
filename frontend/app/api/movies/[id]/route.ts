import { NextResponse } from "next/server";
import {
  fetchYtsMovieDetails,
  fetchYtsMovies,
  fetchYtsMovieSuggestions,
} from "@/lib/yts";
import { fetchNyaaMovieFallbackTorrents } from "@/lib/nyaa";
import { fetchPirateBayMovieTorrents } from "@/lib/piratebay";
import {
  fetchCinemetaMovieDetails,
  imdbIdToMovieId,
  movieIdToImdbId,
} from "@/lib/cinemeta";
import type { Movie, Torrent } from "@/types/movie";

const FALLBACK_TIMEOUT_MS = 3200;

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

async function handleImdbMovieRequest(imdbCode: string, numericId: number) {
  // Fetch Cinemeta metadata, optional YTS match by IMDb code, and Pirate Bay torrents in parallel
  const [cinemetaMovie, ytsMatches, tpbByImdb] = await Promise.all([
    fetchCinemetaMovieDetails(imdbCode).catch(() => null),
    withTimeout(
      fetchYtsMovies({ query_term: imdbCode, limit: 1 }),
      [] as Movie[],
      2800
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
    return NextResponse.json({ error: "Movie not found." }, { status: 404 });
  }

  const baseMovie: Movie = cinemetaMovie
    ? {
        ...cinemetaMovie,
        id: numericId,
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
      };

  const title = baseMovie.title_english || baseMovie.title || "";
  const year = baseMovie.year;

  let tpbTorrents = tpbByImdb;
  if (tpbTorrents.length === 0 && title) {
    tpbTorrents = await withTimeout(
      fetchPirateBayMovieTorrents({ title, year, limit: 5 }),
      [] as Torrent[],
      FALLBACK_TIMEOUT_MS
    );
  }

  const primaryAndTpb = mergeUniqueTorrents(ytsMovie?.torrents, tpbTorrents);
  const wellSeededCount = primaryAndTpb.filter((t) => (t.seeds ?? 0) >= 10).length;

  const [nyaaTorrents, suggestions] = await Promise.all([
    wellSeededCount >= 2 || !title
      ? Promise.resolve([] as Torrent[])
      : withTimeout(
          fetchNyaaMovieFallbackTorrents(title, year),
          [] as Torrent[],
          2500
        ),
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
  ]);

  const mergedTorrents = mergeUniqueTorrents(primaryAndTpb, nyaaTorrents);

  return NextResponse.json({
    movie: { ...baseMovie, torrents: mergedTorrents },
    suggestions: suggestions
      .filter((s) => (s.imdb_code || "").toLowerCase() !== imdbCode.toLowerCase())
      .slice(0, 4),
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const rawId = id.trim();

  // Support direct IMDb IDs (e.g. /api/movies/tt15398776)
  if (/^tt\d{5,9}$/i.test(rawId)) {
    const encodedId = imdbIdToMovieId(rawId);
    if (!encodedId) {
      return NextResponse.json({ error: "Invalid movie ID." }, { status: 400 });
    }
    return handleImdbMovieRequest(rawId.toLowerCase(), encodedId);
  }

  const movieId = Number(rawId);
  if (!Number.isInteger(movieId) || movieId <= 0) {
    return NextResponse.json({ error: "Invalid movie ID." }, { status: 400 });
  }

  // Option 1: Cinemeta / IMDb-encoded numeric ID (>= 1,000,000,000)
  const decodedImdb = movieIdToImdbId(movieId);
  if (decodedImdb) {
    return handleImdbMovieRequest(decodedImdb, movieId);
  }

  try {
    const [movie, suggestions] = await Promise.all([
      fetchYtsMovieDetails(movieId),
      fetchYtsMovieSuggestions(movieId).catch(() => []),
    ]);

    if (!movie) {
      return NextResponse.json({ error: "Movie not found." }, { status: 404 });
    }

    const existingTorrents = movie.torrents ?? [];
    const wellSeededCount = existingTorrents.filter(
      (t) => (t.seeds ?? 0) >= 10
    ).length;

    // Option 2: When YTS has few or no well-seeded streams, query Pirate Bay + Nyaa
    // in parallel with a tight timeout cap so movie pages still open fast
    const [tpbFallback, nyaaFallback] =
      wellSeededCount >= 2
        ? [[] as Torrent[], [] as Torrent[]]
        : await Promise.all([
            withTimeout(
              fetchPirateBayMovieTorrents({
                imdbCode: movie.imdb_code,
                title: movie.title_english || movie.title || "",
                year: movie.year,
                limit: 4,
              }),
              [] as Torrent[],
              FALLBACK_TIMEOUT_MS
            ),
            withTimeout(
              fetchNyaaMovieFallbackTorrents(
                movie.title_english || movie.title || "",
                movie.year
              ),
              [] as Torrent[],
              2500
            ),
          ]);

    const mergedTorrents = mergeUniqueTorrents(
      existingTorrents,
      tpbFallback,
      nyaaFallback
    );

    return NextResponse.json({
      movie: { ...movie, torrents: mergedTorrents },
      suggestions,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load movie details.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
