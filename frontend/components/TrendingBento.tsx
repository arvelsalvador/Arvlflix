"use client";

import { memo, useRef, useState } from "react";
import type { Movie } from "@/types/movie";
import { formatRuntime, pickBestTorrent } from "@/lib/torrent";
import { resolveMovieResolutionSources } from "@/lib/mediaQuality";
import RatingBadge from "@/components/RatingBadge";
import ResolutionBadge from "@/components/ResolutionBadge";
import PosterImage from "@/components/PosterImage";

const YTS_BLURRED_BG_RE = /yts\.[a-z]+\/.*background\.jpg/i;
const IMDB_ID_RE = /^tt\d+$/i;

function getBackdropSources(movie: Movie): { primary: string; fallback: string } {
  const fallback = movie.large_cover_image || movie.medium_cover_image || "";
  const rawBg = movie.background_image_original || movie.background_image || "";
  if (rawBg && !YTS_BLURRED_BG_RE.test(rawBg)) {
    return { primary: rawBg, fallback };
  }
  const imdb = movie.imdb_code?.trim();
  if (imdb && IMDB_ID_RE.test(imdb)) {
    return {
      primary: `https://images.metahub.space/background/large/${imdb}/img`,
      fallback,
    };
  }
  return { primary: fallback, fallback: "" };
}

interface TrendingBentoProps {
  movies: Movie[];
  loading: boolean;
  playingMovieId: number | null;
  streamLoading: boolean;
  isInMyList: (movieId: number) => boolean;
  onPlay: (movie: Movie) => void;
  onToggleMyList: (movie: Movie) => void;
}

