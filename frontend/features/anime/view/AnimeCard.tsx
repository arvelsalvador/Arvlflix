"use client";

import type { AnimeShow } from "@/types/anime";
import { resolveAnimeResolutionSources } from "@/lib/mediaQuality";
import ResolutionBadge from "@/components/ResolutionBadge";
import CatalogCardShell from "@/features/shared/catalog/view/CatalogCardShell";

interface AnimeCardProps {
  show: AnimeShow;
  catalogLayout: boolean;
  onOpenAnime: (show: AnimeShow) => void;
}

export default function AnimeCard({
  show,
  catalogLayout,
  onOpenAnime,
}: AnimeCardProps) {
  const resolutionSources = resolveAnimeResolutionSources(show);

  return (
    <CatalogCardShell
      id={show.id}
      title={show.title}
      posterUrls={[show.poster]}
      rating={show.rating}
      year={show.year}
      genre={show.genres?.[0]}
      catalogLayout={catalogLayout}
      onSelect={() => onOpenAnime(show)}
      topRightBadge={
        resolutionSources.label ? (
          <ResolutionBadge
            torrentQuality={resolutionSources.torrent}
            embeddedQuality={resolutionSources.embedded}
            variant="poster"
            size="sm"
          />
        ) : undefined
      }
    />
  );
}
