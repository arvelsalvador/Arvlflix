"use client";

import { useEffect, useRef, useState } from "react";

export interface SeasonTabItem {
  key: string | number;
  label: string;
  title?: string;
  active: boolean;
  onSelect: () => void;
}

export interface EpisodeCardItem {
  key: string | number;
  number: number;
  title: string;
  subtitle?: string;
  meta?: string;
  duration?: string;
  image?: string;
  fallbackImage?: string;
  active: boolean;
  onSelect: () => void;
}

interface EpisodeSeasonSelectorProps {
  seasons: SeasonTabItem[];
  episodes: EpisodeCardItem[];
  seasonAriaLabel?: string;
}

function EpisodeThumbnail({
  image,
  fallbackImage,
  number,
  duration,
  active,
}: {
  image?: string;
  fallbackImage?: string;
  number: number;
  duration?: string;
  active: boolean;
}) {
  const [failedPrimary, setFailedPrimary] = useState<string | null>(null);
  const [failedFallback, setFailedFallback] = useState<string | null>(null);

  const primary = image?.trim() || undefined;
  const fallback = fallbackImage?.trim() || undefined;

  let activeSrc: string | undefined;
  if (primary && failedPrimary !== primary) {
    activeSrc = primary;
  } else if (fallback && failedFallback !== fallback) {
    activeSrc = fallback;
  }

  const handleError = () => {
    if (activeSrc === primary && primary) {
      setFailedPrimary(primary);
    } else if (activeSrc === fallback && fallback) {
      setFailedFallback(fallback);
    }
  };

  const paddedNumber = String(number).padStart(2, "0");

  return (
    <div className="relative shrink-0 w-[104px] sm:w-[112px] aspect-video rounded-lg overflow-hidden bg-[#090F22]">
      {activeSrc ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={activeSrc}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={handleError}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-full w-full bg-gradient-to-br from-[#16244D] to-[#090F22]"
        />
      )}

      {/* Subtle scrim for badge & play button legibility */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 transition-colors ${
          active ? "bg-black/30" : "bg-black/20 group-hover:bg-black/15"
        }`}
      />

      {/* Top-left zero-padded episode number badge */}
      <span
        className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold leading-none tabular-nums ${
          active
            ? "bg-[#3568FF] text-white"
            : "bg-black/70 text-slate-200 border border-white/10"
        }`}
      >
        {paddedNumber}
      </span>

      {/* Center play icon on active episode */}
      {active && (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
        >
          <span className="h-7 w-7 rounded-full bg-[#3568FF] text-white flex items-center justify-center">
            <svg
              className="h-3.5 w-3.5 fill-current ml-0.5"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </span>
      )}

      {/* Bottom-right duration badge */}
      {duration && (
        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[5px] bg-black/75 text-[10px] font-semibold leading-none tabular-nums text-slate-200">
          {duration}
        </span>
      )}
    </div>
  );
}

