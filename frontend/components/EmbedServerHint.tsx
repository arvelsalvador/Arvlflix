"use client";

import { useEffect, useMemo, useState } from "react";

interface EmbedServerHintProps {
  servers: readonly string[];
  mainServerCount?: number;
  selectedServer: number;
  deadServerIndices?: readonly number[];
  onSelectServer: (index: number) => void;
  disabled?: boolean;
}

export default function EmbedServerHint({
  servers,
  mainServerCount = 0,
  selectedServer,
  deadServerIndices = [],
  onSelectServer,
  disabled = false,
}: EmbedServerHintProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showButtonCallout, setShowButtonCallout] = useState(false);
  const [calloutDismissed, setCalloutDismissed] = useState(false);

  const usableServers = useMemo(() => {
    const deadSet = new Set(deadServerIndices);
    const live = servers
      .map((name, index) => ({ name, index }))
      .filter(({ index }) => !deadSet.has(index));
    return live.length > 0
      ? live
      : servers.map((name, index) => ({ name, index }));
  }, [servers, deadServerIndices]);

  // Periodically pop up the helper callout next to the Switch Server button
  useEffect(() => {
    if (pickerOpen || calloutDismissed) return;

    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let nextTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleShow = (delayMs: number) => {
      nextTimer = setTimeout(() => {
        setShowButtonCallout(true);
        hideTimer = setTimeout(() => {
          setShowButtonCallout(false);
          const randomGap = 25_000 + Math.floor(Math.random() * 20_000);
          scheduleShow(randomGap);
        }, 10_000);
      }, delayMs);
    };

    const initialDelay = 5_000 + Math.floor(Math.random() * 4_000);
    scheduleShow(initialDelay);

    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      if (nextTimer) clearTimeout(nextTimer);
    };
  }, [pickerOpen, calloutDismissed, selectedServer]);

  if (usableServers.length === 0) return null;

  const featuredServers = usableServers.slice(0, 3);

  const handleSeeAll = () => {
    setPickerOpen(false);
    const el = document.getElementById("embed-server-picker");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <>
      {/* Top-right floating button + appearing side callout with arrow */}
      {!pickerOpen && (
        <div className="pointer-events-none absolute right-3 top-3 z-20 flex items-center gap-2.5 sm:right-4 sm:top-4">
          {showButtonCallout && !calloutDismissed && (
            <div className="pointer-events-auto relative flex items-center gap-2 rounded-xl border border-[#2F6BFF]/50 bg-[#0E1630]/95 px-3 py-2 text-left shadow-[0_12px_32px_rgba(0,0,0,0.65),0_0_20px_rgba(47,107,255,0.25)] backdrop-blur-md animate-[fadeIn_200ms_ease-out]">
              <button
                type="button"
                onClick={() => {
                  setShowButtonCallout(false);
                  setPickerOpen(true);
                }}
                className="flex items-center gap-2 text-left cursor-pointer"
              >
                <span className="text-[11.5px] leading-snug text-slate-200 sm:text-xs">
                  Can&apos;t play the video? Feeling stuck? Laggy?{" "}
                  <strong className="font-semibold text-[#7CA8FF] underline decoration-[#7CA8FF]/50 underline-offset-2">
                    Click here
                  </strong>
                </span>
                <svg
                  className="h-4 w-4 shrink-0 text-[#5B9BFF] animate-pulse"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="m13 6 6 6-6 6" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCalloutDismissed(true);
                  setShowButtonCallout(false);
                }}
                aria-label="Dismiss tip"
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <svg
                  className="h-3 w-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>

              {/* Right-pointing caret aimed directly at the button */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-[5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-r border-t border-[#2F6BFF]/50 bg-[#0E1630]"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShowButtonCallout(false);
              setPickerOpen(true);
            }}
            title="Switch server"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-[#2F6BFF]/55 bg-[#0F1836]/90 px-3 py-2 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.6),0_0_16px_rgba(47,107,255,0.28)] backdrop-blur-md transition hover:border-[#5B9BFF] hover:bg-[#192857] cursor-pointer"
          >
            <svg
              className="h-3.5 w-3.5 text-[#7CA8FF]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
              <path d="M21 3v5h-5" />
              <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
              <path d="M8 16H3v5" />
            </svg>
            <span>Switch Server</span>
          </button>
        </div>
      )}

      {/* "Not playing right?" server-picker modal */}
      {pickerOpen && (
        <div
          role="dialog"
          aria-label="Not playing right? Switch embed server"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-5"
        >
          <div className="my-auto w-full max-w-[430px] rounded-2xl border border-[#2A3C6E]/80 bg-[#0F1733]/95 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.8)] sm:p-6">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  Not playing right?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300/90 sm:text-[13px]">
                  Try these servers one by one.
                  {mainServerCount > 0
                    ? " We start you off with the ad-free ones."
                    : " Pick the one that plays best for you."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close pop-up"
                title="Close"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            {/* Featured server cards */}
            <div className="mt-4 space-y-2.5">
              {featuredServers.map(({ name: serverName, index }) => {
                const isMain = index < mainServerCount;
                const isCurrent = selectedServer === index;
                const initial = serverName.trim().charAt(0).toUpperCase() || "S";

                return (
                  <div
                    key={serverName}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                      isMain
                        ? "border-emerald-500/35 bg-emerald-950/35"
                        : isCurrent
                          ? "border-[#3B62C4]/70 bg-[#142047]/80"
                          : "border-[#2A3B6B]/60 bg-[#131D3D]/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1A2C63] text-sm font-bold text-white"
                      >
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {serverName}
                        </p>
                        <p
                          className={`text-[11.5px] font-medium ${
                            isMain
                              ? "text-emerald-400"
                              : isCurrent
                                ? "text-[#84A9FF]"
                                : "text-slate-400"
                          }`}
                        >
                          {isCurrent
                            ? isMain
                              ? "No ads · Playing now"
                              : "Playing now"
                            : isMain
                              ? "No ads · Recommended"
                              : "Alternative server"}
                        </p>
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#3B5599]/80 bg-[#131E3E] px-4 py-1.5 text-xs font-semibold text-white">
                        Current
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          onSelectServer(index);
                          setPickerOpen(false);
                        }}
                        className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#2F6BFF] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_0_16px_rgba(47,107,255,0.35)] transition hover:bg-[#3B78FF] disabled:opacity-50 cursor-pointer"
                      >
                        Switch
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="mt-4 flex items-center justify-between gap-3 pt-0.5">
              <button
                type="button"
                onClick={handleSeeAll}
                className="text-xs font-medium text-[#5B9BFF] transition hover:text-[#8BB8FF] cursor-pointer"
              >
                See all {usableServers.length} servers
              </button>

              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-xl border border-[#2D4073] bg-transparent px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
