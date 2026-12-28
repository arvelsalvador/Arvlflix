"use client";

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
  active: boolean;
  onSelect: () => void;
}

interface EpisodeSeasonSelectorProps {
  seasons: SeasonTabItem[];
  episodes: EpisodeCardItem[];
  seasonAriaLabel?: string;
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
      className="mt-6 rounded-[var(--arvl-radius-lg)] bg-[#0B1228]/90 border-[1.7px] border-[var(--arvl-outline-color)] p-4 sm:p-5 shadow-[0_18px_50px_rgba(0,0,0,0.4)]"
    >
      {/* Header: Episodes title + Season filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4">
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white shrink-0">
          Episodes
        </h2>

        {seasons.length > 0 && (
          <div
            role="tablist"
            aria-label={seasonAriaLabel}
            className="no-scrollbar inline-flex items-center gap-1 overflow-x-auto max-w-full rounded-[var(--arvl-radius-sm)] bg-[#070D1F]/90 border-[1.7px] border-[var(--arvl-outline-color)] p-1"
          >
            {seasons.map((season) => (
              <button
                key={season.key}
                type="button"
                role="tab"
                aria-selected={season.active}
                title={season.title}
                onClick={season.onSelect}
                className={`shrink-0 px-3.5 sm:px-4 py-1.5 rounded-[var(--arvl-radius-xs)] text-xs sm:text-sm transition cursor-pointer whitespace-nowrap ${
                  season.active
                    ? "bg-[#3568FF] text-white font-semibold shadow-[0_4px_16px_rgba(53,104,255,0.45)]"
                    : "text-slate-300/85 hover:text-white hover:bg-white/[0.06] font-medium"
                }`}
              >
                {season.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Compact 3-Column Episode Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
        {episodes.map((ep) => (
          <button
            key={ep.key}
            type="button"
            onClick={ep.onSelect}
            aria-pressed={ep.active}
            className={`group rounded-[var(--arvl-radius-xs)] border-[1.7px] p-2.5 flex items-center gap-3 text-left transition-all duration-200 focus:outline-none cursor-pointer ${
              ep.active
                ? "border-[#3568FF] bg-[#3568FF]/15 shadow-[0_6px_18px_rgba(53,104,255,0.22)]"
                : "border-[var(--arvl-outline-color)] bg-[#0C142E]/90 hover:border-[#4778FF]/80 hover:bg-[#111D42]"
            }`}
          >
            {/* Left Number Square Badge */}
            <span
              className={`shrink-0 h-9 w-9 rounded-[var(--arvl-radius-xs)] border flex items-center justify-center text-sm font-extrabold tabular-nums transition-colors ${
                ep.active
                  ? "bg-[#3568FF] border-transparent text-white shadow-[0_4px_12px_rgba(53,104,255,0.45)]"
                  : "bg-[#162452]/90 border-[#2C4285]/80 text-[#9AB8FF] group-hover:bg-[#3568FF] group-hover:border-transparent group-hover:text-white"
              }`}
            >
              {ep.number}
            </span>

            {/* Episode Title & Metadata */}
            <div className="min-w-0 flex-1">
              <p
                className={`text-xs sm:text-[13px] font-bold leading-snug transition-colors truncate ${
                  ep.active
                    ? "text-white"
                    : "text-white group-hover:text-[#B8CEFF]"
                }`}
              >
                {ep.title}
              </p>
              {(ep.subtitle || ep.meta) && (
                <p className="mt-0.5 text-[11px] leading-tight text-slate-400 flex items-center gap-2 truncate">
                  {ep.subtitle && <span>{ep.subtitle}</span>}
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