function SeasonDropdown({
  seasons,
  ariaLabel,
}: {
  seasons: SeasonTabItem[];
  ariaLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const activeSeason = seasons.find((s) => s.active) ?? seasons[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (target && containerRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!activeSeason) return null;

  return (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex items-center rounded-[var(--arvl-radius-sm)] border border-white/10 bg-[#141D36] px-3 py-1 text-xs font-medium text-slate-400 shrink-0 tabular-nums whitespace-nowrap">
        {seasons.length} {seasons.length === 1 ? "Season" : "Seasons"}
      </span>

      <div ref={containerRef} className="relative inline-block">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel}
          title={activeSeason.title}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center justify-between gap-3 min-w-[148px] max-w-full rounded-[var(--arvl-radius-sm)] bg-[#070D1F] hover:bg-[#0D1633] border-[1.7px] border-[var(--arvl-outline-color)] hover:border-[#36508F] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
        >
          <span className="truncate">{activeSeason.label}</span>
          <svg
            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
              open ? "rotate-180 text-white" : ""
            }`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        {open && (
          <div
            role="listbox"
            aria-label={ariaLabel}
            className="absolute left-0 sm:left-auto sm:right-0 z-30 mt-1.5 min-w-[180px] max-w-[260px] max-h-64 overflow-y-auto rounded-[var(--arvl-radius-sm)] bg-[#0B1226] border-[1.7px] border-[var(--arvl-outline-color)] p-1"
          >
            {seasons.map((season) => (
              <button
                key={season.key}
                type="button"
                role="option"
                aria-selected={season.active}
                title={season.title}
                onClick={() => {
                  season.onSelect();
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--arvl-radius-xs)] text-xs sm:text-sm text-left transition-colors cursor-pointer ${
                  season.active
                    ? "bg-[#3568FF] text-white font-semibold"
                    : "text-slate-300 hover:text-white hover:bg-white/[0.06] font-medium"
                }`}
              >
                <span className="truncate">{season.label}</span>
                {season.active && (
                  <svg
                    className="h-3.5 w-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function EpisodeSeasonSelector({
  seasons,
  episodes,
  seasonAriaLabel = "Select season",
}: EpisodeSeasonSelectorProps) {
  if (episodes.length === 0 && seasons.length === 0) return null;

  return (
    <section
      aria-label="Episodes and seasons"
      className="mt-6 rounded-[var(--arvl-radius-lg)] bg-[#0B1226]/95 border-[1.7px] border-[var(--arvl-outline-color)] p-4 sm:p-5"
    >
      {/* Header: Episodes title + count pill + Season dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4">
        <div className="flex items-center gap-3 shrink-0">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white shrink-0">
            Episodes
          </h2>
          {episodes.length > 0 && (
            <span className="inline-flex items-center rounded-[var(--arvl-radius-sm)] border border-white/10 bg-[#141D36] px-3 py-1 text-xs font-medium text-slate-400 shrink-0 tabular-nums whitespace-nowrap">
              {episodes.length}{" "}
              {episodes.length === 1 ? "Episode" : "Episodes"}
            </span>
          )}
        </div>

        {seasons.length > 0 && (
          <SeasonDropdown seasons={seasons} ariaLabel={seasonAriaLabel} />
        )}
      </div>

      {/* Episode Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[480px] overflow-y-auto pr-1">
        {episodes.map((ep) => (
          <button
            key={ep.key}
            type="button"
            onClick={ep.onSelect}
            aria-pressed={ep.active}
            className={`group relative flex items-center gap-3 rounded-xl border-[1.5px] p-2 text-left transition-colors duration-150 focus:outline-none cursor-pointer ${
              ep.active
                ? "border-[#3B7BFF] bg-[#142244]"
                : "border-[#1E2A4A] bg-[#0F172E] hover:border-[#36508F] hover:bg-[#141F3D]"
            }`}
          >
            <EpisodeThumbnail
              image={ep.image}
              fallbackImage={ep.fallbackImage}
              number={ep.number}
              duration={ep.duration}
              active={ep.active}
            />

            {/* Episode Details */}
            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#608CF0] truncate">
                  EPISODE {ep.number}
                </span>
                {ep.active && (
                  <span className="shrink-0 rounded-full bg-[#3568FF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white leading-none">
                    NOW PLAYING
                  </span>
                )}
              </div>

              <p
                className={`mt-0.5 text-[13px] font-bold leading-snug truncate transition-colors ${
                  ep.active
                    ? "text-white"
                    : "text-white group-hover:text-[#C5D8FF]"
                }`}
              >
                {ep.title}
              </p>

              {(ep.subtitle || ep.meta) && (
                <p className="mt-0.5 text-[11px] leading-tight text-slate-400 flex items-center gap-2 truncate">
                  {ep.subtitle && (
                    <span className="shrink-0">{ep.subtitle}</span>
                  )}
                  {ep.meta && <span className="truncate">{ep.meta}</span>}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
