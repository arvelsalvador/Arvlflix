export type CatalogSort =
  | "all"
  | "newest"
  | "popular"
  | "favorites"
  | "top_rated"
  | "decent_rated";

export interface CatalogUrlState<TGenre extends string> {
  genre: TGenre;
  page: number;
}

export interface CatalogFetchResult<TItem> {
  items: TItem[];
  hasMore: boolean;
  totalPages?: number;
  error: string | null;
}
