"use client";

import { useEffect, useState } from "react";
import WatchHelpButton, {
  HELP_LANG_CHANGE_EVENT,
  readStoredHelpLang,
  writeStoredHelpLang,
  type HelpLang,
} from "@/components/WatchHelpButton";

export interface ResolutionOption {
  id: string;
  quality: string;
  label: string;
  badge: string;
  badgeTone: "purple" | "blue" | "emerald" | "amber";
  description: string;
  internetHint: string;
  meta?: string;
}

export const EMBED_RESOLUTION_OPTIONS: ResolutionOption[] = [
  {
    id: "1080p",
    quality: "1080p",
    label: "1080p Full HD",
    badge: "More HD",
    badgeTone: "blue",
    description:
      "Sharper, more detailed HD picture — can buffer or lag when your internet is slow.",
    internetHint: "Fast internet",
  },
  {
    id: "720p",
    quality: "720p",
    label: "720p HD",
    badge: "Recommended",
    badgeTone: "emerald",
    description:
      "Balanced HD clarity with smoother playback and fewer pauses on average connections.",
    internetHint: "Most connections",
  },
  {
    id: "480p",
    quality: "480p",
    label: "480p SD",
    badge: "Fastest",
    badgeTone: "amber",
    description:
      "Lower sharpness, but loads quickest and avoids lag on slow internet.",
    internetHint: "Slow internet",
  },
  {
    id: "auto",
    quality: "auto",
    label: "Auto Quality",
    badge: "Adaptive",
    badgeTone: "purple",
    description:
      "Adjusts video quality automatically based on your connection speed.",
    internetHint: "Auto-adapts",
  },
];

type QualityBucket = "2160p" | "1080p" | "720p" | "480p" | "HD";

const TORRENT_BUCKET_ORDER: QualityBucket[] = [
  "2160p",
  "1080p",
  "720p",
  "480p",
  "HD",
];

function normalizeTorrentQuality(raw?: string): QualityBucket {
  const q = (raw || "").trim().toLowerCase();
  if (q === "2160p" || q === "4k") return "2160p";
  if (q === "1080p") return "1080p";
  if (q === "720p") return "720p";
  if (q === "480p") return "480p";
  return "HD";
}

const TORRENT_BUCKET_META: Record<
  QualityBucket,
  Omit<ResolutionOption, "id" | "quality" | "meta">
> = {
  "2160p": {
    label: "4K Ultra HD",
    badge: "Highest HD",
    badgeTone: "purple",
    description:
      "Crispest 4K detail and largest file size — may lag or buffer heavily if your internet is slow.",
    internetHint: "Very fast internet",
  },
  "1080p": {
    label: "1080p Full HD",
    badge: "More HD",
    badgeTone: "blue",
    description:
      "High-resolution HD picture — great quality, but can buffer or lag when your internet is slow.",
    internetHint: "Fast internet",
  },
  "720p": {
    label: "720p HD",
    badge: "Smooth HD",
    badgeTone: "emerald",
    description:
      "Clear HD quality with smaller file size — starts faster and stays smooth on most connections.",
    internetHint: "Recommended",
  },
  "480p": {
    label: "480p SD",
    badge: "Data Saver",
    badgeTone: "amber",
    description:
      "Lightest stream with lower sharpness — starts quickest and avoids lag on slow internet.",
    internetHint: "Slow internet",
  },
  HD: {
    label: "Standard HD",
    badge: "Standard",
    badgeTone: "blue",
    description:
      "Standard HD release — playback speed depends on file size and active seeders.",
    internetHint: "Varies by size",
  },
};

export function buildTorrentResolutionOptions<
  T extends { quality?: string; seeds?: number; hash?: string },
>(
  torrents: T[],
  getSizeLabel: (torrent: T) => string
): Array<{ option: ResolutionOption; torrent: T }> {
  if (!torrents?.length) return [];

  const bestByBucket = new Map<QualityBucket, T>();
  for (const t of torrents) {
    const bucket = normalizeTorrentQuality(t.quality);
    const existing = bestByBucket.get(bucket);
    // Input torrents are already ranked by streaming score (browser-safe audio/video + speed + seeds);
    // keep the highest-ranked entry per bucket unless replacing a very low-seed (<5) entry.
    if (
      !existing ||
      ((existing.seeds ?? 0) < 5 && (t.seeds ?? 0) > (existing.seeds ?? 0))
    ) {
      bestByBucket.set(bucket, t);
    }
  }

  const entries: Array<{ option: ResolutionOption; torrent: T }> = [];
  for (const bucket of TORRENT_BUCKET_ORDER) {
    const torrent = bestByBucket.get(bucket);
    if (!torrent) continue;
    const preset = TORRENT_BUCKET_META[bucket];
    const size = getSizeLabel(torrent);
    const seeds =
      typeof torrent.seeds === "number" ? `${torrent.seeds} seeds` : "";
    const meta = [size, seeds].filter(Boolean).join(" · ");

    entries.push({
      torrent,
      option: {
        id: bucket,
        quality: bucket,
        ...preset,
        meta: meta || undefined,
      },
    });
  }

  return entries;
}

