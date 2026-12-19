"use client";

import { useEffect, useRef, useState } from "react";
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

const SWIPE_THRESHOLD_PX = 42;

export default function FeaturedHeroCard({
  items,
  loading = false,
}: FeaturedHeroCardProps) {
  const { t } = useMobileLang();
  const { isSaved, toggleSaved } = useMobileSaved();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedPosterIds, setFailedPosterIds] = useState<Record<string, boolean>>({});
  const [failedBackdropIds, setFailedBackdropIds] = useState<Record<string, boolean>>({});

  const dragStartRef = useRef<{ x: number; y: number; locked: "none" | "x" | "y" } | null>(null);
  const suppressClickRef = useRef(false);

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

  const goRelative = (delta: number) => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + delta + slides.length) % slides.length);
  };

  const startDrag = (clientX: number, clientY: number) => {
    if (slides.length <= 1) return;
    dragStartRef.current = { x: clientX, y: clientY, locked: "none" };
    suppressClickRef.current = false;
  };

  const moveDrag = (clientX: number, clientY: number) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;

    if (start.locked === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    }

    if (start.locked === "x") {
      setPaused(true);
      setIsDragging(true);
      const clamped = Math.max(-110, Math.min(110, dx * 0.72));
      setDragOffset(clamped);
      if (Math.abs(dx) > 14) {
        suppressClickRef.current = true;
      }
    }
  };

  const endDrag = () => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start || start.locked !== "x") {
      setIsDragging(false);
      setDragOffset(0);
      return;
    }

    if (dragOffset <= -SWIPE_THRESHOLD_PX) {
      goRelative(1);
    } else if (dragOffset >= SWIPE_THRESHOLD_PX) {
      goRelative(-1);
    }

    setIsDragging(false);
    setDragOffset(0);
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 60);
  };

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
  const mediaKey = `${current.kind}:${current.id}`;
  const showPosterImg = Boolean(current.poster) && !failedPosterIds[mediaKey];
  const hasDistinctBackdrop =
    Boolean(current.backdrop) &&
    current.backdrop !== current.poster &&
    !failedBackdropIds[mediaKey];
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
      className="apk-hero-card relative overflow-hidden rounded-[22px] select-none touch-pan-y"
      onTouchStart={(e) => {
        const touch = e.touches[0];
        if (touch) startDrag(touch.clientX, touch.clientY);
      }}
      onTouchMove={(e) => {
        const touch = e.touches[0];
        if (touch) moveDrag(touch.clientX, touch.clientY);
      }}
      onTouchEnd={endDrag}
      onTouchCancel={endDrag}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") {
          startDrag(e.clientX, e.clientY);
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse" && e.buttons === 1) {
          moveDrag(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (e.pointerType === "mouse") endDrag();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && dragStartRef.current) endDrag();
      }}
      onClickCapture={(e) => {
        if (suppressClickRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {/* Distinct Backdrop Artwork Layer */}
      {hasDistinctBackdrop && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`bg-${mediaKey}`}
            src={current.backdrop}
            alt=""
            aria-hidden="true"
            onError={() =>
              setFailedBackdropIds((prev) => ({ ...prev, [mediaKey]: true }))
            }
            className="h-full w-full object-cover object-center opacity-55 transition-opacity duration-300"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(7,13,38,0.45) 0%, rgba(7,12,35,0.78) 54%, rgba(6,10,28,0.96) 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(6,10,28,0.72) 0%, rgba(6,10,28,0.18) 60%, rgba(6,10,28,0.45) 100%)",
            }}
          />
        </div>
      )}

      {/* Slide Content */}
      <div
        className="relative z-10 p-4"
        style={{
          transform: `translate3d(${dragOffset}px, 0, 0)`,
          transition: isDragging
            ? "none"
            : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div className="flex items-start gap-3.5">
          {/* Glowing Emerald-Bordered Vertical Poster */}
          <Link
            href={getMobileWatchHref(current.kind, current.id)}
            onClick={cacheCurrentPreview}
            draggable={false}
            className="apk-hero-poster relative block w-[98px] aspect-[2/3] shrink-0 overflow-hidden rounded-[13px] active:opacity-90 transition-opacity"
            style={{ background: fallbackBg }}
          >
            {showPosterImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.poster}
                alt={current.title}
                draggable={false}
                onError={() =>
                  setFailedPosterIds((prev) => ({ ...prev, [mediaKey]: true }))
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
              <span className="inline-flex items-center rounded-[8px] bg-[#2E6BFF] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-sm">
                {t("featured")}
              </span>
              {current.genres.slice(0, 2).map((genre) => (
                <span
                  key={genre}
                  className="inline-flex items-center rounded-[8px] border border-[#2C3E78] bg-[#0E183F]/90 px-2.5 py-1 text-[11px] font-semibold text-[#D9E4FF]"
                >
                  {genre}
                </span>
              ))}
              <span className="inline-flex items-center rounded-[8px] border border-[#2C3E78] bg-[#0E183F]/90 px-2.5 py-1 text-[11px] font-semibold text-[#D9E4FF]">
                {current.quality || "HD"}
              </span>
            </div>

            {/* Gold Rating Ring + Year & Kind */}
            <div className="mt-3 flex items-center gap-3">
              <RatingRing rating={current.rating} size={46} />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold text-white drop-shadow-sm">
                  {current.year > 0 ? `${current.year} · ` : ""}
                  {kindLabel}
                </p>
                <p className="truncate text-[12px] font-medium text-[#B0C0E8]">
                  {current.rating > 0
                    ? t("ratedOf", { rating: current.rating.toFixed(1) })
                    : "Featured pick"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Two-Tone Hero Title */}
        <h1 className="mt-3.5 font-[family-name:var(--font-poppins)] text-[26px] font-extrabold leading-[1.12] tracking-[-0.02em] text-white drop-shadow-sm">
          <span className="block">{lead}</span>
          {accent && <span className="block text-[#19CC88]">{accent}</span>}
        </h1>

        {/* Action Buttons */}
        <div className="mt-4 flex items-center gap-2.5">
          <Link
            href={getMobileWatchHref(current.kind, current.id, { autoplay: true })}
            onClick={cacheCurrentPreview}
            draggable={false}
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
                ? "border-[#2E6BFF] bg-[#172A66]/95 text-white"
                : "border-[#2C3E78] bg-[#0D1638]/90 text-white active:bg-[#162354]"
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
                      isCurrent ? "w-6 bg-[#2E6BFF]" : "w-1.5 bg-[#3B4F8F]"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