function TrendingBento({
  movies,
  loading,
  playingMovieId,
  streamLoading,
  isInMyList,
  onPlay,
  onToggleMyList,
}: TrendingBentoProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number; locked: "x" | "y" | null } | null>(null);
  const suppressClickRef = useRef(false);

  if (loading) {
    return (
      <section className="w-full max-w-[1540px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-8 sm:pb-10">
        <h2 className="mb-3.5 sm:mb-5 font-[family-name:var(--font-poppins)] text-[22px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
          Trending this week
        </h2>
        <div className="relative min-h-[240px] sm:min-h-[380px] lg:min-h-[430px] rounded-[var(--arvl-radius-lg)] overflow-hidden arvl-shimmer">
            <div className="absolute inset-x-4 sm:inset-x-5 bottom-4 sm:bottom-5 space-y-2">
              <div className="h-6 sm:h-7 w-2/3 rounded bg-white/[0.12]" />
              <div className="h-3.5 sm:h-4 w-1/3 rounded bg-white/[0.08]" />
            </div>
        </div>
      </section>
    );
  }

  if (movies.length === 0) return null;

  const featuredSlides = movies.slice(0, 5);
  const slideCount = featuredSlides.length;
  const safeActiveSlide = Math.min(activeSlide, Math.max(0, slideCount - 1));
  const featured = featuredSlides[safeActiveSlide] ?? movies[0];
  const supporting =
    movies.length >= 6
      ? movies.filter((_, index) => index !== safeActiveSlide).slice(0, 5)
      : movies.slice(0, 5);
  const featuredCanPlay = Boolean(
    featured.imdb_code || pickBestTorrent(featured.torrents)
  );
  const canGoPrev = safeActiveSlide > 0;
  const canGoNext = safeActiveSlide < slideCount - 1;

  const goToPrevSlide = () => {
    setActiveSlide((prev) => Math.max(0, prev - 1));
  };
  const goToNextSlide = () => {
    setActiveSlide((prev) => Math.min(slideCount - 1, prev + 1));
  };

  const handleSwipeStart = (clientX: number, clientY: number) => {
    if (slideCount <= 1) return;
    swipeStartRef.current = { x: clientX, y: clientY, locked: null };
    suppressClickRef.current = false;
    setDragOffsetPx(0);
  };

  const handleSwipeMove = (clientX: number, clientY: number) => {
    const start = swipeStartRef.current;
    if (!start) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }

    if (start.locked !== "x") return;

    setIsDragging(true);
    suppressClickRef.current = true;

    // Add gentle edge resistance on first/last slide
    const atEdge = (safeActiveSlide === 0 && dx > 0) || (safeActiveSlide === slideCount - 1 && dx < 0);
    setDragOffsetPx(atEdge ? dx * 0.28 : dx);
  };

  const handleSwipeEnd = () => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;

    const threshold = 45;
    if (start.locked === "x") {
      if (dragOffsetPx <= -threshold && canGoNext) {
        goToNextSlide();
      } else if (dragOffsetPx >= threshold && canGoPrev) {
        goToPrevSlide();
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }

    setIsDragging(false);
    setDragOffsetPx(0);
  };

  return (
    <section className="tv-content-section w-full max-w-[1540px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-8 sm:pb-14">
      <div className="flex items-end justify-between gap-4 mb-3.5 sm:mb-5">
        <div>
          <h2 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
            Trending this week
          </h2>
          <p className="mt-1.5 sm:mt-2 text-xs text-slate-400 sm:text-sm">
            Spotlight picks gaining momentum across ArvlFlix.
          </p>
        </div>
      </div>

      <div className="space-y-5 sm:space-y-7">
        <article
          onClick={() => {
            if (suppressClickRef.current) return;
            if (featuredCanPlay && !streamLoading) onPlay(featured);
          }}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            if (touch) handleSwipeStart(touch.clientX, touch.clientY);
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (touch) handleSwipeMove(touch.clientX, touch.clientY);
          }}
          onTouchEnd={handleSwipeEnd}
          onTouchCancel={handleSwipeEnd}
          onPointerDown={(e) => {
            if (e.pointerType === "touch" || e.button !== 0) return;
            handleSwipeStart(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "touch") return;
            handleSwipeMove(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (e.pointerType === "touch") return;
            handleSwipeEnd();
          }}
          onPointerCancel={(e) => {
            if (e.pointerType === "touch") return;
            handleSwipeEnd();
          }}
          className="tv-trending-feature arvl-poster-hover relative min-h-[240px] sm:min-h-[330px] lg:min-h-[360px] rounded-[var(--arvl-radius-lg)] overflow-hidden bg-[#0B0F1E] group cursor-pointer select-none touch-pan-y shadow-[0_18px_50px_rgba(0,0,0,0.5)]"
        >
          {/* Smooth horizontal scrolling track */}
          <div
            className={`flex h-full w-full will-change-transform ${
              isDragging
                ? "transition-none"
                : "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            }`}
            style={{
              transform: `translate3d(calc(-${safeActiveSlide * 100}% + ${dragOffsetPx}px), 0, 0)`,
            }}
          >
            {featuredSlides.map((slideMovie, index) => {
              const slideCanPlay = Boolean(
                slideMovie.imdb_code || pickBestTorrent(slideMovie.torrents)
              );
              const slideRuntime = formatRuntime(slideMovie.runtime);
              const slideMeta = [
                slideMovie.genres?.[0] || "Featured",
                slideMovie.year,
                slideRuntime,
              ]
                .filter(Boolean)
                .join(" · ");
              const slideSaved = isInMyList(slideMovie.id);
              const slideLoading = streamLoading && playingMovieId === slideMovie.id;
              const isActive = index === safeActiveSlide;

              return (
                <div
                  key={slideMovie.id}
                  aria-hidden={!isActive}
                  className="relative min-h-[240px] sm:min-h-[330px] lg:min-h-[360px] w-full shrink-0 overflow-hidden"
                >
                  {/* Wide cinematic backdrop */}
                  <div className="absolute inset-0">
                    {(() => {
                      const bg = getBackdropSources(slideMovie);
                      return (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={bg.primary}
                          alt={slideMovie.title_english}
                          onError={(e) => {
                            if (bg.fallback && e.currentTarget.src !== bg.fallback) {
                              e.currentTarget.src = bg.fallback;
                            }
                          }}
                          className="absolute inset-0 h-full w-full object-cover object-[center_35%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                        />
                      );
                    })()}
                  </div>

                  <span
                    aria-hidden="true"
                    className={`arvl-play-disc pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out ${
                      slideLoading
                        ? "scale-100 opacity-100"
                        : "scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100"
                    }`}
                  >
                    {slideLoading ? (
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <svg className="h-12 w-12 fill-current" viewBox="0 0 24 24">
                        <path d="M6 3.6c0-.78.86-1.26 1.53-.86l14.08 8.4a1 1 0 0 1 0 1.72l-14.08 8.4A1 1 0 0 1 6 20.4V3.6z" />
                      </svg>
                    )}
                  </span>

                  {/* Blue tinted scrims keep the copy clear over changing artwork. */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#050b1f]/90 via-[#050b1f]/40 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050b1f]/70 via-transparent to-[#050b1f]/15" />

                  {/* Bottom info + Play CTA */}
                  <div className="absolute inset-x-0 bottom-0 z-10 px-4 pt-4 pb-10 sm:px-7 sm:pt-7 sm:pb-10 lg:px-10 lg:pt-10 lg:pb-14 flex items-end justify-between gap-4">
                    <div className="min-w-0 max-w-2xl">
                      <p className="mb-1 sm:mb-2 text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] sm:tracking-[0.22em] text-blue-200">
                        Featured film
                      </p>
                      <h3 className="text-xl sm:text-3xl lg:text-[40px] font-extrabold leading-[1.1] tracking-tight text-white drop-shadow line-clamp-2">
                        {slideMovie.title_english}
                      </h3>
                      {slideMovie.summary && (
                        <p className="mt-3 hidden max-w-xl line-clamp-2 text-sm leading-relaxed text-slate-100/85 sm:block">
                          {slideMovie.summary}
                        </p>
                      )}
                      <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-2 sm:gap-2.5 text-[11px] sm:text-sm text-slate-200/90 font-medium">
                        {(() => {
                          const slideSources = resolveMovieResolutionSources(slideMovie);
                          return (
                            <ResolutionBadge
                              torrentQuality={slideSources.torrent}
                              embeddedQuality={slideSources.embedded}
                              size="sm"
                            />
                          );
                        })()}
                        <span>{slideMeta}</span>
                        {slideMovie.rating > 0 && (
                          <RatingBadge rating={slideMovie.rating} size="sm" />
                        )}
                      </div>
                      <div className="mt-3.5 sm:mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
                        {slideCanPlay && (
                          <button
                            type="button"
                            tabIndex={isActive ? 0 : -1}
                            disabled={streamLoading}
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlay(slideMovie);
                            }}
                            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-white px-4 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#07122d] shadow-lg shadow-black/25 transition hover:bg-blue-50 disabled:opacity-60"
                          >
                            {slideLoading ? (
                              <span className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin rounded-full border-2 border-[#173c91] border-t-transparent" />
                            ) : (
                              <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current" viewBox="0 0 24 24">
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            )}
                            <span>{slideLoading ? "Loading..." : "Play"}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          tabIndex={isActive ? 0 : -1}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleMyList(slideMovie);
                          }}
                          className={`inline-flex items-center gap-1.5 sm:gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] px-4 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-semibold text-white transition ${
                            slideSaved
                              ? "border-transparent bg-[#3568FF] hover:bg-[#4778FF]"
                              : "border-[var(--arvl-outline-color)] bg-[#0b1530]/85 hover:bg-[#172b55]/90"
                          }`}
                        >
                          <svg
                            className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                            viewBox="0 0 24 24"
                            fill={slideSaved ? "currentColor" : "none"}
                            stroke="currentColor"
                            strokeWidth="1.8"
                          >
                            <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                          </svg>
                          {slideSaved ? "In My List" : "My List"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Banner pagination selects which trending movie is featured. */}
          {slideCount > 1 && (
            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 sm:bottom-7" aria-label="Trending movie slides">
              {featuredSlides.map((movie, index) => (
                <button
                  key={movie.id}
                  type="button"
                  aria-label={`Show ${movie.title_english}`}
                  aria-current={safeActiveSlide === index ? "true" : undefined}
                  onClick={(event) => {
                    event.stopPropagation();
                    setActiveSlide(index);
                  }}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    safeActiveSlide === index
                      ? "w-5 bg-[#3568FF]"
                      : "w-2 bg-white/45 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>
          )}

          {/* Featured banner prev/next controls */}
          {movies.length > 1 && (
            <div className="absolute right-3 top-3 z-30 hidden items-center gap-2 sm:flex sm:right-5 sm:top-5 lg:right-7 lg:top-6">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  goToPrevSlide();
                }}
                disabled={!canGoPrev}
                aria-label="Previous featured film"
                className="flex h-10 w-10 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0a1024]/75 text-white/90 transition-all duration-200 hover:border-transparent hover:bg-[#3568FF] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg
                  className="h-[18px] w-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  goToNextSlide();
                }}
                disabled={!canGoNext}
                aria-label="Next featured film"
                className="flex h-10 w-10 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] text-white transition-all duration-200 hover:bg-[#4778FF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg
                  className="h-[18px] w-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>
          )}
        </article>

        <div>
          <div className="relative z-20 mb-3 sm:mb-4 flex items-center justify-between gap-4">
            <h3 className="font-[family-name:var(--font-poppins)] text-base font-bold leading-none tracking-[-0.03em] text-white sm:text-[22px]">
              Trending picks
            </h3>
            <span className="text-[11px] sm:text-xs text-slate-400">Trending picks</span>
          </div>
          {/* Horizontal movie cards (5-up grid on desktop, scrollable on smaller screens) */}
          <div className="-mx-3.5 sm:-mx-5 sm:-mt-12 sm:-mb-7 lg:mx-0 lg:mt-0 lg:mb-0">
            <div className="no-scrollbar flex snap-x snap-mandatory gap-3 sm:gap-3.5 overflow-x-auto px-3.5 py-2 sm:px-5 sm:pt-16 sm:pb-10 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:p-0">
              {supporting.slice(0, 5).map((movie) => {
                const canPlay = Boolean(
                  movie.imdb_code || pickBestTorrent(movie.torrents)
                );
                const saved = isInMyList(movie.id);
                const isLoadingThis = streamLoading && playingMovieId === movie.id;

                return (
                  <article
                    key={movie.id}
                    onClick={() => canPlay && !streamLoading && onPlay(movie)}
                    className="tv-trending-card arvl-poster-hover relative shrink-0 snap-start w-[196px] sm:w-[280px] lg:w-auto h-[122px] sm:h-[176px] rounded-[var(--arvl-radius-md)] overflow-hidden bg-[#0B0F1E] group cursor-pointer shadow-[0_14px_35px_rgba(0,0,0,0.45)]"
                  >
                {/* Sharp movie poster artwork */}
                {(() => {
                  const bg = getBackdropSources(movie);
                  return (
                    <PosterImage
                      src={bg.primary}
                      fallbackSrc={bg.fallback}
                      alt={movie.title_english}
                      className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
                    />
                  );
                })()}

                {/* Subtle specular sheen sweep on hover */}

                {/* Neutral dark bottom scrim for text readability */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#050814] via-[#050814]/45 to-transparent" />

                {/* Top-right controls */}
                <div className="relative z-10 flex items-center justify-between p-3.5">
                  {movie.rating > 0 ? (
                    <RatingBadge rating={movie.rating} />
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMyList(movie);
                    }}
                    aria-label={
                      saved ? "Remove from My List" : "Add to My List"
                    }
                    className={`h-8 w-8 rounded-[var(--arvl-radius-sm)] border-[1.7px] flex items-center justify-center transition-all duration-200 cursor-pointer ${
                      saved
                        ? "bg-[#3568FF] border-transparent text-white"
                        : "bg-black/50 border-[var(--arvl-outline-color)] text-white/85 hover:bg-black/75 hover:text-white"
                    }`}
                  >
                    {saved ? (
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-4-7 4V4z" />
                      </svg>
                    ) : (
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                    )}
                  </button>
                </div>

                {/* Bottom title + resolution + year */}
                <div className="absolute inset-x-0 bottom-0 z-10 p-3.5 flex items-end justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm sm:text-[15px] font-bold text-white leading-snug line-clamp-1 drop-shadow">
                      {movie.title_english}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5">
                      {(() => {
                        const cardSources = resolveMovieResolutionSources(movie);
                        return (
                          <ResolutionBadge
                            torrentQuality={cardSources.torrent}
                            embeddedQuality={cardSources.embedded}
                            size="xs"
                          />
                        );
                      })()}
                      {movie.year > 0 && (
                        <span className="shrink-0 text-[11px] font-medium text-slate-300 tabular-nums">
                          {movie.year}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Centered hover play button */}
                {canPlay && (
                  <button
                    type="button"
                    aria-label={`Play ${movie.title_english}`}
                    disabled={streamLoading}
                    onClick={(event) => {
                      event.stopPropagation();
                      onPlay(movie);
                    }}
                    className="arvl-play-disc absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 scale-90 opacity-0 transition-all duration-300 group-hover:scale-100 group-hover:opacity-100 focus-visible:scale-100 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed"
                  >
                    {isLoadingThis ? (
                      <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    ) : (
                      <svg className="h-10 w-10 fill-current" viewBox="0 0 24 24">
                        <path d="M6 3.6c0-.78.86-1.26 1.53-.86l14.08 8.4a1 1 0 0 1 0 1.72l-14.08 8.4A1 1 0 0 1 6 20.4V3.6z" />
                      </svg>
                    )}
                  </button>
                )}
              </article>
            );
          })}
        </div>
        </div>
        </div>
      </div>
    </section>
  );
}

export default memo(TrendingBento);
