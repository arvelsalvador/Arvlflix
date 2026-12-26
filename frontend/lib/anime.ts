import type {
  AnimeDetailResponse,
  AnimeEpisode,
  AnimeSeasonOption,
  AnimeShow,
  AnimeTorrent,
} from "@/types/anime";
import type { RawSuggestionCandidate } from "@/lib/searchSuggestions";
import {
  formatDualResolution,
  resolveTorrentsResolution,
} from "@/lib/mediaQuality";
import { scoreAnimeTorrent, searchNyaaRss } from "@/lib/nyaa";

const ANILIST_API = "https://graphql.anilist.co";
const REQUEST_TIMEOUT_MS = 10000;

interface AniListMedia {
  id: number;
  siteUrl?: string | null;
  title?: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  };
  format?: string | null;
  episodes?: number | null;
  status?: string | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null; month?: number | null; day?: number | null };
  averageScore?: number | null;
  popularity?: number | null;
  duration?: number | null;
  genres?: string[];
  studios?: { nodes?: { name: string }[] };
  description?: string | null;
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
  };
  bannerImage?: string | null;
  trailer?: {
    id?: string | null;
    site?: string | null;
  } | null;
  streamingEpisodes?: {
    title?: string | null;
    thumbnail?: string | null;
  }[];
  relations?: {
    edges?: AniListRelationEdge[];
  };
}

interface AniListRelationNode {
  id: number;
  type?: string | null;
  format?: string | null;
  episodes?: number | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null };
  title?: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  };
  relations?: {
    edges?: AniListRelationEdge[];
  };
}

interface AniListRelationEdge {
  relationType?: string | null;
  node?: AniListRelationNode | null;
}

const SEASON_FORMATS = new Set(["TV", "TV_SHORT", "ONA", "OVA"]);

function extractAnimeSeasons(raw: AniListMedia): AnimeSeasonOption[] {
  const byId = new Map<number, AniListRelationNode>();

  const currentNode: AniListRelationNode = {
    id: raw.id,
    type: "ANIME",
    format: raw.format,
    episodes: raw.episodes,
    seasonYear: raw.seasonYear,
    startDate: raw.startDate,
    title: raw.title,
    relations: raw.relations,
  };
  byId.set(raw.id, currentNode);

  const collectEdges = (edges?: AniListRelationEdge[]) => {
    for (const edge of edges ?? []) {
      const relType = edge.relationType;
      const node = edge.node;
      if (!node?.id) continue;
      if (relType !== "PREQUEL" && relType !== "SEQUEL") continue;
      if (node.type && node.type !== "ANIME") continue;
      if (node.format && !SEASON_FORMATS.has(node.format)) continue;
      if (!byId.has(node.id)) {
        byId.set(node.id, node);
      }
      if (node.relations?.edges) {
        collectEdges(node.relations.edges);
      }
    }
  };

  collectEdges(raw.relations?.edges);

  const sorted = Array.from(byId.values()).sort((a, b) => {
    const yearA = a.seasonYear || a.startDate?.year || 9999;
    const yearB = b.seasonYear || b.startDate?.year || 9999;
    if (yearA !== yearB) return yearA - yearB;
    return a.id - b.id;
  });

  return sorted.map((node, index) => ({
    id: node.id,
    seasonNumber: index + 1,
    title:
      node.title?.english ||
      node.title?.romaji ||
      node.title?.native ||
      `Season ${index + 1}`,
    episodesCount: node.episodes ?? null,
    year: node.seasonYear || node.startDate?.year || 0,
    isCurrent: node.id === raw.id,
  }));
}

function stripHtml(html?: string | null): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatFormatLabel(format?: string | null): string {
  switch (format) {
    case "TV":
    case "TV_SHORT":
      return "TV";
    case "MOVIE":
      return "Movie";
    case "OVA":
      return "OVA";
    case "ONA":
      return "ONA";
    case "SPECIAL":
      return "Special";
    default:
      return "Anime";
  }
}

