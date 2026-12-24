"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { OPEN_DOWNLOAD_TUTORIAL_EVENT } from "@/components/WatchTutorialButton";

export interface DownloadableOption {
  key: string;
  quality: string;
  type?: string;
  size?: string;
  seeds?: number;
  title?: string;
  directUrl?: string;
  magnetUrl?: string;
}

const QUALITY_ORDER: Record<string, number> = {
  "2160p": 1,
  "4k": 1,
  "1080p": 2,
  "720p": 3,
  "480p": 4,
  "3d": 5,
};

function getQualityRank(quality?: string): number {
  if (!quality) return 99;
  return QUALITY_ORDER[quality.trim().toLowerCase()] ?? 50;
}

export function sortDownloadOptions(
  options: DownloadableOption[],
): DownloadableOption[] {
  if (!options.length) return [];

  const seen = new Set<string>();
  const unique: DownloadableOption[] = [];
  for (const item of options) {
    const dedupeKey = (item.key || item.directUrl || item.magnetUrl || "").toLowerCase();
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    unique.push(item);
  }

  return unique.sort((a, b) => {
    const qDiff = getQualityRank(a.quality) - getQualityRank(b.quality);
    if (qDiff !== 0) return qDiff;

    const aDirect = a.directUrl ? 1 : 0;
    const bDirect = b.directUrl ? 1 : 0;
    if (aDirect !== bDirect) return bDirect - aDirect;

    return (b.seeds ?? 0) - (a.seeds ?? 0);
  });
}

interface DownloadPromptModalProps {
  title: string;
  mediaLabel: "movie" | "episode";
  posterUrl?: string;
  options: DownloadableOption[];
  /** Only show the reminder once the player is ready to play */
  ready?: boolean;
  /** Delay in milliseconds after ready before popping in (default 2000ms) */
  delayMs?: number;
  /** Auto-dismiss duration in milliseconds (default 8000ms) */
  autoDismissMs?: number;
  suppressPrompt?: boolean;
  modalOpen?: boolean;
  onModalOpenChange?: (open: boolean) => void;
}

export default function DownloadPromptModal({
  title,
  mediaLabel,
  posterUrl,
  options,
  modalOpen,
  onModalOpenChange,
}: DownloadPromptModalProps) {
  const [internalModalOpen, setInternalModalOpen] = useState(false);

  const isControlled = typeof modalOpen === "boolean";
  const isModalOpen = isControlled ? modalOpen : internalModalOpen;

  const setModalOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setInternalModalOpen(next);
      }
      onModalOpenChange?.(next);
    },
    [isControlled, onModalOpenChange],
  );

  const sortedOptions = useMemo(() => sortDownloadOptions(options), [options]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen, setModalOpen]);

  if (sortedOptions.length === 0 || !isModalOpen) return null;

  return (
    <>
      {/* Resolution picker modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-tv-focus-scope=""
          aria-labelledby="download-resolution-modal-title"
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4 animate-arvl-backdrop-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] max-h-[88dvh] sm:max-h-[85vh] flex flex-col rounded-[var(--arvl-radius-lg)] bg-[#141926] border-[1.7px] border-[var(--arvl-outline-color)] shadow-[0_28px_90px_rgba(0,0,0,0.7)] p-4 sm:p-6 transition-all duration-200 animate-arvl-popover-in"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="download-resolution-modal-title"
                  className="text-lg sm:text-xl font-bold text-white tracking-tight"
                >
                  Choose download resolution
                </h2>
                <p className="mt-1 text-xs sm:text-[13px] text-slate-400">
                  Select a quality to download{" "}
                  <span className="text-white font-semibold">{title}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="shrink-0 h-9 w-9 rounded-[var(--arvl-radius-sm)] bg-white/[0.06] hover:bg-white/[0.12] border-[1.7px] border-[var(--arvl-outline-color)] text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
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

            <div className="mt-5 space-y-2.5 overflow-y-auto pr-1">
              {sortedOptions.map((opt) => {
                const qualityLabel = opt.quality || "HD";
                const typeLabel = opt.type ? opt.type.toUpperCase() : "";
                return (
                  <div
                    key={opt.key}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--arvl-radius-md)] bg-white/[0.04] hover:bg-white/[0.07] border-[1.7px] border-[var(--arvl-outline-color)] px-4 py-3 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--arvl-radius-tag)] bg-[#3568FF]/20 border-[1.7px] border-[var(--arvl-outline-color)] text-xs font-bold text-[#9AB5FF]">
                          {qualityLabel}
                        </span>
                        {typeLabel && (
                          <span className="px-2 py-0.5 rounded-[var(--arvl-radius-tag)] bg-white/[0.06] text-[11px] font-semibold text-slate-300">
                            {typeLabel}
                          </span>
                        )}
                        {opt.size && (
                          <span className="text-xs font-medium text-slate-300">
                            {opt.size}
                          </span>
                        )}
                        {typeof opt.seeds === "number" && (
                          <span className="text-[11px] text-emerald-400">
                            {opt.seeds} seeds
                          </span>
                        )}
                      </div>
                      {opt.title && (
                        <p className="mt-1 text-[11px] text-slate-400 truncate">
                          {opt.title}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {opt.directUrl && (
                        <a
                          href={opt.directUrl}
                          download
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--arvl-radius-sm)] bg-emerald-500/20 hover:bg-emerald-500/30 border-[1.7px] border-emerald-400/40 text-xs font-semibold text-emerald-200 transition"
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M12 3v12" />
                            <path d="m7 10 5 5 5-5" />
                            <path d="M5 20h14" />
                          </svg>
                          <span>.torrent</span>
                        </a>
                      )}
                      {opt.magnetUrl && (
                        <a
                          href={opt.magnetUrl}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--arvl-radius-sm)] text-xs font-semibold transition ${
                            opt.directUrl
                              ? "bg-white/[0.06] hover:bg-white/[0.14] border-[1.7px] border-[var(--arvl-outline-color)] text-slate-200"
                              : "bg-emerald-500/20 hover:bg-emerald-500/30 border-[1.7px] border-emerald-400/40 text-emerald-200"
                          }`}
                        >
                          <span>Magnet</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t-[1.7px] border-[var(--arvl-outline-color)] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>First time downloading? Needs Flud (Phone) or qBittorrent (PC).</span>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  window.dispatchEvent(new Event(OPEN_DOWNLOAD_TUTORIAL_EVENT));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--arvl-radius-sm)] bg-[#0A1330] hover:bg-[#3568FF] border-[1.7px] border-[var(--arvl-outline-color)] hover:border-transparent text-[#9AB5FF] hover:text-white font-semibold transition cursor-pointer shrink-0"
              >
                <span>How to download?</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