const BADGE_CLASSES: Record<ResolutionOption["badgeTone"], string> = {
  purple: "bg-purple-500/20 border-purple-400/35 text-purple-200",
  blue: "bg-[#5B7CFF]/20 border-[#5B7CFF]/40 text-[#AFC2FF]",
  emerald: "bg-emerald-500/15 border-emerald-400/30 text-emerald-300",
  amber: "bg-amber-500/15 border-amber-400/30 text-amber-300",
};

const ICON_BOX_CLASSES: Record<ResolutionOption["badgeTone"], string> = {
  purple: "bg-purple-500/15 border-purple-400/25 text-purple-300",
  blue: "bg-[#5B7CFF]/15 border-[#5B7CFF]/25 text-[#8AA5FF]",
  emerald: "bg-emerald-500/15 border-emerald-400/25 text-emerald-400",
  amber: "bg-amber-500/15 border-amber-400/25 text-amber-300",
};

const HOVER_BORDER_CLASSES: Record<ResolutionOption["badgeTone"], string> = {
  purple: "hover:border-purple-400/55 focus-visible:ring-purple-400",
  blue: "hover:border-[#5B7CFF]/70 focus-visible:ring-[#5B7CFF]",
  emerald: "hover:border-emerald-400/60 focus-visible:ring-emerald-400",
  amber: "hover:border-amber-400/55 focus-visible:ring-amber-400",
};

function ResolutionIcon({ id }: { id: string }) {
  if (id === "2160p") {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 3h12l4 6-10 12L2 9z" />
        <path d="M11 3 8 9l4 12 4-12-3-6" />
        <path d="M2 9h20" />
      </svg>
    );
  }
  if (id === "720p") {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <path d="m9 11 3 3L22 4" />
      </svg>
    );
  }
  if (id === "480p") {
    return (
      <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
        <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
      </svg>
    );
  }
  if (id === "auto") {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="4" x2="20" y1="7" y2="7" />
        <line x1="4" x2="20" y1="17" y2="17" />
        <circle cx="9" cy="7" r="2.5" fill="currentColor" />
        <circle cx="15" cy="17" r="2.5" fill="currentColor" />
      </svg>
    );
  }
  // 1080p / HD monitor icon
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="14" x="2" y="3" rx="2" />
      <path d="M8 21h8" />
      <path d="M12 17v4" />
    </svg>
  );
}

function SpeedBars({ id, tone }: { id: string; tone: ResolutionOption["badgeTone"] }) {
  const activeCount =
    id === "2160p" || id === "1080p" || id === "auto"
      ? 3
      : id === "720p" || id === "HD"
        ? 2
        : 1;

  const activeColor =
    tone === "purple"
      ? "bg-purple-400"
      : tone === "blue"
        ? "bg-[#7492FF]"
        : tone === "emerald"
          ? "bg-emerald-400"
          : "bg-amber-400";

  return (
    <span
      aria-hidden="true"
      className="inline-flex items-end gap-[2.5px] h-3"
    >
      {[1, 2, 3].map((bar) => {
        const heightClass =
          bar === 1 ? "h-1.5" : bar === 2 ? "h-2.5" : "h-3";
        const isLit = bar <= activeCount;
        return (
          <span
            key={bar}
            className={`w-[3px] rounded-full ${heightClass} ${
              isLit ? activeColor : "bg-white/[0.15]"
            }`}
          />
        );
      })}
    </span>
  );
}

interface ResolutionPickerModalProps {
  open: boolean;
  mode: "torrent" | "embed";
  title: string;
  options: ResolutionOption[];
  onSelect: (option: ResolutionOption) => void;
  onBack: () => void;
  onClose: () => void;
}

const EMBED_TL_OVERRIDES: Record<
  string,
  { label?: string; badge: string; description: string; internetHint: string }
> = {
  "1080p": {
    badge: "Mas Malinaw",
    description:
      "Mas malinaw at detalyadong HD video — pwedeng mag-buffer o mag-lag kapag mabagal ang internet.",
    internetHint: "Mabilis na internet",
  },
  "720p": {
    badge: "Inirerekomenda",
    description:
      "Balanseng linaw ng HD na mas smooth mag-play at mas kaunti ang tigil sa karaniwang internet.",
    internetHint: "Karamihan ng koneksyon",
  },
  "480p": {
    badge: "Pinakamabilis",
    description:
      "Mas mababa ang linaw, pero pinakamabilis mag-load at iwas-lag sa mabagal na internet.",
    internetHint: "Mabagal na internet",
  },
  auto: {
    label: "Auto Quality",
    badge: "Kusang Nag-a-adjust",
    description:
      "Awtomatikong ina-adjust ang kalidad ng video batay sa bilis ng internet mo.",
    internetHint: "Kusang nag-a-adapt",
  },
};