function formatStatusLabel(status?: string | null): string | undefined {
  switch (status) {
    case "RELEASING":
      return "Currently Airing";
    case "FINISHED":
      return "Finished Airing";
    case "NOT_YET_RELEASED":
      return "Upcoming";
    case "HIATUS":
      return "On Hiatus";
    default:
      return status || undefined;
  }
}

function normalizeAniList(raw: AniListMedia): AnimeShow {
  const title =
    raw.title?.english || raw.title?.romaji || raw.title?.native || "Untitled Anime";
  const poster = raw.coverImage?.extraLarge || raw.coverImage?.large || "";
  const backdrop = raw.bannerImage || poster;
  const year = raw.seasonYear || raw.startDate?.year || 0;
  // AniList averageScore is 0–100; convert to 0–10 scale
  const rating =
    typeof raw.averageScore === "number" && raw.averageScore > 0
      ? Number((raw.averageScore / 10).toFixed(1))
      : 0;

  const isReleased = raw.status !== "NOT_YET_RELEASED";

  return {
    id: raw.id,
    title,
    title_english: raw.title?.english || undefined,
    title_japanese: raw.title?.native || undefined,
    type: formatFormatLabel(raw.format),
    episodes_count: raw.episodes ?? null,
    status: formatStatusLabel(raw.status),
    year,
    rating,
    scored_by: raw.popularity ?? undefined,
    duration: raw.duration ? `${raw.duration} min per ep` : undefined,
    genres: (raw.genres ?? []).slice(0, 5),
    studios: (raw.studios?.nodes ?? []).map((s) => s.name).slice(0, 3),
    synopsis:
      stripHtml(raw.description) || "No synopsis available for this anime yet.",
    poster,
    backdrop,
    trailer_youtube_id:
      raw.trailer?.site?.toLowerCase() === "youtube" && raw.trailer.id
        ? raw.trailer.id
        : null,
    url: raw.siteUrl || undefined,
    embedded_quality: isReleased ? "HD" : undefined,
    quality: isReleased ? "HD" : undefined,
  };
}

const MEDIA_CARD_FIELDS = `
  id
  siteUrl
  title { romaji english native }
  format
  episodes
  status
  seasonYear
  startDate { year month day }
  averageScore
  popularity
  duration
  genres
  studios(isMain: true) { nodes { name } }
  description(asHtml: false)
  coverImage { extraLarge large }
  bannerImage
  trailer { id site }
`;

async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown>
): Promise<T> {
  const res = await fetch(ANILIST_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "ArvlFlix/1.0",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`AniList API returned HTTP ${res.status}`);
  }

  const payload = (await res.json()) as {
    data?: T;
    errors?: { message?: string }[];
  };

  if (payload.errors?.length && !payload.data) {
    throw new Error(payload.errors[0]?.message || "AniList GraphQL error");
  }

  return payload.data as T;
}

export type AnimeApiFilter =
  | "bypopularity"
  | "airing"
  | "favorite"
  | "newest"
  | "top_rated"
  | "decent_rated";

export interface AnimeCatalogPage {
  items: AnimeShow[];
  hasMore: boolean;
  totalPages?: number;
}

interface AniListPageInfo {
  hasNextPage?: boolean | null;
  lastPage?: number | null;
}

