"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const EPISODE_CHUNK_SIZE = 25;
const EPISODE_CHUNK_THRESHOLD = 30;

export interface MobileSeasonOption {
  key: string | number;
  label: string;
  subtitle?: string;
  active: boolean;
  onSelect: () => void;
}

export interface MobileEpisodeItem {
  key: string | number;
  number: number;
  title: string;
  subtitle?: string;
  meta?: string;
  duration?: string;
  badge?: string;
  image?: string;
  fallbackImage?: string;
  active: boolean;
  onSelect: () => void;
}

interface MobileEpisodeSelectorProps {
  heading: string;
  seasons: MobileSeasonOption[];
  episodes: MobileEpisodeItem[];
  seasonAriaLabel?: string;
}

function MobileEpisodeThumbnail({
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
    <div className="relative shrink-0 w-[112px] aspect-video rounded-[10px] overflow-hidden bg-[#090F22]">
      {activeSrc ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={activeSrc}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={handleError}
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-full w-full bg-gradient-to-br from-[#16244D] to-[#090F22]"
        />
      )}

      {/* Subtle scrim for badge & play icon legibility */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${active ? "bg-black/30" : "bg-black/20"}`}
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

      {/* Center play disc on active episode */}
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

function MobileSeasonDropdown({
  seasons,
  ariaLabel,
}: {
  seasons: MobileSeasonOption[];
  ariaLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const activeIndex = Math.max(
    0,
    seasons.findIndex((s) => s.active)
  );
  const activeSeason = seasons[activeIndex];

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
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[44px] flex items-center justify-between gap-2.5 rounded-[var(--apk-radius-sm)] bg-[#070D1F] active:bg-[#0D1633] border-[1.7px] border-[var(--apk-outline-neutral)] px-3.5 py-2 text-left transition-colors cursor-pointer"
      >
        <div className="min-w-0 flex items-center gap-2">
          <span className="text-[13px] font-bold text-white shrink-0">
            {activeSeason.label}
          </span>
          {activeSeason.subtitle &&
            activeSeason.subtitle !== activeSeason.label && (
              <span className="truncate text-[11.5px] font-medium text-[#8E9FC9]">
                {activeSeason.subtitle}
              </span>
            )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-semibold text-[#8E9FC9] tabular-nums">
            {activeIndex + 1}/{seasons.length}
          </span>
          <svg
            className={`h-4 w-4 text-slate-400 transition-transform duration-150 ${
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
        </div>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute inset-x-0 z-30 mt-1.5 max-h-60 overflow-y-auto overscroll-contain rounded-[var(--apk-radius-sm)] bg-[#0B1226] border-[1.7px] border-[var(--apk-outline-neutral)] p-1"
        >
          {seasons.map((season) => (
            <button
              key={season.key}
              type="button"
              role="option"
              aria-selected={season.active}
              onClick={() => {
                season.onSelect();
                setOpen(false);
              }}
              className={`w-full min-h-[42px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-[var(--apk-radius-xs)] text-left transition-colors cursor-pointer ${
                season.active
                  ? "bg-[#3568FF] text-white font-semibold"
                  : "text-slate-300 active:bg-white/[0.08] font-medium"
              }`}
            >
              <div className="min-w-0 flex-1">
                <span className="block text-[13px] leading-tight truncate">
                  {season.label}
                </span>
                {season.subtitle && season.subtitle !== season.label && (
                  <span
                    className={`mt-0.5 block text-[11px] leading-tight truncate ${
                      season.active ? "text-white/80" : "text-[#8E9FC9]"
                    }`}
                  >
                    {season.subtitle}
                  </span>
                )}
              </div>

              {season.active && (
                <svg
                  className="h-4 w-4 shrink-0"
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
  );
}

export default function MobileEpisodeSelector({
  heading,
  seasons,
  episodes,
  seasonAriaLabel = "Select season",
}: MobileEpisodeSelectorProps) {
  const activeEpisodeIndex = useMemo(
    () => Math.max(0, episodes.findIndex((ep) => ep.active)),
    [episodes]
  );
  const defaultChunk = Math.floor(activeEpisodeIndex / EPISODE_CHUNK_SIZE);
  const seasonSignature = `${seasons.find((s) => s.active)?.key ?? "none"}:${episodes.length}`;

  const [chunkSelection, setChunkSelection] = useState<{
    signature: string;
    index: number;
  }>({ signature: seasonSignature, index: defaultChunk });

  const useChunks = episodes.length > EPISODE_CHUNK_THRESHOLD;
  const totalChunks = useChunks
    ? Math.ceil(episodes.length / EPISODE_CHUNK_SIZE)
    : 1;

  const activeChunk =
    chunkSelection.signature === seasonSignature
      ? Math.min(chunkSelection.index, totalChunks - 1)
      : defaultChunk;

  const visibleEpisodes = useMemo(() => {
    if (!useChunks) return episodes;
    const start = activeChunk * EPISODE_CHUNK_SIZE;
    return episodes.slice(start, start + EPISODE_CHUNK_SIZE);
  }, [activeChunk, episodes, useChunks]);

  if (episodes.length === 0 && seasons.length === 0) return null;

  return (
    <section
      aria-label="Episodes and seasons"
      className="apk-card rounded-[var(--apk-radius-lg)] p-3.5 space-y-3"
    >
      {/* Header Row: Title + Episode Count + Season Count */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-[family-name:var(--font-poppins)] text-[16px] font-extrabold tracking-tight text-white shrink-0">
            {heading}
          </h2>
          {episodes.length > 0 && (
            <span className="inline-flex items-center rounded-[var(--apk-radius-sm)] border border-white/10 bg-[#141D36] px-2.5 py-1 text-[11px] font-semibold text-[#9EB0DC] shrink-0 tabular-nums whitespace-nowrap">
              {episodes.length}{" "}
              {episodes.length === 1 ? "Episode" : "Episodes"}
            </span>
          )}
        </div>

        {seasons.length > 0 && (
          <span className="inline-flex items-center rounded-[var(--apk-radius-sm)] border border-white/10 bg-[#141D36] px-2.5 py-1 text-[11px] font-semibold text-[#9EB0DC] shrink-0 tabular-nums whitespace-nowrap">
            {seasons.length} {seasons.length === 1 ? "Season" : "Seasons"}
          </span>
        )}
      </div>

      {/* Full-width Mobile Season Dropdown */}
      {seasons.length > 0 && (
        <MobileSeasonDropdown seasons={seasons} ariaLabel={seasonAriaLabel} />
      )}

      {/* Episode Range Pills (only for long catalogs > 30 episodes) */}
      {useChunks && (
        <div
          role="tablist"
          aria-label="Episode ranges"
          className="apk-no-scrollbar -mx-3.5 flex items-center gap-1.5 overflow-x-auto px-3.5"
        >
          {Array.from({ length: totalChunks }, (_, idx) => {
            const startEp = episodes[idx * EPISODE_CHUNK_SIZE]?.number;
            const endEp =
              episodes[
                Math.min((idx + 1) * EPISODE_CHUNK_SIZE - 1, episodes.length - 1)
              ]?.number;
            const selected = idx === activeChunk;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() =>
                  setChunkSelection({ signature: seasonSignature, index: idx })
                }
                className={`min-h-[34px] shrink-0 rounded-[var(--apk-radius-xs)] border-[1.5px] px-3 text-[11.5px] font-bold tabular-nums transition-colors cursor-pointer ${
                  selected
                    ? "border-transparent bg-[#3568FF] text-white"
                    : "border-[#1E2A4A] bg-[#0B1226] text-[#9EB0DC] active:bg-[#141F3D]"
                }`}
              >
                {startEp}–{endEp}
              </button>
            );
          })}
        </div>
      )}

      {/* Mobile Episode Cards List */}
      <div className="flex flex-col gap-2 max-h-[440px] overflow-y-auto overscroll-contain pr-0.5">
        {visibleEpisodes.map((ep) => (
          <button
            key={ep.key}
            type="button"
            onClick={ep.onSelect}
            aria-pressed={ep.active}
            className={`w-full min-h-[76px] flex items-center gap-3 rounded-[14px] border-[1.5px] p-2 text-left transition-colors active:scale-[0.99] focus:outline-none cursor-pointer ${
              ep.active
                ? "border-[#3B7BFF] bg-[#142244]"
                : "border-[#1E2A4A] bg-[#0F172E] active:bg-[#162348]"
            }`}
          >
            <MobileEpisodeThumbnail
              image={ep.image}
              fallbackImage={ep.fallbackImage}
              number={ep.number}
              duration={ep.duration}
              active={ep.active}
            />

            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#608CF0] truncate">
                  EPISODE {ep.number}
                </span>

                {ep.active ? (
                  <span className="shrink-0 rounded-full bg-[#3568FF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white leading-none">
                    NOW PLAYING
                  </span>
                ) : ep.badge ? (
                  <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300 leading-none">
                    {ep.badge}
                  </span>
                ) : null}
              </div>

              <p className="mt-0.5 text-[13.5px] font-bold leading-snug text-white truncate">
                {ep.title}
              </p>

              {(ep.subtitle || ep.meta) && (
                <p className="mt-0.5 text-[11px] leading-tight text-[#8E9FC9] flex items-center gap-2 truncate">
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