const TORRENT_TL_OVERRIDES: Record<
  string,
  { label?: string; badge: string; description: string; internetHint: string }
> = {
  "2160p": {
    badge: "Pinakamalinaw",
    description:
      "Pinakamalinaw na 4K at pinakamalaking file — pwedeng mag-lag o mag-buffer nang matindi kung mabagal ang internet.",
    internetHint: "Napakabilis na internet",
  },
  "1080p": {
    badge: "Mas Malinaw",
    description:
      "Mataas na kalidad ng HD — napakalinaw, pero pwedeng mag-buffer o mag-lag kung mabagal ang internet.",
    internetHint: "Mabilis na internet",
  },
  "720p": {
    badge: "Smooth HD",
    description:
      "Malinaw na HD na mas maliit ang file — mas mabilis mag-start at smooth sa karamihan ng internet.",
    internetHint: "Inirerekomenda",
  },
  "480p": {
    badge: "Tipid sa Data",
    description:
      "Pinakamagaang stream na mas mababa ang linaw — pinakamabilis mag-start at iwas-lag sa mabagal na internet.",
    internetHint: "Mabagal na internet",
  },
  HD: {
    badge: "Standard",
    description:
      "Standard HD release — nakadepende ang bilis ng playback sa laki ng file at dami ng active seeders.",
    internetHint: "Depende sa laki",
  },
};