export async function fetchPopularAnimePage(
  limit = 25,
  filter: AnimeApiFilter = "bypopularity",
  genre?: string,
  page = 1
): Promise<AnimeCatalogPage> {
  const perPage = Math.min(Math.max(limit, 1), 50);
  const safePage = Math.max(1, Math.floor(page));

  const sort =
    filter === "airing"
      ? ["TRENDING_DESC", "POPULARITY_DESC"]
      : filter === "favorite" ||
          filter === "top_rated" ||
          filter === "decent_rated"
        ? ["SCORE_DESC", "POPULARITY_DESC"]
        : filter === "newest"
          ? ["START_DATE_DESC", "POPULARITY_DESC"]
          : ["TRENDING_DESC", "POPULARITY_DESC"];

  const statusFilter = filter === "airing" ? "RELEASING" : undefined;
  const genreFilter = genre?.trim() || undefined;
  const scoreGreater =
    filter === "top_rated" ? 75 : filter === "decent_rated" ? 1 : undefined;
  const scoreLesser = filter === "decent_rated" ? 75 : undefined;

  const query = `
    query ($page: Int, $perPage: Int, $sort: [MediaSort], $status: MediaStatus, $statusNot: MediaStatus, $genre: String, $scoreGreater: Int, $scoreLesser: Int) {
      Page(page: $page, perPage: $perPage) {
        pageInfo {
          hasNextPage
          lastPage
        }
        media(type: ANIME, isAdult: false, sort: $sort, status: $status, status_not: $statusNot, genre: $genre, averageScore_greater: $scoreGreater, averageScore_lesser: $scoreLesser) {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
  `;

  const data = await queryAniList<{
    Page?: { pageInfo?: AniListPageInfo; media?: AniListMedia[] };
  }>(query, {
    page: safePage,
    perPage,
    sort,
    status: statusFilter,
    statusNot: filter === "newest" ? "NOT_YET_RELEASED" : undefined,
    genre: genreFilter,
    scoreGreater,
    scoreLesser,
  });

  const list = data?.Page?.media ?? [];
  const pageInfo = data?.Page?.pageInfo;
  const hasMore = Boolean(pageInfo?.hasNextPage) && list.length > 0;
  const totalPages = !hasMore
    ? Math.max(1, list.length > 0 ? safePage : Math.min(safePage, pageInfo?.lastPage ?? safePage))
    : undefined;

  return {
    items: list.map(normalizeAniList),
    hasMore,
    totalPages,
  };
}

export async function fetchPopularAnime(
  limit = 25,
  filter: AnimeApiFilter = "bypopularity",
  genre?: string,
  page = 1
): Promise<AnimeShow[]> {
  const result = await fetchPopularAnimePage(limit, filter, genre, page);
  return result.items;
}

export async function searchAnimePage(
  queryText: string,
  limit = 25,
  page = 1
): Promise<AnimeCatalogPage> {
  const trimmed = queryText.trim();
  if (!trimmed) {
    return fetchPopularAnimePage(limit, "bypopularity", undefined, page);
  }

  const perPage = Math.min(Math.max(limit, 1), 50);
  const safePage = Math.max(1, Math.floor(page));
  const query = `
    query ($search: String, $page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        pageInfo {
          hasNextPage
          lastPage
        }
        media(type: ANIME, isAdult: false, search: $search, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
  `;

  const data = await queryAniList<{
    Page?: { pageInfo?: AniListPageInfo; media?: AniListMedia[] };
  }>(query, {
    search: trimmed,
    page: safePage,
    perPage,
  });

  const list = data?.Page?.media ?? [];
  const pageInfo = data?.Page?.pageInfo;
  const hasMore = Boolean(pageInfo?.hasNextPage) && list.length > 0;
  const totalPages = !hasMore ? Math.max(1, safePage) : undefined;

  return {
    items: list.map(normalizeAniList),
    hasMore,
    totalPages,
  };
}

export async function searchAnime(
  queryText: string,
  limit = 25,
  page = 1
): Promise<AnimeShow[]> {
  const result = await searchAnimePage(queryText, limit, page);
  return result.items;
}

