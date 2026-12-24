"use client";

import { useState } from "react";
import Link from "next/link";
import { useMobileSaved } from "../model/mobileSaved";
import {
  getMobileWatchHref,
  getPosterFallbackGradient,
  type MobileCatalogItem,
} from "../model/mobileTypes";
import { BookmarkIcon } from "./MobileIcons";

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
  showRating = false,
  showQualityBadge = false,
  showGenreLine = false,
  showKindBadge = false,
  showBookmark = true,
  fromGenre,
  onRemove,
  removeLabel = "Remove",
}: PosterCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { isSaved, toggleSaved } = useMobileSaved();
  const saved = isSaved(item.id, item.kind);
  const href = getMobileWatchHref(item.kind, item.id, { genre: fromGenre });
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

          {showRating && item.rating > 0 && (
            <span className="absolute top-2 left-2 rounded-[6px] bg-[#0A1024]/88 border border-[#F5B724]/35 px-1.5 py-0.5 text-[10px] font-extrabold leading-tight text-[#F5B724]">
              {item.rating.toFixed(1)}
            </span>
          )}

          {showQualityBadge && !showKindBadge && (
            <span className="absolute bottom-2 left-2 rounded-[6px] bg-[#0A1024]/85 border-[1.7px] border-[var(--apk-outline-neutral)] px-1.5 py-0.5 text-[9.5px] font-bold leading-tight text-white">
              {item.quality || "HD"}
            </span>
          )}

          {showKindBadge && (
            <span className="absolute bottom-2 left-2 rounded-[6px] bg-[#060B22]/90 border-[1.7px] border-[var(--apk-outline-neutral)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#B6CCFF]">
              {item.kind}
            </span>
          )}
        </div>

        <p className="mt-2 truncate text-[12.5px] font-bold leading-snug text-white">
          {item.title}
        </p>
        {(item.year > 0 || (showGenreLine && item.genres.length > 0)) && (
          <p className="mt-0.5 truncate text-[11px] font-medium leading-tight text-[#7F8FB8]">
            {item.year > 0 ? item.year : ""}
            {showGenreLine && item.genres.length > 0
              ? `${item.year > 0 ? " · " : ""}${item.genres[0]}`
              : ""}
          </p>
        )}
      </Link>

      {/* Top-right circular bookmark toggle (hidden when onRemove is provided) */}
      {showBookmark && !onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleSaved(item);
          }}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
          className={`absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center transition-colors active:scale-95 cursor-pointer ${
            saved ? "apk-card-bookmark-saved" : "apk-card-bookmark"
          }`}
        >
          <BookmarkIcon filled={saved} className="h-[15px] w-[15px]" />
        </button>
      )}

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
