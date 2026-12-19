"use client";

import { useState } from "react";
import Link from "next/link";
import {
  getMobileWatchHref,
  getPosterFallbackGradient,
  type MobileCatalogItem,
} from "../model/mobileTypes";

interface PosterCardProps {
  item: MobileCatalogItem;
  variant?: "carousel" | "grid";
  showRating?: boolean;
  showKindBadge?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
}

export default function PosterCard({
  item,
  variant = "carousel",
  showRating = false,
  showKindBadge = false,
  onRemove,
  removeLabel = "Remove",
}: PosterCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const href = getMobileWatchHref(item.kind, item.id);
  const fallbackBg = getPosterFallbackGradient(item.title, item.id);
  const initial = (item.title.trim()[0] || "A").toUpperCase();
  const hasPoster = Boolean(item.poster) && !imgFailed;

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
        variant === "carousel" ? "w-[116px] sm:w-[132px] shrink-0" : "w-full min-w-0"
      }`}
    >
      <Link
        href={href}
        onClick={cachePreview}
        className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4B82FF] rounded-[14px] active:opacity-85 transition-opacity"
      >
        <div
          className="relative aspect-[2/3] w-full overflow-hidden rounded-[14px] border border-white/[0.08] shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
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

          {showRating && item.rating > 0 && (
            <span className="absolute top-1.5 right-1.5 rounded-md bg-[#060B22]/90 border border-[#F5B724]/50 px-1.5 py-0.5 text-[10px] font-extrabold text-[#F5B724]">
              {item.rating.toFixed(1)}
            </span>
          )}

          {showKindBadge && (
            <span className="absolute bottom-1.5 left-1.5 rounded-md bg-[#060B22]/90 border border-[#2E6BFF]/50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#B6CCFF]">
              {item.kind}
            </span>
          )}
        </div>

        <p className="mt-1.5 truncate text-[12.5px] font-bold leading-snug text-white">
          {item.title}
        </p>
        {variant === "grid" && item.year > 0 && (
          <p className="text-[11px] font-medium text-[#8B9BC4]">{item.year}</p>
        )}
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
          className="absolute top-1.5 left-1.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#060B22]/90 border border-white/20 text-white active:bg-red-600/80 transition-colors cursor-pointer"
        >
          <span className="text-xs font-bold leading-none" aria-hidden="true">
            ×
          </span>
        </button>
      )}
    </div>
  );
}