function formatAniListIsoDate(
  startDate?: { year?: number | null; month?: number | null; day?: number | null }
): string | undefined {
  if (!startDate?.year) return undefined;
  const y = String(startDate.year).padStart(4, "0");
  const m = String(startDate.month || 1).padStart(2, "0");
  const d = String(startDate.day || 1).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Fast AniList search for live suggestions with raw popularity, status,
 * releaseDate, and alternate (romaji/english/native) titles.
 */
export async function searchAnimeSuggestions(
  queryText: string,
  limit = 20
): Promise<RawSuggestionCandidate[]> {
  const trimmed = queryText.trim();
  if (!trimmed) return [];

  const perPage = Math.min(Math.max(limit, 1), 30);
  const query = `
    query ($search: String, $perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(type: ANIME, isAdult: false, search: $search, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
          id
          title { romaji english native }
          status
          seasonYear
          startDate { year month day }
          averageScore
          popularity
          genres
          coverImage { extraLarge large }
          bannerImage
        }
      }
    }
  `;

  const data = await queryAniList<{
    Page?: { media?: AniListMedia[] };
  }>(query, {
    search: trimmed,
    perPage,
  });

  const list = data?.Page?.media ?? [];
  const candidates: RawSuggestionCandidate[] = [];

  for (const raw of list) {
    if (!raw?.id) continue;
    const title = (
      raw.title?.english ||
      raw.title?.romaji ||
      raw.title?.native ||
      ""
    ).trim();
    if (!title) continue;

    const altTitles = [raw.title?.romaji, raw.title?.english, raw.title?.native]
      .map((t) => (t || "").trim())
      .filter((t) => Boolean(t) && t !== title);

    const year = raw.seasonYear || raw.startDate?.year || 0;
    const rating =
      typeof raw.averageScore === "number" && raw.averageScore > 0
        ? Number((raw.averageScore / 10).toFixed(1))
        : 0;
    const poster = raw.coverImage?.large || raw.coverImage?.extraLarge || "";
    const backdrop = raw.bannerImage || poster;

    candidates.push({
      id: raw.id,
      kind: "anime",
      title,
      altTitles: altTitles.length > 0 ? altTitles : undefined,
      year,
      releaseDate: formatAniListIsoDate(raw.startDate),
      rating,
      poster,
      backdrop,
      genre: raw.genres?.[0],
      popularity: typeof raw.popularity === "number" ? raw.popularity : 0,
      voteCount: typeof raw.popularity === "number" ? raw.popularity : 0,
      status: raw.status || undefined,
    });
  }

  return candidates;
}

function buildAnimeSearchQueries(
  english?: string | null,
  romaji?: string | null
): string[] {
  const candidates: string[] = [];
  const add = (raw?: string | null) => {
    if (!raw) return;
    const cleaned = raw.replace(/[:–—!?]+/g, " ").replace(/\s+/g, " ").trim();
    if (cleaned.length >= 2) candidates.push(cleaned);
  };

  // Prefer romaji first on Nyaa (most anime sub groups use romaji titles), then short English title
  add(romaji);
  if (english) {
    // Split combined titles like "Demon Slayer: Kimetsu no Yaiba" into each part
    const parts = english.split(/\s*[:–—]\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      for (const p of parts) add(p);
    } else {
      add(english);
    }
  }

  // Dedupe case-insensitively and keep at most 2 concise queries
  const seen = new Set<string>();
  return candidates
    .filter((q) => {
      const key = q.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 2);
}

export async function searchAnimeEpisodeTorrents(
  title: string,
  episodeNumber: number
): Promise<AnimeTorrent[]> {
  const baseTitle = title.split(/\s*[:–—]\s*/)[0]?.trim() || title.trim();
  const padded = String(episodeNumber).padStart(2, "0");
  const items = await searchNyaaRss({
    query: `${baseTitle} ${padded}`,
    category: "1_2",
    limit: 20,
  });

  // Prefer exact episode matches, then high-seed batches
  const exact = items.filter((t) => t.episode === episodeNumber && t.seeds > 0);
  const batches = items.filter((t) => t.isBatch && t.seeds > 0);
  const combined = [...exact, ...batches];
  return (combined.length > 0 ? combined : items).slice(0, 6);
}

export async function fetchAnimeDetails(
  animeId: number
): Promise<AnimeDetailResponse | null> {
  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        ${MEDIA_CARD_FIELDS}
        streamingEpisodes { title thumbnail }
        relations {
          edges {
            relationType
            node {
              id
              type
              format
              episodes
              seasonYear
              startDate { year }
              title { romaji english native }
              relations {
                edges {
                  relationType
                  node {
                    id
                    type
                    format
                    episodes
                    seasonYear
                    startDate { year }
                    title { romaji english native }
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  const data = await queryAniList<{ Media?: AniListMedia | null }>(query, {
    id: animeId,
  });

  const raw = data?.Media;
  if (!raw?.id) return null;

  const anime = normalizeAniList(raw);
  const searchQueries = buildAnimeSearchQueries(
    raw.title?.english,
    raw.title?.romaji
  );

  const searchResults = await Promise.all(
    searchQueries.map((q) =>
      searchNyaaRss({ query: q, category: "1_2", limit: 45 })
    )
  );

  const seenHashes = new Set<string>();
  const allTorrents: AnimeTorrent[] = [];
  for (const list of searchResults) {
    for (const t of list) {
      if (seenHashes.has(t.infoHash)) continue;
      seenHashes.add(t.infoHash);
      allTorrents.push(t);
    }
  }
  // Rank by browser-friendly streaming score (seeders + H.264/MP4 + fast startup size)
  allTorrents.sort((a, b) => scoreAnimeTorrent(b) - scoreAnimeTorrent(a));

  // Group single-episode torrents by episode number
  const torrentsByEp = new Map<number, AnimeTorrent[]>();
  for (const t of allTorrents) {
    if (t.episode !== null) {
      const list = torrentsByEp.get(t.episode) ?? [];
      list.push(t);
      torrentsByEp.set(t.episode, list);
    }
  }

  // Extract clean episode titles & thumbnails from AniList streamingEpisodes when available
  const episodeTitles = new Map<number, string>();
  const episodeThumbnails = new Map<number, string>();
  for (const item of raw.streamingEpisodes ?? []) {
    if (!item.title) continue;
    const match = /^Episode\s+(\d+)\s*[-–:]\s*(.+)$/i.exec(item.title.trim());
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num)) {
        episodeTitles.set(num, match[2].trim());
        if (item.thumbnail) {
          episodeThumbnails.set(num, item.thumbnail);
        }
      }
    }
  }

  let episodes: AnimeEpisode[] = [];

  if (anime.type.toLowerCase() === "movie") {
    const movieStreams = allTorrents.filter((t) => !t.isBatch).slice(0, 8);
    episodes = [
      {
        number: 1,
        title: anime.title,
        image: anime.backdrop || anime.poster || undefined,
        torrents:
          movieStreams.length > 0 ? movieStreams : allTorrents.slice(0, 8),
      },
    ];
  } else {
    const highestTorrentEp =
      torrentsByEp.size > 0 ? Math.max(...torrentsByEp.keys()) : 0;
    const totalEpisodes = Math.min(
      Math.max(anime.episodes_count ?? 0, highestTorrentEp, episodeTitles.size),
      200
    );

    if (totalEpisodes > 0) {
      episodes = Array.from({ length: totalEpisodes }, (_, idx) => {
        const num = idx + 1;
        return {
          number: num,
          title: episodeTitles.get(num) || `Episode ${num}`,
          image: episodeThumbnails.get(num) || undefined,
          torrents: (torrentsByEp.get(num) ?? []).slice(0, 5),
        };
      });
    } else if (allTorrents.length > 0) {
      episodes = [
        {
          number: 1,
          title: "Available Releases",
          image: anime.backdrop || anime.poster || undefined,
          torrents: allTorrents.slice(0, 8),
        },
      ];
    }
  }

  const seasons = extractAnimeSeasons(raw);
  const torrentTier = resolveTorrentsResolution(allTorrents);
  const embeddedTier = raw.status !== "NOT_YET_RELEASED" ? "HD" : null;
  const enrichedAnime: AnimeShow = {
    ...anime,
    torrent_quality: torrentTier ?? undefined,
    embedded_quality: embeddedTier ?? undefined,
    quality: formatDualResolution(torrentTier, embeddedTier) ?? anime.quality,
  };

  return {
    anime: enrichedAnime,
    episodes,
    allTorrents: allTorrents.slice(0, 20),
    seasons,
  };
}