export default function ResolutionPickerModal({
  open,
  mode,
  title,
  options,
  onSelect,
  onBack,
  onClose,
}: ResolutionPickerModalProps) {
  const [lang, setLang] = useState<HelpLang>(() => readStoredHelpLang());

  useEffect(() => {
    const onLangChange = (e: Event) => {
      const next = (e as CustomEvent<HelpLang>).detail;
      if (next === "en" || next === "tl") {
        setLang(next);
      }
    };
    window.addEventListener(HELP_LANG_CHANGE_EVENT, onLangChange);
    return () =>
      window.removeEventListener(HELP_LANG_CHANGE_EVENT, onLangChange);
  }, []);

  const handleSelectLang = (next: HelpLang) => {
    setLang(next);
    writeStoredHelpLang(next);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Backspace") {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag !== "input" && tag !== "textarea") {
          e.preventDefault();
          onBack();
        }
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number.parseInt(e.key, 10) - 1;
        if (options[idx]) {
          e.preventDefault();
          onSelect(options[idx]);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, options, onSelect, onBack, onClose]);

  if (!open) return null;

  const isTl = lang === "tl";
  const tlOverrides = mode === "embed" ? EMBED_TL_OVERRIDES : TORRENT_TL_OVERRIDES;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-tv-focus-scope=""
      aria-labelledby="resolution-picker-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4 animate-[fadeIn_150ms_ease-out]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[620px] max-h-[88dvh] sm:max-h-[90vh] flex flex-col rounded-2xl bg-[#141926] border border-white/[0.08] shadow-[0_28px_90px_rgba(0,0,0,0.7)] p-4 sm:p-7 transition-all duration-200"
      >
        {/* Top Navigation Row: Back + Mode Pill + Language + Help + Close */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="group h-8 sm:h-9 pl-2 sm:pl-2.5 pr-3 sm:pr-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] hover:border-white/[0.18] text-slate-200 hover:text-white inline-flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B7CFF]"
            >
              <svg
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
              <span>{isTl ? "Bumalik" : "Back"}</span>
            </button>

            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
                mode === "torrent"
                  ? "bg-[#5B7CFF]/15 border-[#5B7CFF]/35 text-[#9AB5FF]"
                  : "bg-emerald-500/15 border-emerald-400/30 text-emerald-300"
              }`}
            >
              {mode === "torrent" ? "Torrent" : "Embed"}
            </span>

            <span className="hidden md:inline text-[11px] text-slate-500 font-medium">
              {isTl ? "Hakbang 2 ng 2" : "Step 2 of 2"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-lg border border-white/12 bg-white/[0.05] p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={() => handleSelectLang("en")}
                aria-pressed={lang === "en"}
                className={`cursor-pointer rounded-md px-2 py-1 transition ${
                  lang === "en"
                    ? "bg-[#4F8BFF] text-white shadow-[0_0_10px_rgba(79,139,255,0.4)]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleSelectLang("tl")}
                aria-pressed={lang === "tl"}
                className={`cursor-pointer rounded-md px-2 py-1 transition ${
                  lang === "tl"
                    ? "bg-[#4F8BFF] text-white shadow-[0_0_10px_rgba(79,139,255,0.4)]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Tagalog
              </button>
            </div>

            <WatchHelpButton
              variant={
                mode === "torrent" ? "resolution-torrent" : "resolution-embed"
              }
              className="rounded-lg border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-semibold"
            />

            <button
              type="button"
              onClick={onClose}
              aria-label={isTl ? "Isara" : "Close"}
              className="shrink-0 h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] hover:border-white/[0.18] text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Title & Subtitle */}
        <div className="mt-3 sm:mt-4">
          <h2
            id="resolution-picker-modal-title"
            className="text-lg sm:text-[22px] font-bold text-white tracking-tight"
          >
            {isTl ? "Pumili ng kalidad ng video" : "Choose your resolution"}
          </h2>
          <p className="mt-1 sm:mt-1.5 text-xs sm:text-[13px] leading-relaxed text-slate-400">
            {isTl ? (
              <>
                Pumili ng kalidad para sa{" "}
                <span className="text-white font-semibold">{title}</span> batay
                sa bilis ng internet mo.
              </>
            ) : (
              <>
                Pick a quality for{" "}
                <span className="text-white font-semibold">{title}</span> based
                on your internet speed.
              </>
            )}
          </p>
        </div>

        {/* Resolution Cards */}
        <div className="mt-3.5 sm:mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 overflow-y-auto pr-0.5">
          {options.map((opt, idx) => {
            const isRecommended = opt.id === "720p";
            const override = isTl ? tlOverrides[opt.id] : undefined;
            const displayLabel = override?.label ?? opt.label;
            const displayBadge = override?.badge ?? opt.badge;
            const displayDescription = override?.description ?? opt.description;
            const displayInternetHint =
              override?.internetHint ?? opt.internetHint;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt)}
                className={`group flex flex-col text-left rounded-xl sm:rounded-2xl p-3 sm:p-5 border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                  isRecommended
                    ? "bg-[#182235] hover:bg-[#1C283E] border-emerald-400/45 shadow-[0_0_24px_rgba(16,185,129,0.12)]"
                    : "bg-[#171C2B] hover:bg-[#1D2438] border-white/[0.08]"
                } ${HOVER_BORDER_CLASSES[opt.badgeTone]}`}
              >
                <div className="w-full flex items-start justify-between gap-2">
                  <span
                    className={`h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl border flex items-center justify-center ${ICON_BOX_CLASSES[opt.badgeTone]}`}
                  >
                    <ResolutionIcon id={opt.id} />
                  </span>
                  <span
                    className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full border text-[10px] sm:text-[11px] font-semibold ${BADGE_CLASSES[opt.badgeTone]}`}
                  >
                    {displayBadge}
                  </span>
                </div>

                <div className="mt-2.5 sm:mt-3.5 text-sm sm:text-base font-bold text-white">
                  {displayLabel}
                </div>
                <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs leading-relaxed text-slate-400 group-hover:text-slate-300">
                  {displayDescription}
                </p>

                <div className="mt-auto pt-3 sm:pt-4 w-full flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-200">
                      <SpeedBars id={opt.id} tone={opt.badgeTone} />
                      <span>{displayInternetHint}</span>
                    </span>
                    {opt.meta && (
                      <span className="px-2 py-1 rounded-md bg-white/[0.04] border border-white/[0.06] text-[11px] text-slate-400">
                        {opt.meta}
                      </span>
                    )}
                  </div>

                  {idx < 9 && (
                    <kbd className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-[10px] font-mono text-slate-400">
                      {idx + 1}
                    </kbd>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-5 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
          <span>
            {mode === "embed"
              ? isTl
                ? "Kusang nag-a-adjust din ang mga Embed server — pwede mo itong baguhin anumang oras sa ⚙️ settings ng player."
                : "Embed servers also adapt to your speed — adjust anytime in the player's ⚙️ settings."
              : isTl
                ? "Pwede mong palitan ang torrent quality anumang oras sa player bar sa ibaba."
                : "You can switch torrent quality anytime from the player bar below."}
          </span>

          <div className="hidden sm:flex items-center gap-3 shrink-0">
            {options.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                  {options.length > 1 ? `1–${Math.min(options.length, 9)}` : "1"}
                </kbd>
                <span>{isTl ? "Piliin" : "Select"}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                Backspace
              </kbd>
              <span>{isTl ? "Bumalik" : "Back"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                Esc
              </kbd>
              <span>{isTl ? "Isara" : "Close"}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
