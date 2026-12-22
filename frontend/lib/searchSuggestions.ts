import {
  SEARCH_SUGGESTIONS_CONFIG,
  type SearchSuggestionsConfig,
} from "./searchSuggestionsConfig";

export type SuggestionKind = "movie" | "series" | "anime";

export interface RawSuggestionCandidate {
  id: number;
  kind: SuggestionKind;
  title: string;
  altTitles?: string[];
  year: number;
  releaseDate?: string;
  rating: number;
  poster: string;
  backdrop?: string;
  genre?: string;
  popularity: number;
  voteCount: number;
  status?: string;
}

export interface SearchSuggestion {
  id: number;
  kind: SuggestionKind;
  title: string;
  year: number;
  rating: number;
  poster: string;
  backdrop?: string;
  genre?: string;
  typeLabel: "Movie" | "Series" | "Anime";
  href: string;
}

export const SUGGESTION_TYPE_LABELS: Record<
  SuggestionKind,
  "Movie" | "Series" | "Anime"
> = {
  movie: "Movie",
  series: "Series",
  anime: "Anime",
};

/**
 * Normalize text for title matching: lowercase, strip diacritics,
 * remove punctuation, and collapse whitespace.
 */
export function normalizeSearchText(value: string): string {
  return (value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Match tier between a candidate's title(s) and the user's query:
 *   3 = exact normalized title match
 *   2 = normalized title starts with the normalized query
 *   1 = normalized title contains the query or all query tokens
 *   0 = no match (must never be shown regardless of popularity)
 */
export function getTitleMatchTier(
  title: string,
  altTitles: string[] | undefined,
  normalizedQuery: string
): 0 | 1 | 2 | 3 {
  if (!normalizedQuery) return 0;

  const queryTokens = normalizedQuery.split(" ").filter(Boolean);
  const candidates = [title, ...(altTitles ?? [])]
    .map(normalizeSearchText)
    .filter(Boolean);

  let best: 0 | 1 | 2 | 3 = 0;

  for (const normTitle of candidates) {
    if (normTitle === normalizedQuery) {
      return 3;
    }
    if (normTitle.startsWith(normalizedQuery)) {
      if (best < 2) best = 2;
      continue;
    }
    if (normTitle.includes(normalizedQuery)) {
      if (best < 1) best = 1;
      continue;
    }
    if (queryTokens.length > 1) {
      const titleTokens = normTitle.split(" ");
      const allTokensMatch = queryTokens.every((qt) =>
        titleTokens.some((tt) => tt.startsWith(qt) || tt.includes(qt))
      );
      if (allTokensMatch && best < 1) {
        best = 1;
      }
    }
  }

  return best;
}

function parseIsoDateMs(dateStr?: string): number | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Returns true if the title is recently released or upcoming so it isn't
 * hidden solely for having low vote counts.
 */
export function isNewOrUpcomingRelease(
  candidate: Pick<RawSuggestionCandidate, "releaseDate" | "year" | "status">,
  now: Date = new Date(),
  config: SearchSuggestionsConfig = SEARCH_SUGGESTIONS_CONFIG
): boolean {
  const statusLower = (candidate.status || "").trim().toLowerCase();
  if (
    statusLower === "upcoming" ||
    statusLower === "not_yet_released" ||
    statusLower === "not yet released" ||
    statusLower === "in production" ||
    statusLower === "planned"
  ) {
    return true;
  }

  const nowMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const releaseMs = parseIsoDateMs(candidate.releaseDate);
  if (releaseMs !== null) {
    const diffDays = (nowMs - releaseMs) / 86_400_000;
    // Released within the last `newReleaseWindowDays` OR upcoming within `upcomingReleaseWindowDays`
    if (
      diffDays <= config.newReleaseWindowDays &&
      diffDays >= -config.upcomingReleaseWindowDays
    ) {
      return true;
    }
    return false;
  }

  // Fallback when only a year is available (e.g. AniList / YTS / TVMaze)
  const currentYear = now.getUTCFullYear();
  return candidate.year >= currentYear;
}

/**
 * Checks whether a candidate passes the popularity / vote-count gate.
 * Exact title matches always pass; new/upcoming releases bypass vote_count.
 */
export function passesPopularityGate(
  candidate: RawSuggestionCandidate,
  matchTier: 0 | 1 | 2 | 3,
  isNewOrUpcoming: boolean,
  config: SearchSuggestionsConfig = SEARCH_SUGGESTIONS_CONFIG
): boolean {
  if (matchTier === 0) return false;
  // Rule 5: Always show an exact title match
  if (matchTier === 3) return true;

  const pop = Number.isFinite(candidate.popularity) ? candidate.popularity : 0;
  const votes = Number.isFinite(candidate.voteCount) ? candidate.voteCount : 0;

  if (candidate.kind === "anime") {
    const t = config.thresholds.anime;
    if (isNewOrUpcoming) {
      return pop >= t.minNewReleasePopularity;
    }
    return pop >= t.minPopularity;
  }

  const t =
    candidate.kind === "series"
      ? config.thresholds.series
      : config.thresholds.movie;

  // Rule 5: Don't hide new or upcoming releases only because they have few votes
  if (isNewOrUpcoming) {
    return pop >= t.minNewReleasePopularity;
  }

  if (pop >= t.highPopularityBypass) {
    return true;
  }

  return pop >= t.minPopularity && votes >= t.minVoteCount;
}

/**
 * Normalize popularity across TMDB (typically 0-500) and AniList (typically 0-800,000)
 * onto a comparable 0-100 logarithmic scale so movies, series, and anime rank fairly.
 */
function computeNormalizedPopularity(candidate: RawSuggestionCandidate): number {
  const pop = Math.max(0, Number.isFinite(candidate.popularity) ? candidate.popularity : 0);
  const votes = Math.max(0, Number.isFinite(candidate.voteCount) ? candidate.voteCount : 0);

  if (candidate.kind === "anime") {
    // AniList popularity ~ 1,500 -> ~50, 50,000 -> ~78, 500,000 -> ~95
    if (pop <= 0) return 0;
    return Math.min(100, (Math.log10(pop + 1) / Math.log10(800_000)) * 100);
  }

  // TMDB popularity + vote_count blend
  const popScore = pop > 0 ? Math.min(100, (Math.log10(pop + 1) / Math.log10(400)) * 100) : 0;
  const voteScore =
    votes > 0 ? Math.min(100, (Math.log10(votes + 1) / Math.log10(25_000)) * 100) : 0;

  return popScore * 0.65 + voteScore * 0.35;
}

function computeRecencyBoost(
  candidate: Pick<RawSuggestionCandidate, "year" | "releaseDate" | "status">,
  now: Date,
  config: SearchSuggestionsConfig
): number {
  const currentYear = now.getUTCFullYear();
  if (isNewOrUpcomingRelease(candidate, now, config)) {
    return config.maxRecencyBoost;
  }
  if (!candidate.year || candidate.year <= 0) return 0;
  const ageYears = Math.max(0, currentYear - candidate.year);
  if (ageYears > config.recencyBoostYears) return 0;
  const ratio = 1 - ageYears / (config.recencyBoostYears + 1);
  return Math.round(config.maxRecencyBoost * ratio * 100) / 100;
}

export function buildSuggestionHref(kind: SuggestionKind, id: number): string {
  if (kind === "series") return `/series/${id}`;
  if (kind === "anime") return `/anime/${id}`;
  return `/movie/${id}`;
}

export interface RankSuggestionsOptions {
  limit?: number;
  now?: Date;
  config?: SearchSuggestionsConfig;
}

/**
 * Filter, deduplicate, and rank search suggestion candidates according to
 * the configured rules.
 */
export function rankSearchSuggestions(
  query: string,
  candidates: RawSuggestionCandidate[],
  options?: RankSuggestionsOptions
): SearchSuggestion[] {
  const config = options?.config ?? SEARCH_SUGGESTIONS_CONFIG;
  const now = options?.now ?? new Date();
  const limit = Math.max(
    1,
    Math.min(options?.limit ?? config.maxSuggestions, config.maxSuggestions)
  );
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length < config.minQueryLength) {
    return [];
  }

  interface ScoredCandidate {
    candidate: RawSuggestionCandidate;
    matchTier: 1 | 2 | 3;
    score: number;
    normTitleKey: string;
  }

  const scored: ScoredCandidate[] = [];

  for (const candidate of candidates) {
    if (!candidate || !candidate.id || !candidate.title?.trim()) continue;

    const matchTier = getTitleMatchTier(
      candidate.title,
      candidate.altTitles,
      normalizedQuery
    );
    if (matchTier === 0) continue;

    const isNew = isNewOrUpcomingRelease(candidate, now, config);
    if (!passesPopularityGate(candidate, matchTier, isNew, config)) continue;

    const popScore = computeNormalizedPopularity(candidate);
    const recencyBoost = computeRecencyBoost(candidate, now, config);
    const posterBonus = candidate.poster ? 1.5 : 0;

    scored.push({
      candidate,
      matchTier,
      score: popScore + recencyBoost + posterBonus,
      normTitleKey: `${normalizeSearchText(candidate.title)}:${candidate.year || 0}`,
    });
  }

  // Rule 6: Order by match tier (Exact -> Starts-with -> Other),
  // then by popularity + recency score, then year, then rating.
  scored.sort((a, b) => {
    if (b.matchTier !== a.matchTier) return b.matchTier - a.matchTier;
    if (b.score !== a.score) return b.score - a.score;
    if (b.candidate.year !== a.candidate.year) {
      return (b.candidate.year || 0) - (a.candidate.year || 0);
    }
    return (b.candidate.rating || 0) - (a.candidate.rating || 0);
  });

  // Rule 2: No duplicates — dedupe by (kind, id) AND normalized (title, year)
  const seenKindIds = new Set<string>();
  const seenTitleYears = new Set<string>();
  const results: SearchSuggestion[] = [];

  for (const entry of scored) {
    const { candidate, normTitleKey } = entry;
    const kindIdKey = `${candidate.kind}:${candidate.id}`;
    if (seenKindIds.has(kindIdKey)) continue;
    if (seenTitleYears.has(normTitleKey)) continue;

    seenKindIds.add(kindIdKey);
    seenTitleYears.add(normTitleKey);

    results.push({
      id: candidate.id,
      kind: candidate.kind,
      title: candidate.title.trim(),
      year: candidate.year > 0 ? candidate.year : 0,
      rating:
        typeof candidate.rating === "number" && Number.isFinite(candidate.rating)
          ? Math.round(candidate.rating * 10) / 10
          : 0,
      poster: candidate.poster || "",
      backdrop: candidate.backdrop || candidate.poster || "",
      genre: candidate.genre,
      typeLabel: SUGGESTION_TYPE_LABELS[candidate.kind],
      href: buildSuggestionHref(candidate.kind, candidate.id),
    });

    if (results.length >= limit) break;
  }

  return results;
}
