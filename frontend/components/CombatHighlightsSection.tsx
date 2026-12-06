"use client";

import { useEffect, useState } from "react";
import { resolveBackendUrl } from "@/lib/backend";
import type { SportsHighlight } from "@/lib/sports";

function formatDuration(seconds: number | null): string {
  if (!seconds || seconds <= 0) return "";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

interface CombatHighlightsSectionProps {
  league: "ufc" | "boxing";
}

export default function CombatHighlightsSection({
  league,
}: CombatHighlightsSectionProps) {
  const [clips, setClips] = useState<SportsHighlight[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const activeClip =
    activeIndex !== null ? (clips[activeIndex] ?? null) : null;
  const nextClip =
    activeIndex !== null && activeIndex + 1 < clips.length
      ? clips[activeIndex + 1]
      : null;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch(resolveBackendUrl(`/api/sports/highlights/${league}`), {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (!active) return;
        setClips(Array.isArray(data) ? (data as SportsHighlight[]) : []);
      })
      .catch(() => {
        if (active) setClips([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [league]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setActiveIndex(null);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setActiveIndex((idx) =>
          idx !== null && idx + 1 < clips.length ? idx + 1 : idx,
        );
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setActiveIndex((idx) => (idx !== null && idx > 0 ? idx - 1 : idx));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, clips.length]);

  const handleVideoEnded = () => {
    setActiveIndex((idx) => {
      if (idx === null) return null;
      return idx + 1 < clips.length ? idx + 1 : idx;
    });
  };

  const label = league === "ufc" ? "UFC" : "Boxing";

  if (!loading && clips.length === 0) return null;

  return (
    <section className="mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4F8BFF]/35 bg-[#4F8BFF]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9AB5FF]">
            Direct MP4 Highlights
          </span>
          <h2 className="mt-1.5 font-[family-name:var(--font-poppins)] text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Latest {label} Highlights
          </h2>
        </div>

        {!loading && clips.length > 1 && (
          <button
            type="button"
            onClick={() => setActiveIndex(0)}
            className="inline-flex items-center gap-2 rounded-full bg-[#2F6BFF] hover:bg-[#3D77FF] px-4 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(47,107,255,0.35)] transition cursor-pointer"
          >
            <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
            <span>Play All ({clips.length})</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-white/10 bg-[#09142b]/55"
            >
              <div className="aspect-video arvl-shimmer" />
              <div className="space-y-2 p-3.5">
                <div className="h-4 w-4/5 rounded bg-white/10" />
                <div className="h-3 w-1/3 rounded bg-white/5" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clips.map((clip, idx) => {
            const dur = formatDuration(clip.duration);
            return (
              <button
                key={clip.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#09142b]/70 text-left transition hover:border-[#4F8BFF]/55 hover:bg-[#0D1C3A]/85 cursor-pointer"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                  {clip.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={clip.thumbnail}
                      alt={clip.headline}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-[#1B2B52] to-[#080E1E]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2F6BFF]/90 text-white shadow-[0_8px_28px_rgba(47,107,255,0.55)] transition group-hover:scale-110">
                      <svg
                        className="ml-0.5 h-5 w-5 fill-current"
                        viewBox="0 0 24 24"
                      >
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </div>
                  {dur && (
                    <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {dur}
                    </span>
                  )}
                </div>
                <div className="p-3.5">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-[#9AB5FF]">
                    {clip.headline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Native MP4 Highlight Player Modal (auto-advances seamlessly to next clip) */}
      {activeClip && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeClip.headline}
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm animate-arvl-backdrop-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/12 bg-[#0C1326] shadow-[0_28px_90px_rgba(0,0,0,0.8)] animate-arvl-popover-in"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="shrink-0 rounded-md bg-[#2F6BFF]/20 border border-[#2F6BFF]/40 px-2 py-0.5 text-[11px] font-bold text-[#9AB5FF]">
                  {activeIndex + 1} / {clips.length}
                </span>
                <h3 className="truncate text-sm font-bold text-white sm:text-base">
                  {activeClip.headline}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close highlight player"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-slate-300 hover:bg-white/[0.16] hover:text-white transition cursor-pointer"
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
            <div className="aspect-video w-full bg-black">
              <video
                key={activeClip.mp4Url}
                src={activeClip.mp4Url}
                poster={activeClip.thumbnail ?? undefined}
                controls
                autoPlay
                playsInline
                onEnded={handleVideoEnded}
                className="h-full w-full"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5 text-xs text-slate-300">
              <div className="min-w-0 flex-1 truncate">
                {nextClip ? (
                  <>
                    <span className="font-semibold text-[#8AA5FF]">Up next:</span>{" "}
                    <span className="text-slate-200">{nextClip.headline}</span>
                  </>
                ) : (
                  <span className="text-slate-400">End of highlights reel</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() =>
                    setActiveIndex((idx) =>
                      idx !== null && idx > 0 ? idx - 1 : idx,
                    )
                  }
                  className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={activeIndex >= clips.length - 1}
                  onClick={() =>
                    setActiveIndex((idx) =>
                      idx !== null && idx + 1 < clips.length ? idx + 1 : idx,
                    )
                  }
                  className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
