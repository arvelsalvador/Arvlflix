"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  getMobileWatchHref,
  getPosterFallbackGradient,
  splitHeroTitle,
  type MobileCatalogItem,
} from "../model/mobileTypes";
import { BookmarkIcon, PlayIcon } from "./MobileIcons";
import RatingRing from "./RatingRing";

interface FeaturedHeroCardProps {
  items: MobileCatalogItem[];
  loading?: boolean;
}

export default function FeaturedHeroCard({
  items,
  loading = false,
}: FeaturedHeroCardProps) {
  const { t } = useMobileLang();
  const { isSaved, toggleSaved } = useMobileSaved();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedPosterIds, setFailedPosterIds] = useState<Record<string, boolean>>({});

  const slides = items.slice(0, 5);
  const safeIdx = slides.length > 0 ? activeIndex % slides.length : 0;
  const current = slides[safeIdx];

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [slides.length, paused]);

  if (loading || !current) {
    return (
      <section
        aria-label="Featured title loading"
        className="apk-hero-card rounded-[22px] p-4"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-[98px] aspect-[2/3] shrink-0 rounded-[14px] bg-[#131F4A] animate-pulse" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="flex gap-2">
              <div className="h-6 w-20 rounded-lg bg-[#1A2A60] animate-pulse" />
              <div className="h-6 w-24 rounded-lg bg-[#14204D] animate-pulse" />
            </div>
            <div className="flex gap-2">
              <div className="h-6 w-20 rounded-lg bg-[#14204D] animate-pulse" />
              <div className="h-6 w-12 rounded-lg bg-[#14204D] animate-pulse" />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <div className="h-11 w-11 rounded-full bg-[#162354] animate-pulse" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-28 rounded bg-[#1A285B] animate-pulse" />
                <div className="h-3 w-32 rounded bg-[#14204D] animate-pulse" />
              </div>
            </div>
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-7 w-48 rounded bg-[#19285E] animate-pulse" />
          <div className="h-7 w-36 rounded bg-[#133840] animate-pulse" />
        </div>
        <div className="mt-4 flex gap-2.5">
          <div className="h-12 flex-1 rounded-[14px] bg-[#14B87A]/40 animate-pulse" />
          <div className="h-12 w-28 rounded-[14px] bg-[#14204D] animate-pulse" />
        </div>
      </section>
    );
  }

  const saved = isSaved(current.id, current.kind);
  const { lead, accent } = splitHeroTitle(current.title);
  const posterKey = `${current.kind}:${current.id}`;
  const showPosterImg = Boolean(current.poster) && !failedPosterIds[posterKey];
  const fallbackBg = getPosterFallbackGradient(current.title, current.id);
  const kindLabel =
    current.kind === "series"
      ? t("seriesKind")
      : current.kind === "anime"
        ? t("animeKind")
        : t("movie");

  const cacheCurrentPreview = () => {
    try {
      if (current.kind === "movie" && current.raw) {
        window.sessionStorage.setItem(
          `arvlflix_movie_${current.id}`,
          JSON.stringify(current.raw)
        );
      } else if (current.kind === "series" && current.raw) {
        window.sessionStorage.setItem(
          `arvlflix_series_${current.id}`,
          JSON.stringify(current.raw)
        );
      }
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section
      aria-label={`Featured: ${current.title}`}
      className="apk-hero-card rounded-[22px] p-4"
      onPointerDown={() => setPaused(true)}
    >
      <div className="flex items-start gap-3.5">
        {/* Glowing Emerald-Bordered Vertical Poster */}
        <Link
          href={getMobileWatchHref(current.kind, current.id)}
          onClick={cacheCurrentPreview}
          className="apk-hero-poster relative block w-[98px] aspect-[2/3] shrink-0 overflow-hidden rounded-[13px] active:opacity-90 transition-opacity"
          style={{ background: fallbackBg }}
        >
          {showPosterImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.poster}
              alt={current.title}
              onError={() =>
                setFailedPosterIds((prev) => ({ ...prev, [posterKey]: true }))
              }
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-end p-2">
              <span className="text-[11px] font-extrabold uppercase leading-tight tracking-tight text-white drop-shadow">
                {current.title}
              </span>
            </div>
          )}
        </Link>

        {/* Right Metadata Column */}
        <div className="min-w-0 flex-1">
          {/* Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-[8px] bg-[#2E6BFF] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
              {t("featured")}
            </span>
            {current.genres.slice(0, 2).map((genre) => (
              <span
                key={genre}
                className="inline-flex items-center rounded-[8px] border border-[#2C3E78] bg-[#121D46] px-2.5 py-1 text-[11px] font-semibold text-[#D9E4FF]"
              >
                {genre}
              </span>
            ))}
            <span className="inline-flex items-center rounded-[8px] border border-[#2C3E78] bg-[#121D46] px-2.5 py-1 text-[11px] font-semibold text-[#D9E4FF]">
              {current.quality || "HD"}
            </span>
          </div>

          {/* Gold Rating Ring + Year & Kind */}
          <div className="mt-3 flex items-center gap-3">
            <RatingRing rating={current.rating} size={46} />
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-bold text-white">
                {current.year > 0 ? `${current.year} · ` : ""}
                {kindLabel}
              </p>
              <p className="truncate text-[12px] font-medium text-[#93A4CE]">
                {current.rating > 0
                  ? t("ratedOf", { rating: current.rating.toFixed(1) })
                  : "Featured pick"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Two-Tone Hero Title */}
      <h1 className="mt-3.5 font-[family-name:var(--font-poppins)] text-[26px] font-extrabold leading-[1.12] tracking-[-0.02em] text-white">
        <span className="block">{lead}</span>
        {accent && (
          <span className="block text-[#19CC88]">{accent}</span>
        )}
      </h1>

      {/* Action Buttons */}
      <div className="mt-4 flex items-center gap-2.5">
        <Link
          href={getMobileWatchHref(current.kind, current.id, { autoplay: true })}
          onClick={cacheCurrentPreview}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#14B87A] px-4 text-[15px] font-extrabold text-[#041810] shadow-[0_6px_18px_rgba(20,184,122,0.3)] active:bg-[#10A16A] transition-colors"
        >
          <PlayIcon className="h-4 w-4" />
          <span>{t("watchNow")}</span>
        </Link>

        <button
          type="button"
          onClick={() => toggleSaved(current)}
          aria-pressed={saved}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border px-4 text-[14.5px] font-bold transition-colors cursor-pointer ${
            saved
              ? "border-[#2E6BFF] bg-[#172A66] text-white"
              : "border-[#2C3E78] bg-[#0D1638] text-white active:bg-[#162354]"
          }`}
        >
          <BookmarkIcon filled={saved} className="h-[18px] w-[18px]" />
          <span>{saved ? t("savedLabel") : t("save")}</span>
        </button>
      </div>

      {/* Slide Indicator Dots */}
      {slides.length > 1 && (
        <div
          className="mt-3 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Featured slides"
        >
          {slides.map((slide, idx) => {
            const isCurrent = idx === safeIdx;
            return (
              <button
                key={`${slide.kind}-${slide.id}`}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Show featured slide ${idx + 1}: ${slide.title}`}
                onClick={() => {
                  setPaused(true);
                  setActiveIndex(idx);
                }}
                className="flex h-6 items-center justify-center px-1 cursor-pointer"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${
                    isCurrent
                      ? "w-6 bg-[#2E6BFF]"
                      : "w-1.5 bg-[#2A3B73]"
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
