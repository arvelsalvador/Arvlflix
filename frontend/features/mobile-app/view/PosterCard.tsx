"use client";

import { useState } from "react";
import Link from "next/link";
import ResolutionBadge from "@/components/ResolutionBadge";
import { parseResolutionLabel } from "@/lib/mediaQuality";
import {
  getMobileWatchHref,
  getPosterFallbackGradient,
  type MobileCatalogItem,
} from "../model/mobileTypes";

interface PosterCardProps {
  item: MobileCatalogItem;
  variant?: "carousel" | "carousel-lg" | "grid";
  showRating?: boolean;
  showQualityBadge?: boolean;
  showGenreLine?: boolean;
  showKindBadge?: boolean;
  showBookmark?: boolean;
  fromGenre?: string;
  onRemove?: () => void;
  removeLabel?: string;
}

export default function PosterCard({
  item,
  variant = "carousel",
  showKindBadge = false,
  fromGenre,
  onRemove,
  removeLabel = "Remove",
}: PosterCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const href = getMobileWatchHref(item.kind, item.id, { genre: fromGenre });
  const fallbackBg = getPosterFallbackGradient(item.title, item.id);
  const initial = (item.title.trim()[0] || "A").toUpperCase();
  const hasPoster = Boolean(item.poster) && !imgFailed;
  const hasDualSources =
    item.torrentQuality !== undefined || item.embeddedQuality !== undefined;
  const resolution = parseResolutionLabel(item.quality);
  const yearGenre = [
    item.year > 0 ? String(item.year) : null,
    item.genres[0] || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const cachePreview = () => {
    try {
      if (item.kind === "movie" && item.raw) {
        window.sessionStorage.setItem(
          `arvlflix_movie_${item.id}`,
          JSON.stringify(item.raw)
        );
      } else if (item.kind === "series" && item.raw) {
        window.sessionStorage.setItem(
          `arvlflix_series_${item.id}`,
          JSON.stringify(item.raw)
        );
      }
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div
      className={`group relative flex flex-col ${
        variant === "carousel-lg"
          ? "w-[144px] sm:w-[158px] shrink-0"
          : variant === "carousel"
            ? "w-[118px] sm:w-[132px] shrink-0"
            : "w-full min-w-0"
      }`}
    >
      <Link
        href={href}
        onClick={cachePreview}
        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4B82FF] rounded-[var(--apk-radius-md)] active:opacity-85 transition-opacity"
      >
        <div
          className="relative aspect-[2/3] w-full overflow-hidden rounded-[var(--apk-radius-md)] shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
          style={{ background: fallbackBg }}
        >
          {hasPoster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.poster}
              alt={item.title}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-end justify-start p-3 select-none">
              <span className="font-[family-name:var(--font-poppins)] text-[62px] font-extrabold leading-none text-white/25">
                {initial}
              </span>
            </div>
          )}

          {(hasDualSources || resolution) && (
            <ResolutionBadge
              quality={hasDualSources ? undefined : resolution}
              torrentQuality={hasDualSources ? item.torrentQuality : undefined}
              embeddedQuality={hasDualSources ? item.embeddedQuality : undefined}
              variant="poster"
              size="xs"
              className={`pointer-events-none absolute z-10 ${
                onRemove ? "bottom-2 right-2" : "top-2 right-2"
              }`}
            />
          )}

          {showKindBadge && (
            <span className="absolute bottom-2 left-2 rounded-[6px] bg-[#060B22]/90 border-[1.7px] border-[var(--apk-outline-neutral)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#B6CCFF]">
              {item.kind}
            </span>
          )}
        </div>

        {/* 3-row left-aligned metadata below poster */}
        <div className="mt-2 text-left">
          <p className="truncate text-[12.5px] font-bold leading-snug text-white">
            {item.title}
          </p>

          {yearGenre && (
            <p className="mt-0.5 truncate text-[11px] font-medium leading-tight text-[#7F8FB8] tabular-nums">
              {yearGenre}
            </p>
          )}

          <div className="mt-1 flex items-center gap-2 text-[11px] leading-tight">
            {item.rating > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#F5B724] tabular-nums">
                <span aria-hidden="true">★</span>
                <span>{item.rating.toFixed(1)}</span>
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-[#647499]">N/A</span>
            )}

            {typeof item.seeds === "number" && item.seeds > 0 && (
              <span className="inline-flex min-w-0 items-center gap-1 truncate text-[#8B9BC4] tabular-nums">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.7)]" />
                <span className="truncate">{item.seeds} seeds</span>
              </span>
            )}
          </div>
        </div>
      </Link>

      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`${removeLabel} ${item.title}`}
          className="apk-card-bookmark absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center active:bg-red-600/80 transition-colors cursor-pointer"
        >
          <span className="text-xs font-bold leading-none" aria-hidden="true">
            ×
          </span>
        </button>
      )}
    </div>
  );
}
