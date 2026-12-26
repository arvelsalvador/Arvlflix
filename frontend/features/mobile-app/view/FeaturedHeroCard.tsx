"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ResolutionBadge from "@/components/ResolutionBadge";
import { useMobileLang } from "../model/mobileI18n";
import { useMobileSaved } from "../model/mobileSaved";
import {
  getMobileWatchHref,
  getPosterFallbackGradient,
  type MobileCatalogItem,
  type MobileMediaKind,
} from "../model/mobileTypes";
import { BookmarkIcon, PlayIcon } from "./MobileIcons";
import RatingRing from "./RatingRing";

interface FeaturedHeroCardProps {
  movies: MobileCatalogItem[];
  series: MobileCatalogItem[];
  anime: MobileCatalogItem[];
  loadingMovies?: boolean;
  loadingSeries?: boolean;
  loadingAnime?: boolean;
}

const SWIPE_THRESHOLD_PX = 32;
const FLICK_MIN_PX = 18;
const FLICK_VELOCITY_PX_MS = 0.32;

export default function FeaturedHeroCard({
  movies,
  series,
  anime,
  loadingMovies = false,
  loadingSeries = false,
  loadingAnime = false,
}: FeaturedHeroCardProps) {
  const { t } = useMobileLang();
  const { isSaved, toggleSaved } = useMobileSaved();
  const [featuredKind, setFeaturedKind] = useState<MobileMediaKind>("movie");
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideAnim, setSlideAnim] = useState<"none" | "next" | "prev">("none");
  const [animNonce, setAnimNonce] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedPosterIds, setFailedPosterIds] = useState<Record<string, boolean>>({});
  const [failedBackdropIds, setFailedBackdropIds] = useState<Record<string, boolean>>({});

  const dragStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: "none" | "x" | "y";
  } | null>(null);
  const suppressClickRef = useRef(false);

  const rawPool =
    featuredKind === "series"
      ? series
      : featuredKind === "anime"
        ? anime
        : movies;
  const isCurrentLoading =
    featuredKind === "series"
      ? loadingSeries
      : featuredKind === "anime"
        ? loadingAnime
        : loadingMovies;

  const slides = rawPool.slice(0, 5);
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
      setSlideAnim("next");
      setAnimNonce((n) => n + 1);
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [slides.length, paused]);

  const switchCategory = (nextKind: MobileMediaKind) => {
    if (nextKind === featuredKind) return;
    setFeaturedKind(nextKind);
    setActiveIndex(0);
    setSlideAnim("next");
    setAnimNonce((n) => n + 1);
    setPaused(true);
  };

  const goRelative = (delta: number) => {
    if (slides.length <= 1) return;
    setSlideAnim(delta > 0 ? "next" : "prev");
    setAnimNonce((n) => n + 1);
    setActiveIndex((prev) => (prev + delta + slides.length) % slides.length);
  };

  const startDrag = (clientX: number, clientY: number) => {
    if (slides.length <= 1) return;
    dragStartRef.current = {
      x: clientX,
      y: clientY,
      time: Date.now(),
      locked: "none",
    };
    suppressClickRef.current = false;
  };

  const moveDrag = (clientX: number, clientY: number) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;

    if (start.locked === "none") {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      start.locked = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    }

    if (start.locked === "x") {
      setPaused(true);
      setIsDragging(true);
      const clamped = Math.max(-120, Math.min(120, dx * 0.85));
      setDragOffset(clamped);
      if (Math.abs(dx) > 12) {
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

    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = Math.abs(dragOffset) / elapsed;
    const shouldAdvance =
      Math.abs(dragOffset) >= SWIPE_THRESHOLD_PX ||
      (Math.abs(dragOffset) >= FLICK_MIN_PX && velocity >= FLICK_VELOCITY_PX_MS);

    if (shouldAdvance) {
      goRelative(dragOffset < 0 ? 1 : -1);
    }

    setIsDragging(false);
    setDragOffset(0);
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 50);
  };

  const categoryTabs: { id: MobileMediaKind; label: string }[] = [
    { id: "movie", label: t("movies") },
    { id: "series", label: t("series") },
    { id: "anime", label: t("anime") },
  ];

  const renderCategoryToggle = () => (
    <div
      className="relative z-20 mb-3.5 flex items-center"
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        role="tablist"
        aria-label="Featured category"
        className="inline-flex items-center rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] p-1"
      >
        {categoryTabs.map((tab) => {
          const active = featuredKind === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchCategory(tab.id)}
              className={`min-h-[32px] rounded-[var(--apk-radius-xs)] px-3.5 text-[12px] font-bold transition-all cursor-pointer ${
                active
                  ? "bg-[#3568FF] text-white"
                  : "text-[var(--apk-btn-text)] active:text-white"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  if (isCurrentLoading || !current) {
    return (
      <section
        aria-label="Featured title loading"
        className="apk-hero-card rounded-[var(--apk-radius-lg)] p-4"
      >
        {renderCategoryToggle()}
        <div className="flex items-center justify-between gap-3.5">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1.5">
              <div className="h-6 w-3/4 rounded bg-[#1A285B] animate-pulse" />
              <div className="h-6 w-1/2 rounded bg-[#162354] animate-pulse" />
            </div>
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-full bg-[#162354] animate-pulse" />
              <div className="h-3.5 w-28 rounded bg-[#1A285B] animate-pulse" />
            </div>
            <div className="h-3 w-32 rounded bg-[#14204D] animate-pulse" />
            <div className="flex gap-2 pt-1">
              <div className="h-11 w-32 rounded-[var(--apk-radius-sm)] bg-[#3168FF]/40 animate-pulse" />
              <div className="h-11 w-22 rounded-[var(--apk-radius-sm)] bg-[#14204D] animate-pulse" />
            </div>
          </div>
          <div className="w-[104px] aspect-[2/3] shrink-0 rounded-[var(--apk-radius-md)] bg-[#131F4A] animate-pulse" />
        </div>
        <div className="mt-4 flex items-center gap-1.5">
          <div className="h-1.5 w-6 rounded-full bg-[#3168FF]/50" />
          <div className="h-1.5 w-1.5 rounded-full bg-white/20" />
          <div className="h-1.5 w-1.5 rounded-full bg-white/20" />
        </div>
      </section>
    );
  }

  const saved = isSaved(current.id, current.kind);
  const mediaKey = `${current.kind}:${current.id}`;
  const showPosterImg = Boolean(current.poster) && !failedPosterIds[mediaKey];
  const backdropSrc = current.backdrop || current.poster;
  const hasBackdrop = Boolean(backdropSrc) && !failedBackdropIds[mediaKey];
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

  const slideAnimClass =
    !isDragging && slideAnim === "next"
      ? "apk-slide-next"
      : !isDragging && slideAnim === "prev"
        ? "apk-slide-prev"
        : "";

  return (
    <section
      aria-label={`Featured: ${current.title}`}
      className="apk-hero-card relative overflow-hidden rounded-[var(--apk-radius-lg)] select-none touch-pan-y"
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
      {/* Soft Ambient Blurred Backdrop Artwork Layer (Movies, Series & Anime) */}
      {hasBackdrop && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`bg-${mediaKey}`}
            src={backdropSrc}
            alt=""
            aria-hidden="true"
            onError={() =>
              setFailedBackdropIds((prev) => ({ ...prev, [mediaKey]: true }))
            }
            className="h-full w-full scale-110 object-cover object-center opacity-70 blur-[18px]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(7,12,30,0.94) 0%, rgba(11,17,38,0.78) 45%, rgba(16,22,40,0.44) 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(7,12,30,0.34) 0%, rgba(7,12,30,0.14) 48%, rgba(6,10,26,0.82) 100%)",
            }}
          />
        </div>
      )}

      <div className="relative z-10 p-4">
        {/* Top-Left Pill Toggle: Movies | Series | Anime */}
        {renderCategoryToggle()}

        {/* Swipeable Two-Column Layout */}
        <div
          key={`${mediaKey}-${animNonce}`}
          className={`flex items-center justify-between gap-3.5 ${slideAnimClass}`}
          style={{
            transform: isDragging
              ? `translate3d(${dragOffset}px, 0, 0)`
              : undefined,
            transition: isDragging
              ? "none"
              : "transform 140ms cubic-bezier(0.2, 0.9, 0.3, 1)",
          }}
        >
          {/* Left Column: Title, Rating + Meta, Genres, CTAs */}
          <div className="min-w-0 flex-1">
            <h1 className="font-[family-name:var(--font-poppins)] text-[22px] sm:text-[26px] font-extrabold leading-[1.14] tracking-[-0.02em] text-white line-clamp-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
              {current.title}
            </h1>

            {/* Gold Rating Ring + Year | Kind | HD */}
            <div className="mt-2.5 flex items-center gap-2">
              <RatingRing rating={current.rating} size={38} />
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[12px] font-medium text-[#D6E0F5]">
                {current.year > 0 && <span>{current.year}</span>}
                {current.year > 0 && (
                  <span className="text-white/30" aria-hidden="true">
                    |
                  </span>
                )}
                <span>{kindLabel}</span>
                {(current.quality ||
                  current.torrentQuality !== undefined ||
                  current.embeddedQuality !== undefined) && (
                  <>
                    <span className="text-white/30" aria-hidden="true">
                      |
                    </span>
                    <ResolutionBadge
                      quality={
                        current.torrentQuality !== undefined ||
                        current.embeddedQuality !== undefined
                          ? undefined
                          : current.quality
                      }
                      torrentQuality={
                        current.torrentQuality !== undefined ||
                        current.embeddedQuality !== undefined
                          ? current.torrentQuality
                          : undefined
                      }
                      embeddedQuality={
                        current.torrentQuality !== undefined ||
                        current.embeddedQuality !== undefined
                          ? current.embeddedQuality
                          : undefined
                      }
                      size="sm"
                    />
                  </>
                )}
              </div>
            </div>

            {/* Comma-separated Genres */}
            {current.genres.length > 0 && (
              <p className="mt-2 truncate text-[12px] font-medium text-[#A9B7D8]">
                {current.genres.slice(0, 3).join(", ")}
              </p>
            )}

            {/* Action Buttons: Royal Blue Watch now + Dark Save */}
            <div className="mt-3.5 flex items-center gap-2">
              <Link
                href={getMobileWatchHref(current.kind, current.id, {
                  autoplay: true,
                })}
                onClick={cacheCurrentPreview}
                draggable={false}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--apk-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-5 sm:px-6 text-[13px] sm:text-[14px] font-bold text-white active:bg-[#2A5CE6] transition-colors whitespace-nowrap"
              >
                <PlayIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{t("watchNow")}</span>
              </Link>

              <button
                type="button"
                onClick={() => toggleSaved(current)}
                aria-pressed={saved}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--apk-radius-sm)] px-3 sm:px-3.5 text-[13px] sm:text-[14px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  saved
                    ? "border-[1.7px] border-transparent bg-[#3568FF] text-white"
                    : "apk-neutral-btn"
                }`}
              >
                <BookmarkIcon filled={saved} className="h-[15px] w-[15px] shrink-0" />
                <span>{saved ? t("savedLabel") : t("save")}</span>
              </button>
            </div>
          </div>

          {/* Right Column: Clean Rounded Poster with top-left Featured Badge */}
          <Link
            href={getMobileWatchHref(current.kind, current.id)}
            onClick={cacheCurrentPreview}
            draggable={false}
            className="relative block w-[104px] sm:w-[124px] aspect-[2/3] shrink-0 overflow-hidden rounded-[var(--apk-radius-md)] shadow-[0_12px_28px_rgba(0,0,0,0.55)] active:opacity-90 transition-opacity"
            style={{ background: fallbackBg }}
          >
            {showPosterImg ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.poster}
                alt={current.title}
                draggable={false}
                onError={() =>
                  setFailedPosterIds((prev) => ({
                    ...prev,
                    [mediaKey]: true,
                  }))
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

            <span className="absolute top-2 left-2 rounded-[6px] bg-[#3568FF] px-2 py-0.5 text-[10px] font-bold leading-tight text-white shadow-md">
              {t("featured").charAt(0) + t("featured").slice(1).toLowerCase()}
            </span>
          </Link>
        </div>

        {/* Left-Aligned Slide Indicator Dots */}
        {slides.length > 1 && (
          <div
            className="mt-3.5 flex items-center justify-start gap-1.5"
            role="tablist"
            aria-label="Featured slides"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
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
                    setSlideAnim(idx >= safeIdx ? "next" : "prev");
                    setAnimNonce((n) => n + 1);
                    setActiveIndex(idx);
                  }}
                  className="flex h-5 items-center justify-center cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-150 ${
                      isCurrent ? "w-6 bg-[#366BFF]" : "w-1.5 bg-white/30"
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
