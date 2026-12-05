import { fetchCinemetaMovieDetails, imdbIdToMovieId } from "@/lib/cinemeta";
import type { Movie } from "@/types/movie";

const VIDSRC_LATEST_BASE = "https://vidsrc.me/movies/latest";
const FETCH_TIMEOUT_MS = 4500;
const ENRICH_TIMEOUT_MS = 2500;
const PAGE_CACHE_TTL_MS = 5 * 60 * 1000;
const META_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_META_CACHE = 400;

interface VidSrcLatestItem {
  imdb_id?: string;
  tmdb_id?: string;
  title?: string;
  quality?: string;
  time_added?: string;
}

interface VidSrcLatestResponse {
  result?: VidSrcLatestItem[];
  pages?: number;
}

interface CachedRawPage {
  items: VidSrcLatestItem[];
  totalPages: number;
  expiresAt: number;
}

interface CachedMovieMeta {
  movie: Movie;
  expiresAt: number;
}

const RAW_PAGE_CACHE = new Map<number, CachedRawPage>();
const ENRICHED_CACHE = new Map<string, CachedMovieMeta>();

const LOW_QUALITY_RE = /\b(cam|hdcam|ts|telesync|hdts|tc|workprint)\b/i;

function parseTitleAndYear(rawTitle?: string): { title: string; year: number } {
  const cleaned = (rawTitle || "").trim();
  const match = /^(.*?)\s+\(?((?:19|20)\d{2})\)?$/.exec(cleaned);
  if (match) {
    return {
      title: match[1].trim() || cleaned,
      year: Number.parseInt(match[2], 10) || 0,
    };
  }
  return { title: cleaned || "Untitled", year: 0 };
}

function buildFallbackMovie(item: VidSrcLatestItem, movieId: number, imdbCode: string): Movie {
  const { title, year } = parseTitleAndYear(item.title);
  return {
    id: movieId,
    imdb_code: imdbCode,
    title,
    title_english: title,
    title_long: year ? `${title} (${year})` : title,
    year,
    rating: 0,
    date_uploaded: item.time_added,
    large_cover_image: `https://images.metahub.space/poster/medium/${imdbCode}/img`,
    medium_cover_image: `https://images.metahub.space/poster/small/${imdbCode}/img`,
    background_image: `https://images.metahub.space/background/medium/${imdbCode}/img`,
    background_image_original: `https://images.metahub.space/background/medium/${imdbCode}/img`,
  };
}

async function fetchRawVidSrcPage(pageNum: number): Promise<CachedRawPage | null> {
  const cached = RAW_PAGE_CACHE.get(pageNum);
  if (cached && Date.now() < cached.expiresAt) {
    return cached;
  }

  try {
    const res = await fetch(`${VIDSRC_LATEST_BASE}/page-${pageNum}.json`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as VidSrcLatestResponse;
    const items = Array.isArray(data.result) ? data.result : [];
    const totalPages =
      typeof data.pages === "number" && data.pages > 0 ? data.pages : 1;

    const entry: CachedRawPage = {
      items,
      totalPages,
      expiresAt: Date.now() + PAGE_CACHE_TTL_MS,
    };
    RAW_PAGE_CACHE.set(pageNum, entry);
    return entry;
  } catch {
    return null;
  }
}

async function enrichVidSrcItem(item: VidSrcLatestItem): Promise<Movie | null> {
  const imdbCode = (item.imdb_id || "").trim().toLowerCase();
  const movieId = imdbIdToMovieId(imdbCode);
  if (!movieId) return null;

  const cached = ENRICHED_CACHE.get(imdbCode);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.movie;
  }

  const fallback = buildFallbackMovie(item, movieId, imdbCode);
  let movie = fallback;

  try {
    const detailed = await Promise.race([
      fetchCinemetaMovieDetails(imdbCode).catch(() => null),
      new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), ENRICH_TIMEOUT_MS)
      ),
    ]);
    if (detailed) {
      movie = {
        ...detailed,
        id: movieId,
        imdb_code: imdbCode,
        year: detailed.year || fallback.year,
        date_uploaded: item.time_added || detailed.date_uploaded,
      };
    }
  } catch {
    // Keep Metahub + VidSrc fallback metadata
  }

  if (ENRICHED_CACHE.size >= MAX_META_CACHE && !ENRICHED_CACHE.has(imdbCode)) {
    const oldestKey = ENRICHED_CACHE.keys().next().value;
    if (oldestKey !== undefined) ENRICHED_CACHE.delete(oldestKey);
  }
  ENRICHED_CACHE.set(imdbCode, {
    movie,
    expiresAt: Date.now() + META_CACHE_TTL_MS,
  });

  return movie;
}

/**
 * Fetch latest embed-ready movies from VidSrc's catalog and enrich with
 * Cinemeta/IMDb posters, ratings, and genres. Every returned movie has a valid
 * IMDb ID so users can play via either Embed or Torrent on the watch page.
 */
export async function fetchVidSrcLatestMovies(
  page = 1,
  limit = 20
): Promise<{ movies: Movie[]; hasMore: boolean; totalPages: number }> {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

  // VidSrc returns ~50 items per page; map app pagination cleanly onto VidSrc pages
  const startOffset = (safePage - 1) * safeLimit;
  const firstVidSrcPage = Math.floor(startOffset / 50) + 1;
  const offsetInFirst = startOffset % 50;

  const firstRaw = await fetchRawVidSrcPage(firstVidSrcPage);
  if (!firstRaw || firstRaw.items.length === 0) {
    return { movies: [], hasMore: false, totalPages: 1 };
  }

  const combinedRaw: VidSrcLatestItem[] = [...firstRaw.items.slice(offsetInFirst)];
  const totalRemotePages = firstRaw.totalPages;

  if (combinedRaw.length < safeLimit + 6 && firstVidSrcPage < totalRemotePages) {
    const secondRaw = await fetchRawVidSrcPage(firstVidSrcPage + 1);
    if (secondRaw?.items.length) {
      combinedRaw.push(...secondRaw.items);
    }
  }

  const seenImdb = new Set<string>();
  const filtered: VidSrcLatestItem[] = [];
  for (const item of combinedRaw) {
    const imdbCode = (item.imdb_id || "").trim().toLowerCase();
    if (!/^tt\d{5,9}$/i.test(imdbCode) || seenImdb.has(imdbCode)) continue;
    if (item.quality && LOW_QUALITY_RE.test(item.quality)) continue;
    seenImdb.add(imdbCode);
    filtered.push(item);
    if (filtered.length >= safeLimit) break;
  }

  const enriched = await Promise.all(filtered.map((item) => enrichVidSrcItem(item)));
  const movies = enriched.filter((m): m is Movie => m !== null);

  const approxTotalItems = totalRemotePages * 50;
  const totalPages = Math.max(1, Math.ceil(approxTotalItems / safeLimit));
  const hasMore = safePage < totalPages && movies.length > 0;

  return { movies, hasMore, totalPages };
}
