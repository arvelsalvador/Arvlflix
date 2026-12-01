import type { SeriesShow } from "@/types/series";
import type {
  CatalogFetchResult,
  CatalogSort,
  CatalogUrlState,
} from "@/features/shared/catalog/model/catalogTypes";
import type { SERIES_GENRES } from "./constants";

export type SeriesGenre = (typeof SERIES_GENRES)[number];

export type SeriesSort = CatalogSort;

export type SeriesUrlState = CatalogUrlState<SeriesGenre>;

export interface SeriesCatalogQuery {
  genre: string;
  query: string;
  page: number;
  sort: SeriesSort;
}

export type SeriesCatalogResult = CatalogFetchResult<SeriesShow>;
