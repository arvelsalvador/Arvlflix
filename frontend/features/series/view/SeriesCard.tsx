"use client";

import type { SeriesShow } from "@/types/series";
import { resolveSeriesResolution } from "@/lib/mediaQuality";
import ResolutionBadge from "@/components/ResolutionBadge";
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
  const resolution = resolveSeriesResolution(show);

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
      topRightBadge={
        resolution ? (
          <ResolutionBadge quality={resolution} variant="poster" size="sm" />
        ) : undefined
      }
    />
  );
}
