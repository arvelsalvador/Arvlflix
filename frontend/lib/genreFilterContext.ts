export type CatalogGenreKind = "movie" | "series" | "anime";

const CATALOG_GENRES_BY_KIND: Record<CatalogGenreKind, readonly string[]> = {
  movie: [
    "Action",
    "Drama",
    "Comedy",
    "Sci-Fi",
    "Thriller",
    "Horror",
    "Romance",
    "Adventure",
    "Animation",
    "Crime",
    "Fantasy",
  ],
  series: [
    "Action",
    "Drama",
    "Comedy",
    "Sci-Fi",
    "Thriller",
    "Crime",
    "Horror",
    "Romance",
    "Fantasy",
    "Adventure",
    "Mystery",
  ],
  anime: [
    "Action",
    "Adventure",
    "Comedy",
    "Drama",
    "Fantasy",
    "Horror",
    "Mystery",
    "Romance",
    "Sci-Fi",
    "Slice of Life",
    "Sports",
    "Supernatural",
  ],
};

export function matchCatalogGenre(
  kind: CatalogGenreKind,
  rawGenre?: string | null
): string {
  if (!rawGenre) return "";
  const normalized = rawGenre.trim().toLowerCase();
  if (!normalized || normalized === "all") return "";

  const candidates = CATALOG_GENRES_BY_KIND[kind];
  if (
    normalized === "science fiction" ||
    normalized === "sci fi" ||
    normalized === "sci-fi" ||
    normalized === "sci-fi & fantasy"
  ) {
    return candidates.includes("Sci-Fi") ? "Sci-Fi" : "";
  }
  if (normalized === "action & adventure") {
    return candidates.includes("Action") ? "Action" : "";
  }

  for (const genre of candidates) {
    if (genre.toLowerCase() === normalized) {
      return genre;
    }
  }
  return "";
}

/**
 * Resolves the genre filter for "See More" / "More Movies" links:
 * 1. Keeps the active filter genre when navigated from a filtered catalog view.
 * 2. Otherwise falls back to the item's primary filterable genre.
 * 3. Returns "" (unfiltered "All") if neither matches a supported catalog genre.
 */
export function resolveSeeMoreGenre(
  kind: CatalogGenreKind,
  activeFilterGenre?: string | null,
  itemGenres?: readonly string[] | null
): string {
  const fromFilter = matchCatalogGenre(kind, activeFilterGenre);
  if (fromFilter) return fromFilter;

  if (Array.isArray(itemGenres)) {
    for (const raw of itemGenres) {
      const matched = matchCatalogGenre(kind, raw);
      if (matched) return matched;
    }
  }
  return "";
}

export function buildGenreCatalogHref(
  basePath: string,
  kind: CatalogGenreKind,
  activeFilterGenre?: string | null,
  itemGenres?: readonly string[] | null
): string {
  const genre = resolveSeeMoreGenre(kind, activeFilterGenre, itemGenres);
  return genre ? `${basePath}?genre=${encodeURIComponent(genre)}` : basePath;
}

export function appendGenreParam(
  href: string,
  genre?: string | null
): string {
  const trimmed = (genre || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "all") return href;
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}genre=${encodeURIComponent(trimmed)}`;
}
