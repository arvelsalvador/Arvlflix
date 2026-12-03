"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SubtitleTrack } from "@/lib/subtitles";

export type SubtitleSize = "sm" | "md" | "lg" | "xl";

const SUBTITLE_SIZE_OPTIONS: { id: SubtitleSize; label: string; title: string }[] = [
  { id: "sm", label: "S", title: "Small (phones / compact view)" },
  { id: "md", label: "M", title: "Medium (laptops / default)" },
  { id: "lg", label: "L", title: "Large (desktop monitors)" },
  { id: "xl", label: "XL", title: "Extra Large (TV / big screens)" },
];

interface SubtitleControlsProps {
  tracks: SubtitleTrack[];
  selectedTrackId: string | null;
  loadingList: boolean;
  loadingTrack: boolean;
  error: string | null;
  offsetSeconds: number;
  subtitleSize: SubtitleSize;
  onSelectTrack: (trackId: string | null) => void;
  onChangeOffset: (nextOffset: number) => void;
  onChangeSize: (nextSize: SubtitleSize) => void;
  onUploadFile: (file: File) => void;
}

export default function SubtitleControls({
  tracks,
  selectedTrackId,
  loadingList,
  loadingTrack,
  error,
  offsetSeconds,
  subtitleSize,
  onSelectTrack,
  onChangeOffset,
  onChangeSize,
  onUploadFile,
}: SubtitleControlsProps) {
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTrack = useMemo(
    () => tracks.find((t) => t.id === selectedTrackId) ?? null,
    [tracks, selectedTrackId]
  );

  const filteredTracks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.langLabel.toLowerCase().includes(q) ||
        t.lang.toLowerCase().includes(q) ||
        (t.releaseName || "").toLowerCase().includes(q)
    );
  }, [tracks, filterText]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const formatOffset = (sec: number) => {
    const rounded = Math.round(sec * 10) / 10;
    if (rounded === 0) return "0.0s";
    return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}s`;
  };

  return (
    <div
      ref={containerRef}
      data-tv-focus-scope={open ? "" : undefined}
      className="relative"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt,application/x-subrip"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onUploadFile(file);
            setOpen(false);
          }
          e.target.value = "";
        }}
      />

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
          selectedTrack
            ? "bg-[#2F6BFF]/20 border border-[#2F6BFF]/45 text-[#B9D0FF] hover:bg-[#2F6BFF]/30 hover:text-white"
            : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
        }`}
        title="Subtitles (CC)"
      >
        <svg
          className="h-3.5 w-3.5 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="18" height="14" x="3" y="5" rx="2" />
          <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
        </svg>
        <span className="max-w-[120px] truncate">
          {loadingTrack
            ? "CC: Loading..."
            : selectedTrack
              ? `CC: ${selectedTrack.langLabel}`
              : loadingList && tracks.length === 0
                ? "CC: Searching..."
                : "CC: Off"}
        </span>
        {selectedTrack && offsetSeconds !== 0 && (
          <span className="text-[10px] font-mono opacity-80">
            ({formatOffset(offsetSeconds)})
          </span>
        )}
      </button>

      {open && (
        <div
          data-tv-focus-scope=""
          className="fixed inset-x-3 bottom-20 z-50 max-w-full sm:inset-auto sm:absolute sm:left-0 sm:bottom-full sm:mb-2 sm:w-80 rounded-xl bg-[#111629] border border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.75)] overflow-hidden"
        >
          {/* Header + Upload .srt */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/[0.08]">
            <span className="text-xs font-semibold text-white">Subtitles</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-medium text-slate-200 transition cursor-pointer"
            >
              <span>+ Load .srt / .vtt</span>
            </button>
          </div>

          {/* Subtitle Size Selector */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-white/[0.02] border-b border-white/[0.08]">
            <span className="text-[11px] text-slate-400">Text size</span>
            <div className="flex items-center gap-1">
              {SUBTITLE_SIZE_OPTIONS.map((opt) => {
                const active = subtitleSize === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.title}
                    onClick={() => onChangeSize(opt.id)}
                    className={`min-w-[30px] px-2 py-0.5 rounded text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#2F6BFF] text-white shadow-[0_0_10px_rgba(47,107,255,0.4)]"
                        : "bg-white/[0.08] text-slate-300 hover:bg-white/[0.16] hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sync Offset Bar (shown when a track is selected) */}
          {selectedTrack && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-white/[0.03] border-b border-white/[0.08]">
              <span className="text-[11px] text-slate-400">Sync offset</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeOffset(Math.round((offsetSeconds - 0.5) * 10) / 10)}
                  className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.16] text-[11px] font-mono text-slate-200 transition cursor-pointer"
                  title="Show subtitles 0.5s earlier"
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOffset(0)}
                  className="min-w-[46px] px-1.5 py-0.5 rounded bg-black/40 hover:bg-white/[0.12] text-[11px] font-mono text-white text-center transition cursor-pointer"
                  title="Reset sync offset to 0.0s"
                >
                  {formatOffset(offsetSeconds)}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOffset(Math.round((offsetSeconds + 0.5) * 10) / 10)}
                  className="px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.16] text-[11px] font-mono text-slate-200 transition cursor-pointer"
                  title="Delay subtitles by 0.5s"
                >
                  +0.5s
                </button>
              </div>
            </div>
          )}

          {/* Filter box when many languages exist */}
          {tracks.length > 7 && (
            <div className="px-3 py-2 border-b border-white/[0.06]">
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter language (e.g. English, Tagalog)..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#090C17] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2 text-[11px] text-amber-300 bg-amber-500/10 border-b border-amber-500/20">
              {error}
            </div>
          )}

          {/* Track list */}
          <div className="max-h-64 overflow-y-auto py-1">
            <button
              type="button"
              onClick={() => {
                onSelectTrack(null);
                setOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2 text-left text-xs transition cursor-pointer ${
                selectedTrackId === null
                  ? "bg-[#2F6BFF]/20 text-white font-semibold"
                  : "text-slate-300 hover:bg-white/[0.06]"
              }`}
            >
              <span>Off</span>
              {selectedTrackId === null && (
                <span className="text-[#6FA0FF] text-[11px]">✓</span>
              )}
            </button>

            {loadingList && tracks.length === 0 ? (
              <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                Searching subtitles...
              </div>
            ) : filteredTracks.length === 0 ? (
              <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                {tracks.length === 0
                  ? "No online subtitles found. You can upload a local .srt file above."
                  : "No languages matched your filter."}
              </div>
            ) : (
              filteredTracks.map((track) => {
                const active = track.id === selectedTrackId;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      onSelectTrack(track.id);
                      setOpen(false);
                    }}
                    className={`w-full flex items-start justify-between gap-2 px-3.5 py-2 text-left transition cursor-pointer ${
                      active
                        ? "bg-[#2F6BFF]/20 text-white"
                        : "text-slate-300 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs truncate ${
                            active ? "font-semibold text-white" : ""
                          }`}
                        >
                          {track.label}
                        </span>
                        {track.source === "torrent" && (
                          <span className="shrink-0 px-1.5 py-0.2 rounded bg-emerald-500/20 border border-emerald-400/30 text-[9px] font-semibold uppercase text-emerald-300">
                            Synced
                          </span>
                        )}
                        {track.source === "local" && (
                          <span className="shrink-0 px-1.5 py-0.2 rounded bg-purple-500/20 border border-purple-400/30 text-[9px] font-semibold uppercase text-purple-300">
                            Local
                          </span>
                        )}
                      </div>
                      {track.releaseName && (
                        <p className="text-[10px] text-slate-500 truncate mt-0.5">
                          {track.releaseName}
                        </p>
                      )}
                    </div>
                    {active && (
                      <span className="shrink-0 text-[#6FA0FF] text-[11px] pt-0.5">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
