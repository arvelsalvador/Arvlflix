"use client";

import { useMemo, useState } from "react";
import type { SeriesShow } from "@/types/series";
import { SERIES_SORT } from "@/features/series/model/constants";
import { sortSeriesShows } from "@/features/series/model/seriesHelpers";
import type { SeriesSort } from "@/features/series/model/types";
import SeriesGridView from "@/features/series/view/SeriesGrid";

export type { SeriesSort };

export interface SeriesGridProps {
  shows: SeriesShow[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  activeGenre?: string;
  catalogLayout?: boolean;
  sort?: SeriesSort;
  onSortChange?: (sort: SeriesSort) => void;
  currentPage?: number;
  hasMore?: boolean;
  onPageChange?: (page: number) => void;
  onSearchSeries: (query: string) => void;
  onOpenSeries: (show: SeriesShow) => void;
  onBackHome: () => void;
}

export default function SeriesGrid({
  shows,
  sort: controlledSort,
  onSortChange,
  ...rest
}: SeriesGridProps) {
  const [internalSort, setInternalSort] = useState<SeriesSort>(SERIES_SORT.ALL);
  const activeSort = controlledSort ?? internalSort;

  const handleSortChange = (value: SeriesSort) => {
    setInternalSort(value);
    onSortChange?.(value);
  };

  const visibleShows = useMemo(
    () => sortSeriesShows(shows, activeSort),
    [shows, activeSort]
  );

  return (
    <SeriesGridView
      visibleShows={visibleShows}
      totalCount={shows.length}
      activeSort={activeSort}
      onSortChange={handleSortChange}
      {...rest}
    />
  );
}
