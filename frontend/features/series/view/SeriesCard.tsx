"use client";

import type { SeriesShow } from "@/types/series";
import CatalogCardShell from "@/features/shared/catalog/view/CatalogCardShell";

interface SeriesCardProps {
  show: SeriesShow;
  catalogLayout: boolean;
  onOpenSeries: (show: SeriesShow) => void;
}

export default function SeriesCard({
  show,
  catalogLayout,
  onOpenSeries,
}: SeriesCardProps) {
  return (
    <CatalogCardShell
      id={show.id}
      title={show.name}
      posterUrls={[show.poster]}
      rating={show.rating}
      year={show.year}
      genre={show.genres?.[0]}
      catalogLayout={catalogLayout}
      onSelect={() => onOpenSeries(show)}
    />
  );
}
