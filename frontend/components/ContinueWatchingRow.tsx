"use client";

import { memo } from "react";
import { useRouter } from "next/navigation";
import type { ContinueWatchingItem } from "@/lib/continueWatching";
import { parseResolutionTier } from "@/lib/mediaQuality";
import RatingBadge from "@/components/RatingBadge";
import ResolutionBadge from "@/components/ResolutionBadge";

interface ContinueWatchingRowProps {
  items: ContinueWatchingItem[];
  onRemove: (key: string) => void;
}

function formatTimeLeft(currentTime: number, duration: number): string | null {
  if (!duration || duration <= 0) return null;
  const remainingSec = Math.max(0, Math.round(duration - currentTime));
  const mins = Math.ceil(remainingSec / 60);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m left` : `${hrs}h left`;
  }
  return `${Math.max(1, mins)}m left`;
}

function ContinueWatchingRow({
  items,
  onRemove,
}: ContinueWatchingRowProps) {
  const router = useRouter();

  if (items.length === 0) return null;

  return (
    <section className="tv-content-section w-full max-w-[1540px] mx-auto px-3.5 sm:px-8 lg:px-14 xl:px-20 pt-2 pb-8 sm:pb-14">
      <div className="flex items-end justify-between gap-4 mb-3.5 sm:mb-5">
        <div>
          <h2 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[38px]">
            Continue Watching
          </h2>
          <p className="mt-1.5 sm:mt-2 text-xs text-slate-400 sm:text-sm">
            Pick up right where you left off.
          </p>
        </div>
      </div>

      <div className="tv-scroll-row flex items-stretch gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory pt-1.5 pb-3 sm:pt-2 sm:pb-4 scroll-smooth no-scrollbar">
        {items.map((item) => {
          const thumb = item.backdrop || item.poster;
          const timeLeft = formatTimeLeft(item.currentTime, item.duration);
          const progress = Math.min(100, Math.max(4, item.progress));

          return (
            <div
              key={item.key}
              onClick={() => router.push(item.href)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(item.href);
                }
              }}
              className="tv-continue-card group relative shrink-0 snap-start w-[205px] sm:w-[296px] h-[122px] sm:h-[168px] rounded-[var(--arvl-radius-md)] overflow-hidden bg-[#101424] will-change-transform shadow-[0_14px_34px_rgba(0,0,0,0.5)] hover:shadow-[0_24px_48px_rgba(0,0,0,0.8)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:scale-[1.02] cursor-pointer"
            >
              {thumb && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={thumb}
                  alt={item.title}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
                />
              )}

              {/* Subtle specular sheen sweep on hover */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover:translate-x-full"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-[#060914]/95 via-[#070B19]/55 to-black/25" />

              {/* Top row: Rating badge + Remove button */}
              <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between">
                <RatingBadge rating={item.rating} size="sm" />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(item.key);
                  }}
                  aria-label={`Remove ${item.title} from Continue Watching`}
                  title="Remove from Continue Watching"
                  className="h-6 w-6 rounded-[var(--arvl-radius-xs)] bg-black/55 backdrop-blur-md border-[1.7px] border-[var(--arvl-outline-color)] text-slate-200 hover:bg-black/85 hover:text-white flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition cursor-pointer"
                >
                  <svg
                    className="h-3 w-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Bottom info + Resume play button */}
              <div className="absolute inset-x-0 bottom-2 z-10 px-3.5 pb-2 flex items-end justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-white leading-snug line-clamp-1 drop-shadow">
                    {item.title}
                  </h3>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-200 min-w-0">
                    <ResolutionBadge quality={parseResolutionTier(item.quality) ?? "4K"} size="xs" />
                    {item.year && item.year > 0 ? (
                      <span className="shrink-0 tabular-nums text-slate-300">{item.year}</span>
                    ) : null}
                    <span className="truncate">
                      {item.year && item.year > 0 ? "· " : ""}
                      {item.subtitle || item.genre || (item.kind === "series" ? "Series" : "Movie")}
                      {timeLeft ? ` · ${timeLeft}` : ` · ${item.progress}%`}
                    </span>
                  </div>
                </div>

                <span className="h-9 w-9 shrink-0 rounded-full bg-[#3568FF] group-hover:bg-[#4778FF] text-white flex items-center justify-center shadow-[0_0_20px_rgba(53,104,255,0.55)] transition">
                  <svg
                    className="h-3.5 w-3.5 fill-current ml-0.5"
                    viewBox="0 0 24 24"
                  >
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              </div>

              {/* Progress bar */}
              <div className="absolute inset-x-0 bottom-0 z-10 h-1.5 bg-white/15">
                <div
                  className="h-full bg-[#3568FF] shadow-[0_0_10px_rgba(53,104,255,0.8)] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default memo(ContinueWatchingRow);
