"use client";

import type { AnimeShow } from "@/types/anime";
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
        <span className="px-2 py-0.5 rounded-full bg-[#2F6BFF]/85 backdrop-blur-md border border-[#5B8EFF]/40 text-[10px] font-bold uppercase tracking-wide text-white">
          {show.type || "Anime"}
        </span>
      }
    />
  );
}
