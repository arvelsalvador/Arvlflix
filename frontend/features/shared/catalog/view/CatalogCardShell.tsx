"use client";

import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import RatingBadge from "@/components/RatingBadge";
import {
  getFallbackGradient,
  shortTitle,
} from "@/features/shared/catalog/model/catalogPosterHelpers";
import CatalogPlayDisc from "./CatalogPlayDisc";

interface CatalogCardShellProps {
  id: number | string;
  title: string;
  posterUrls: readonly (string | null | undefined)[];
  rating?: number;
  year?: number;
  genre?: string;
  catalogLayout: boolean;
  isLoading?: boolean;
  topRightBadge?: ReactNode;
  metaRight?: ReactNode;
  metaExtra?: ReactNode;
  onSelect: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export default function CatalogCardShell({
  id,
  title,
  posterUrls,
  rating = 0,
  year,
  genre,
  catalogLayout,
  isLoading = false,
  topRightBadge,
  metaRight,
  metaExtra,
  onSelect,
  onMouseEnter,
  onMouseLeave,
}: CatalogCardShellProps) {
  const validUrls = useMemo(
    () =>
      posterUrls.filter((src): src is string => Boolean(src && src.trim())),
    [posterUrls]
  );
  const posterKey = validUrls.join("|");
  const [posterState, setPosterState] = useState({ key: posterKey, index: 0 });
  const posterIndex = posterState.key === posterKey ? posterState.index : 0;
  const activePoster = validUrls[posterIndex];
  const showImage = Boolean(activePoster);
  const gradient = getFallbackGradient(id);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect();
    }
  };

  return (
    <article
      data-tv-card=""
      tabIndex={0}
      onClick={onSelect}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onKeyDown={handleKeyDown}
      className="group flex flex-col cursor-pointer focus:outline-none"
    >
      {/* Poster */}
      <div
        className={clsx(
          "arvl-poster-hover relative aspect-[2/3] w-full overflow-hidden rounded-md border border-white/[0.08] shadow-[0_12px_30px_rgba(0,0,0,0.42)] group-focus-visible:ring-2 group-focus-visible:ring-white/70",
          showImage ? "bg-[#101424]" : `bg-gradient-to-b ${gradient}`
        )}
      >
        {showImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activePoster}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() =>
              setPosterState({ key: posterKey, index: posterIndex + 1 })
            }
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        )}

        {/* Subtle bottom vignette */}
        <div
          className={clsx(
            "absolute inset-x-0 bottom-0 pointer-events-none transition-opacity duration-300",
            showImage
              ? "h-2/5 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-65 group-hover:opacity-100"
              : "h-1/2 bg-gradient-to-t from-black/85 via-black/35 to-transparent opacity-100"
          )}
        />

        {/* Top row: optional right badge */}
        {topRightBadge && (
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center justify-end">
            {topRightBadge}
          </div>
        )}

        {/* Fallback overlay title when poster artwork is unavailable */}
        {!showImage && (
          <h3 className="absolute inset-x-3.5 bottom-3.5 z-10 text-lg sm:text-xl font-bold leading-tight text-white line-clamp-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] transition-opacity duration-200 group-hover:opacity-0">
            {shortTitle(title)}
          </h3>
        )}

        {/* Center play disc */}
        <CatalogPlayDisc isLoading={isLoading} />
      </div>

      {/* Metadata below poster */}
      <div className="mt-1.5 sm:mt-3 px-0.5">
        <div className="flex items-start gap-1 sm:gap-2">
          <h4
            className={clsx(
              catalogLayout ? "text-xs sm:text-base" : "text-xs sm:text-sm",
              "min-w-0 flex-1 font-bold text-white leading-snug line-clamp-2 group-hover:text-[#7AA4FF] transition-colors"
            )}
          >
            {title}
          </h4>
          {year && year > 0 ? (
            <span className="hidden sm:inline shrink-0 pt-0.5 text-xs font-medium tabular-nums text-slate-400">
              {year}
            </span>
          ) : null}
        </div>

        <div className="mt-1 sm:mt-2">
          <div
            className={clsx(
              "flex min-h-5 sm:min-h-6 items-center gap-1.5 sm:gap-2",
              catalogLayout ? "text-[11px] sm:text-sm" : "text-[11px] sm:text-xs"
            )}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              {genre && (
                <span
                  className={clsx(
                    "hidden sm:inline-block px-2 py-0.5 rounded-md bg-[#171D30] border border-white/[0.05] font-medium text-slate-300/90 truncate",
                    catalogLayout ? "text-xs" : "text-[11px]"
                  )}
                >
                  {genre}
                </span>
              )}
              {rating > 0 ? (
                <RatingBadge rating={rating} size="sm" className="shrink-0" />
              ) : (
                <span
                  title="Rating not available"
                  aria-label="Rating not available"
                  className="inline-flex shrink-0 items-center rounded-full backdrop-blur-md border border-white/10 bg-slate-900/75 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-semibold leading-none whitespace-nowrap text-slate-400"
                >
                  N/A
                </span>
              )}
            </div>
            {metaRight}
          </div>

          {metaExtra}
        </div>
      </div>
    </article>
  );
}
