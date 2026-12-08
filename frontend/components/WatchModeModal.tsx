"use client";

import { useEffect, useState } from "react";
import WatchHelpButton, {
  HELP_LANG_CHANGE_EVENT,
  readStoredHelpLang,
  writeStoredHelpLang,
  type HelpLang,
} from "@/components/WatchHelpButton";

export type SourceAvailability = "available" | "loading" | "unavailable";

interface WatchModeModalProps {
  open: boolean;
  titleId: string;
  title: string;
  mediaKind: "movie" | "episode" | "anime";
  torrentAvailability: SourceAvailability;
  embedAvailability: SourceAvailability;
  rememberChoice: boolean;
  onToggleRememberChoice: () => void;
  onSelectMode: (mode: "torrent" | "embed") => void;
  onClose: () => void;
}

const TORRENT_MAINTENANCE = true;

const MEDIA_NOUN: Record<HelpLang, Record<WatchModeModalProps["mediaKind"], string>> = {
  en: {
    movie: "movie",
    episode: "episode",
    anime: "anime",
  },
  tl: {
    movie: "pelikulang ito",
    episode: "episode na ito",
    anime: "anime na ito",
  },
};

export default function WatchModeModal({
  open,
  titleId,
  title,
  mediaKind,
  torrentAvailability,
  embedAvailability,
  rememberChoice,
  onToggleRememberChoice,
  onSelectMode,
  onClose,
}: WatchModeModalProps) {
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

  if (!open) return null;

  const isTl = lang === "tl";
  const noun = MEDIA_NOUN[lang][mediaKind];

  const loadingTarget =
    torrentAvailability === "loading" && embedAvailability === "loading"
      ? isTl
        ? "mga available na source"
        : "available sources"
      : torrentAvailability === "loading"
        ? isTl
          ? "mga torrent source"
          : "torrent sources"
        : isTl
          ? "mga embed source"
          : "embed sources";

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-tv-focus-scope=""
      aria-labelledby={titleId}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4 animate-[fadeIn_150ms_ease-out]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[580px] max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#141926] border border-white/[0.08] shadow-[0_28px_90px_rgba(0,0,0,0.7)] p-4 sm:p-7 transition-all duration-200"
      >
        {/* Top Utility Row: Language Toggle + Help + Close */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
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
              variant="watch-mode"
              className="rounded-lg border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-semibold"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isTl ? "Isara" : "Close"}
            className="shrink-0 h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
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

        {/* Title & Subtitle */}
        <div className="mt-3.5 sm:mt-4">
          <h2
            id={titleId}
            className="text-xl sm:text-[22px] font-bold text-white tracking-tight"
          >
            {isTl ? "Paano mo gustong manood?" : "How do you want to watch?"}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
            {isTl ? (
              <>
                Pumili ng source para sa{" "}
                <span className="text-white font-semibold">{title}</span>. Pwede
                kang lumipat anumang oras sa player.
              </>
            ) : (
              <>
                Choose a source for{" "}
                <span className="text-white font-semibold">{title}</span>. You
                can switch anytime from the player.
              </>
            )}
          </p>
        </div>

        {(torrentAvailability === "loading" ||
          embedAvailability === "loading") && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-center gap-2.5 rounded-xl bg-[#5B7CFF]/12 border border-[#5B7CFF]/30 px-3.5 py-2.5 text-xs text-[#BFD0FF]"
          >
            <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[#8AA5FF] border-t-transparent animate-spin" />
            <span>
              <strong className="font-semibold text-white">
                {isTl ? "Sandali lang" : "Please wait"}
              </strong>{" "}
              —{" "}
              {isTl
                ? `hinahanap ang ${loadingTarget}. Kusang mag-a-update ito maya-maya.`
                : `loading ${loadingTarget}. This will update automatically in a moment.`}
            </span>
          </div>
        )}

        <div className="mt-5 sm:mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Torrent Card */}
          <div className="relative">
          <button
            type="button"
            disabled={TORRENT_MAINTENANCE || torrentAvailability !== "available"}
            aria-busy={torrentAvailability === "loading"}
            onClick={() => onSelectMode("torrent")}
            className={`group flex h-full w-full flex-col text-left rounded-2xl border p-5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 ${
              TORRENT_MAINTENANCE
                ? "bg-[#171A22] border-white/[0.08] cursor-not-allowed"
                : torrentAvailability === "available"
                ? "bg-[#1A2136] hover:bg-[#1E2740] border-[#5B7CFF]/75 hover:border-[#7492FF] shadow-[0_0_24px_rgba(79,117,255,0.22)] cursor-pointer focus-visible:ring-[#5B7CFF]"
                : torrentAvailability === "loading"
                  ? "bg-[#171E33] border-[#5B7CFF]/40 cursor-wait focus-visible:ring-[#5B7CFF]"
                  : "bg-[#141824] border-white/[0.07] cursor-not-allowed focus-visible:ring-white/20"
            }`}
          >
            <div className="w-full flex items-start justify-between gap-2">
              <span
                className={`h-10 w-10 rounded-xl border flex items-center justify-center ${
                  TORRENT_MAINTENANCE
                    ? "bg-white/[0.04] border-white/[0.08] text-slate-500"
                    : torrentAvailability === "available"
                    ? "bg-[#5B7CFF]/15 border-[#5B7CFF]/25 text-[#8AA5FF]"
                    : torrentAvailability === "loading"
                      ? "bg-[#5B7CFF]/15 border-[#5B7CFF]/30"
                      : "bg-white/[0.04] border-white/[0.08] text-slate-500"
                }`}
              >
                {torrentAvailability === "loading" ? (
                  <span className="h-4 w-4 rounded-full border-2 border-[#8AA5FF] border-t-transparent animate-spin" />
                ) : (
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 4v11" />
                    <path d="m7 11 5 5 5-5" />
                    <path d="M5 19h14" />
                  </svg>
                )}
              </span>
              {TORRENT_MAINTENANCE ? (
                <span className="inline-flex items-center rounded-full border border-amber-300/20 bg-amber-300/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200/80">
                  {isTl ? "May maintenance" : "Under maintenance"}
                </span>
              ) : torrentAvailability === "available" ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#5B7CFF] text-[11px] font-semibold text-white shadow-sm">
                  {isTl ? "Pinakamalinaw" : "Best quality"}
                </span>
              ) : torrentAvailability === "loading" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5B7CFF]/15 border border-[#5B7CFF]/35 text-[11px] font-semibold text-[#9AB5FF]">
                  <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-[#9AB5FF] border-t-transparent animate-spin" />
                  <span>{isTl ? "Sandali lang..." : "Please wait..."}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-400/35 text-[11px] font-semibold text-red-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  <span>{isTl ? "Hindi available" : "Not available"}</span>
                </span>
              )}
            </div>

            <div
              className={`mt-4 text-base font-bold ${
                torrentAvailability === "available"
                  ? "text-white"
                  : torrentAvailability === "loading"
                    ? "text-white/90"
                    : "text-slate-400"
              }`}
            >
              Torrent
            </div>
            <p
              className={`mt-1.5 text-xs leading-relaxed ${
                torrentAvailability === "available"
                  ? "text-slate-400 group-hover:text-slate-300"
                  : torrentAvailability === "loading"
                    ? "text-slate-400"
                    : "text-slate-500"
              }`}
            >
              {torrentAvailability === "available"
                ? isTl
                  ? "Walang ads, Full HD pataas. Medyo mas matagal lang mag-buffer bago magsimula."
                  : "Ad-free, full HD and up. Takes a little longer to buffer before playback starts."
                : torrentAvailability === "loading"
                  ? isTl
                    ? `Sandali lang — hinahanap ang mga torrent source para sa ${noun}.`
                    : `Please wait — loading available torrent sources for this ${noun}.`
                  : isTl
                    ? `Walang available na torrent source ngayon para sa ${noun}.`
                    : `No torrent sources are currently available for this ${noun}.`}
            </p>

            <div className="mt-auto pt-5 flex flex-wrap items-center gap-2">
              {torrentAvailability === "available" ? (
                <>
                  <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-medium text-emerald-300">
                    {isTl ? "Walang ads" : "Ad-free"}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    1080p+
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    {isTl ? "~20s bago mag-play" : "~20s start"}
                  </span>
                </>
              ) : torrentAvailability === "loading" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#5B7CFF]/10 border border-[#5B7CFF]/25 text-[11px] font-medium text-[#9AB5FF]">
                  <span className="h-2 w-2 rounded-full bg-[#5B7CFF] animate-pulse" />
                  <span>
                    {isTl
                      ? "Sandali, tinitingnan ang torrents..."
                      : "Please wait, checking torrents..."}
                  </span>
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-md bg-red-500/10 border border-red-400/25 text-[11px] font-medium text-red-300/90">
                  {isTl ? "Hindi available" : "Not available"}
                </span>
              )}
            </div>
          </button>
          {TORRENT_MAINTENANCE && (
            <div
              aria-label={isTl ? "Naka-maintenance ang Torrent" : "Torrent under maintenance"}
              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11151e]/45 backdrop-blur-[2px]"
            >
              <span className="-rotate-12 whitespace-nowrap text-center text-sm font-black uppercase tracking-[0.05em] text-white/75 drop-shadow-[0_3px_14px_rgba(0,0,0,0.9)] sm:text-base">
                {isTl ? "Maintenance" : "Under Maintenance"}
              </span>
            </div>
          )}
          </div>

          {/* Embed Card */}
          <button
            type="button"
            disabled={embedAvailability !== "available"}
            aria-busy={embedAvailability === "loading"}
            onClick={() => onSelectMode("embed")}
            className={`group flex flex-col text-left rounded-2xl border p-5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 ${
              embedAvailability === "available"
                ? "bg-[#171C2B] hover:bg-[#1D2336] border-white/[0.08] hover:border-emerald-400/50 cursor-pointer focus-visible:ring-emerald-400"
                : embedAvailability === "loading"
                  ? "bg-[#161C2B] border-emerald-400/35 cursor-wait focus-visible:ring-emerald-400"
                  : "bg-[#141824] border-white/[0.07] cursor-not-allowed focus-visible:ring-white/20"
            }`}
          >
            <div className="w-full flex items-start justify-between gap-2">
              <span
                className={`h-10 w-10 rounded-xl border flex items-center justify-center ${
                  embedAvailability === "available"
                    ? "bg-emerald-500/15 border-emerald-400/20 text-emerald-400"
                    : embedAvailability === "loading"
                      ? "bg-emerald-500/15 border-emerald-400/30"
                      : "bg-white/[0.04] border-white/[0.08] text-slate-500"
                }`}
              >
                {embedAvailability === "loading" ? (
                  <span className="h-4 w-4 rounded-full border-2 border-emerald-300 border-t-transparent animate-spin" />
                ) : (
                  <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
                    <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
                  </svg>
                )}
              </span>
              {embedAvailability === "available" ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[11px] font-semibold text-emerald-300">
                  {isTl ? "Agad-agad" : "Instant"}
                </span>
              ) : embedAvailability === "loading" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300">
                  <span className="h-2.5 w-2.5 rounded-full border-[1.5px] border-emerald-300 border-t-transparent animate-spin" />
                  <span>{isTl ? "Sandali lang..." : "Please wait..."}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-400/35 text-[11px] font-semibold text-red-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  <span>{isTl ? "Hindi available" : "Not available"}</span>
                </span>
              )}
            </div>

            <div
              className={`mt-4 text-base font-bold ${
                embedAvailability === "available"
                  ? "text-white"
                  : embedAvailability === "loading"
                    ? "text-white/90"
                    : "text-slate-400"
              }`}
            >
              Embed
            </div>
            <p
              className={`mt-1.5 text-xs leading-relaxed ${
                embedAvailability === "available"
                  ? "text-slate-400 group-hover:text-slate-300"
                  : embedAvailability === "loading"
                    ? "text-slate-400"
                    : "text-slate-500"
              }`}
            >
              {embedAvailability === "available"
                ? isTl
                  ? "Nagpe-play agad gamit ang external servers. Minsan may ads ang ibang server."
                  : "Starts right away via external servers. Sometimes shows provider ads."
                : embedAvailability === "loading"
                  ? isTl
                    ? `Sandali lang — tinitingnan ang mga embed server para sa ${noun}.`
                    : `Please wait — checking available embed servers for this ${noun}.`
                  : isTl
                    ? `Walang available na embed source ngayon para sa ${noun}.`
                    : `No embed sources are currently available for this ${noun}.`}
            </p>

            <div className="mt-auto pt-5 flex flex-wrap items-center gap-2">
              {embedAvailability === "available" ? (
                <>
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    720p
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/[0.06] text-[11px] font-medium text-slate-300">
                    {isTl ? "Mabilis mag-play" : "Starts instantly"}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-400/25 text-[11px] font-medium text-amber-200">
                    {isTl ? "Pwedeng may ads" : "May have ads"}
                  </span>
                </>
              ) : embedAvailability === "loading" ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-400/25 text-[11px] font-medium text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>
                    {isTl
                      ? "Sandali, tinitingnan ang embed..."
                      : "Please wait, checking embed..."}
                  </span>
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-md bg-red-500/10 border border-red-400/25 text-[11px] font-medium text-red-300/90">
                  {isTl ? "Hindi available" : "Not available"}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Footer: Remember choice + Keyboard shortcuts */}
        <div className="mt-6 pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={rememberChoice}
            onClick={onToggleRememberChoice}
            className="inline-flex items-center gap-2.5 text-xs text-slate-400 hover:text-slate-200 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B7CFF] rounded-md"
          >
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                rememberChoice ? "bg-[#5B7CFF]" : "bg-white/[0.14]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-slate-200 shadow transition-transform ${
                  rememberChoice ? "translate-x-[18px]" : "translate-x-[3px]"
                }`}
              />
            </span>
            <span>{isTl ? "Tandaan ang pinili ko" : "Remember my choice"}</span>
          </button>

          <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400">
            <span
              className={`inline-flex items-center gap-1.5 ${
                torrentAvailability !== "available" ? "opacity-40" : ""
              }`}
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                1
              </kbd>
              <span>Torrent</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 ${
                embedAvailability !== "available" ? "opacity-40" : ""
              }`}
            >
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-slate-300">
                2
              </kbd>
              <span>Embed</span>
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
