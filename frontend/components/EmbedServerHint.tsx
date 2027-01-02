"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";

const CONTROLS_AUTO_HIDE_MS = 3500;

interface EmbedServerHintProps {
  servers: readonly string[];
  mainServerCount?: number;
  selectedServer: number;
  deadServerIndices?: readonly number[];
  onSelectServer: (index: number) => void;
  onReload?: () => void;
  resumeLabel?: string | null;
  disabled?: boolean;
  embedKey?: string;
  isCam?: boolean;
  /** True once the active iframe confirms playback (gates the BingeAPI quality tip). */
  playbackConfirmed?: boolean;
  /** Shows the switch-server prompt when automatic failover couldn't confirm a stream. */
  showSwitchServerTip?: boolean;
  /** Optional custom handler for "See all servers" (falls back to scrolling #embed-server-picker). */
  onSeeAll?: () => void;
}

export default function EmbedServerHint({
  servers,
  mainServerCount = 0,
  selectedServer,
  deadServerIndices = [],
  onSelectServer,
  onReload,
  resumeLabel = null,
  disabled = false,
  embedKey,
  isCam = false,
  playbackConfirmed = true,
  showSwitchServerTip = false,
  onSeeAll,
}: EmbedServerHintProps) {
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const serverBtnRef = useRef<HTMLButtonElement | null>(null);
  const camTooltipRef = useRef<HTMLDivElement | null>(null);
  const controlsHoveredRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [playerWidth, setPlayerWidth] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const controlsKey = `${selectedServer}:${pickerOpen}`;
  const [hiddenControlsKey, setHiddenControlsKey] = useState<string | null>(null);
  const controlsVisible = pickerOpen || hiddenControlsKey !== controlsKey;
  const [showButtonCallout, setShowButtonCallout] = useState(false);
  const [calloutDismissed, setCalloutDismissed] = useState(false);
  const [camTooltipDismissed, setCamTooltipDismissed] = useState(false);
  const [camArrowLeft, setCamArrowLeft] = useState<number | null>(null);
  const [showBingeGuide, setShowBingeGuide] = useState(false);
  const [bingeGuideDismissed, setBingeGuideDismissed] = useState(false);
  const vidProKey = `${selectedServer}:${embedKey ?? ""}`;
  const [vidProStartedKey, setVidProStartedKey] = useState<string | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHideControls = useCallback(() => {
    clearHideTimer();
    if (controlsHoveredRef.current || pickerOpen) return;
    hideTimerRef.current = setTimeout(() => {
      if (!controlsHoveredRef.current) {
        setHiddenControlsKey(controlsKey);
      }
    }, CONTROLS_AUTO_HIDE_MS);
  }, [clearHideTimer, pickerOpen, controlsKey]);

  const revealControls = useCallback(() => {
    setHiddenControlsKey(null);
    scheduleHideControls();
  }, [scheduleHideControls]);

  // Show controls on cursor movement / interaction, then auto-hide after idle
  useEffect(() => {
    if (pickerOpen) {
      clearHideTimer();
      return;
    }

    scheduleHideControls();

    const parent = anchorRef.current?.parentElement;
    const onActivity = () => revealControls();

    window.addEventListener("mousemove", onActivity, { passive: true });
    window.addEventListener("pointermove", onActivity, { passive: true });
    window.addEventListener("touchstart", onActivity, { passive: true });
    parent?.addEventListener("mousemove", onActivity, { passive: true });
    parent?.addEventListener("pointermove", onActivity, { passive: true });
    parent?.addEventListener("touchstart", onActivity, { passive: true });

    return () => {
      clearHideTimer();
      window.removeEventListener("mousemove", onActivity);
      window.removeEventListener("pointermove", onActivity);
      window.removeEventListener("touchstart", onActivity);
      parent?.removeEventListener("mousemove", onActivity);
      parent?.removeEventListener("pointermove", onActivity);
      parent?.removeEventListener("touchstart", onActivity);
    };
  }, [pickerOpen, selectedServer, scheduleHideControls, revealControls, clearHideTimer]);

  const isBingeApi =
    (servers[selectedServer] ?? "").trim().toLowerCase() === "bingeapi";
  const isVidPro =
    (servers[selectedServer] ?? "").trim().toLowerCase() === "vidpro";
  const vidProStarted = isVidPro && vidProStartedKey === vidProKey;

  // Reset and track VidPro playback start so the play reminder stays visible
  // until the user clicks Play on VidPro.
  useEffect(() => {
    if (!isVidPro) return;

    const onMessage = (ev: MessageEvent) => {
      let payload: unknown = ev.data;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          return;
        }
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) return;
      const msg = payload as {
        type?: unknown;
        data?: { event?: unknown; currentTime?: unknown; time?: unknown };
      };
      if (msg.type !== "PLAYER_EVENT" || !msg.data || typeof msg.data !== "object") return;
      const eventName =
        typeof msg.data.event === "string" ? msg.data.event.toLowerCase() : "";
      const rawTime =
        msg.data.currentTime !== undefined ? msg.data.currentTime : msg.data.time;
      const seconds =
        typeof rawTime === "number" && Number.isFinite(rawTime) ? rawTime : null;
      if (
        eventName === "play" ||
        eventName === "playing" ||
        (eventName === "timeupdate" && seconds !== null && seconds > 0)
      ) {
        setVidProStartedKey(vidProKey);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [isVidPro, vidProKey]);

  // Track the player container width so the BingeAPI arrow scales with the player
  useEffect(() => {
    const parent = anchorRef.current?.parentElement;
    if (!parent) return;

    const updateWidth = () => {
      const next = Math.round(parent.getBoundingClientRect().width);
      if (next > 0) setPlayerWidth(next);
    };

    updateWidth();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateWidth);
      return () => window.removeEventListener("resize", updateWidth);
    }

    const observer = new ResizeObserver((entries) => {
      const width = Math.round(entries[0]?.contentRect.width ?? 0);
      if (width > 0) setPlayerWidth(width);
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [isBingeApi]);

  const usableServers = useMemo(() => {
    const deadSet = new Set(deadServerIndices);
    const live = servers
      .map((name, index) => ({ name, index }))
      .filter(({ index }) => !deadSet.has(index));
    return live.length > 0
      ? live
      : servers.map((name, index) => ({ name, index }));
  }, [servers, deadServerIndices]);

  // Show a glowing guide over BingeAPI's built-in server & resolution icon only
  // once playback is confirmed (never over a "No streaming sources available" screen).
  useEffect(() => {
    if (!isBingeApi || !playbackConfirmed || pickerOpen || bingeGuideDismissed) {
      return;
    }

    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const showTimer = setTimeout(() => {
      setShowBingeGuide(true);
      hideTimer = setTimeout(() => {
        setShowBingeGuide(false);
      }, 12_000);
    }, 2_000);

    return () => {
      clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
      setShowBingeGuide(false);
    };
  }, [isBingeApi, playbackConfirmed, pickerOpen, bingeGuideDismissed, selectedServer]);

  const shouldPromptServerSwitch = isCam || showSwitchServerTip;

  // Periodically pop up the helper callout next to the Switch Server button
  useEffect(() => {
    if (pickerOpen || calloutDismissed || (shouldPromptServerSwitch && !camTooltipDismissed)) return;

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

    const initialDelay = isBingeApi
      ? 16_000 + Math.floor(Math.random() * 4_000)
      : 5_000 + Math.floor(Math.random() * 4_000);
    scheduleShow(initialDelay);

    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      if (nextTimer) clearTimeout(nextTimer);
    };
  }, [pickerOpen, calloutDismissed, selectedServer, isBingeApi, shouldPromptServerSwitch, camTooltipDismissed]);

  const showCamTooltip = shouldPromptServerSwitch && !pickerOpen && !camTooltipDismissed;

  // Align the CAM tooltip upward arrow directly beneath the Switch Server button
  useEffect(() => {
    if (!showCamTooltip) return;
    const alignArrow = () => {
      const btn = serverBtnRef.current;
      const tip = camTooltipRef.current;
      if (!btn || !tip) return;
      const btnRect = btn.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      if (tipRect.width <= 0) return;
      const rawLeft = btnRect.left + btnRect.width / 2 - tipRect.left;
      const clamped = Math.max(16, Math.min(tipRect.width - 16, Math.round(rawLeft)));
      setCamArrowLeft(clamped);
    };
    const rafId = window.requestAnimationFrame(alignArrow);
    window.addEventListener("resize", alignArrow);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", alignArrow);
    };
  }, [showCamTooltip, playerWidth, selectedServer, resumeLabel]);

  if (usableServers.length === 0) return null;

  const featuredServers = usableServers.slice(0, Math.max(3, mainServerCount));

  // Scale the BingeAPI tooltip + arrow position linearly with the player width
  const effectivePlayerWidth = playerWidth > 0 ? playerWidth : 430;
  const isCompactPlayer = effectivePlayerWidth < 640;
  const bingeTooltipWidth = isCompactPlayer ? 220 : 255;
  const bingeArrowHalf = isCompactPlayer ? 8 : 9;
  const bingeArrowCenterFromRight = Math.min(
    240,
    Math.max(92, Math.round(60 + effectivePlayerWidth * 0.104)),
  );
  const bingeTooltipRight = Math.max(
    isCompactPlayer ? 8 : 12,
    Math.min(
      Math.max(8, effectivePlayerWidth - bingeTooltipWidth - 8),
      Math.round(bingeArrowCenterFromRight - bingeTooltipWidth * 0.5),
    ),
  );
  const bingeArrowRightInTooltip = Math.min(
    bingeTooltipWidth - 22,
    Math.max(
      14,
      bingeArrowCenterFromRight - bingeTooltipRight - bingeArrowHalf,
    ),
  );
  const bingeTooltipBottom = Math.min(
    84,
    Math.max(50, Math.round(48 + effectivePlayerWidth * 0.022)),
  );

  const handleSeeAll = () => {
    setPickerOpen(false);
    if (onSeeAll) {
      onSeeAll();
      return;
    }
    const el = document.getElementById("embed-server-picker");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const isBarVisible =
    controlsVisible || showCamTooltip || (showButtonCallout && !calloutDismissed);

  return (
    <>
      <span ref={anchorRef} className="hidden" aria-hidden="true" />
      {/* Invisible upper-middle hover zone so cursor movement over cross-origin iframes wakes the bar */}
      {!pickerOpen && !isBarVisible && (
        <div
          aria-hidden="true"
          onMouseEnter={revealControls}
          onPointerMove={revealControls}
          onTouchStart={revealControls}
          className="pointer-events-auto absolute left-1/2 top-0 z-20 h-12 w-[min(86%,380px)] -translate-x-1/2 bg-transparent sm:h-14"
        />
      )}

      {/* Upper-middle auto-hiding floating dock: ArvlFlix logo + Reload + Switch Server */}
      {!pickerOpen && (
        <div
          className={`pointer-events-none absolute left-1/2 top-2 z-20 flex max-w-[calc(100%-0.75rem)] -translate-x-1/2 flex-col items-center gap-2 transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[opacity,visibility] motion-reduce:transform-none sm:top-3 ${
            isBarVisible
              ? "visible translate-y-0 scale-100 opacity-100"
              : "invisible -translate-y-2 scale-[0.97] opacity-0"
          }`}
        >
          <div
            onMouseEnter={() => {
              controlsHoveredRef.current = true;
              clearHideTimer();
              setHiddenControlsKey(null);
            }}
            onMouseLeave={() => {
              controlsHoveredRef.current = false;
              scheduleHideControls();
            }}
            onFocus={() => {
              controlsHoveredRef.current = true;
              clearHideTimer();
              setHiddenControlsKey(null);
            }}
            onBlur={() => {
              controlsHoveredRef.current = false;
              scheduleHideControls();
            }}
            className={`${
              isBarVisible ? "pointer-events-auto" : "pointer-events-none"
            } inline-flex max-w-full items-center gap-1 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#070E24]/92 p-1 shadow-[0_14px_34px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:gap-1.5`}
          >
            {/* ArvlFlix brand lockup */}
            <div className="flex shrink-0 items-center gap-1.5 pl-1.5 pr-1 select-none sm:pl-2 sm:pr-1.5">
              <Image
                src={logoMark}
                alt="ArvlFlix"
                width={18}
                height={18}
                className="h-3.5 w-3.5 shrink-0 object-contain sm:h-4 sm:w-4"
              />
              <span className="font-[family-name:var(--font-poppins)] text-[11px] font-bold tracking-tight sm:text-xs">
                <span className="text-white">Arvl</span>
                <span className="bg-gradient-to-r from-[#4F8BFF] to-[#7BA6FF] bg-clip-text text-transparent">
                  Flix
                </span>
              </span>
            </div>

            <span
              aria-hidden="true"
              className="h-4 w-px shrink-0 bg-gradient-to-b from-transparent via-white/20 to-transparent sm:h-5"
            />

            <div className="flex items-center gap-1">
              {onReload && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setShowButtonCallout(false);
                    onReload();
                  }}
                  title={
                    resumeLabel
                      ? `Reload player & resume at ${resumeLabel}`
                      : "Reload player"
                  }
                  aria-label={
                    resumeLabel
                      ? `Reload player and resume at ${resumeLabel}`
                      : "Reload player"
                  }
                  className="group inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[var(--arvl-radius-sm)] border border-white/[0.08] bg-white/[0.05] px-2 py-1 text-[10.5px] font-semibold text-slate-100 transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-emerald-400/35 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/[0.11] [@media(hover:hover)_and_(pointer:fine)]:hover:text-white active:scale-[0.97] active:bg-white/[0.14] motion-reduce:transition-colors motion-reduce:active:scale-100 disabled:opacity-50 cursor-pointer sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-xs"
                >
                  <svg
                    className="h-3 w-3 shrink-0 text-emerald-300 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:group-hover:rotate-45 motion-reduce:transition-none motion-reduce:group-hover:rotate-0 sm:h-3.5 sm:w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
                    <path d="M21 3v5h-5" />
                  </svg>
                  <span>Reload</span>
                  {resumeLabel && (
                    <span className="hidden rounded-[var(--arvl-radius-tag)] bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-emerald-300 sm:inline">
                      {resumeLabel}
                    </span>
                  )}
                </button>
              )}

              <button
                ref={serverBtnRef}
                type="button"
                onClick={() => {
                  setShowButtonCallout(false);
                  setCamTooltipDismissed(true);
                  setPickerOpen(true);
                }}
                title="Switch server"
                className="group inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[var(--arvl-radius-sm)] border border-[#4F8BFF]/40 bg-[#14275E]/90 px-2.5 py-1 text-[10.5px] font-semibold text-[#EAF1FF] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-transparent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#3568FF] [@media(hover:hover)_and_(pointer:fine)]:hover:text-white [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[0_6px_18px_rgba(53,104,255,0.45)] active:scale-[0.97] active:bg-[#2A56DB] motion-reduce:transition-colors motion-reduce:active:scale-100 cursor-pointer sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <svg
                  className="h-3 w-3 shrink-0 text-[#82B0FF] transition-colors duration-150 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-white sm:h-3.5 sm:w-3.5"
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
                <svg
                  className="hidden h-3 w-3 shrink-0 text-[#82B0FF]/80 transition-colors duration-150 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-white/90 sm:block"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </div>
          </div>

          {showCamTooltip && (
            <div
              ref={camTooltipRef}
              role="status"
              aria-live="polite"
              className="pointer-events-auto relative flex items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0E1630]/95 px-2.5 py-1.5 text-left shadow-[0_10px_24px_rgba(0,0,0,0.7)] backdrop-blur-md animate-[fadeIn_200ms_ease-out] sm:px-3 sm:py-1.5"
            >
              {/* Upward-pointing arrow directed at the Switch Server button */}
              <span
                aria-hidden="true"
                style={
                  camArrowLeft !== null
                    ? { left: `${camArrowLeft}px` }
                    : { right: "44px" }
                }
                className={`pointer-events-none absolute -top-[5px] h-2.5 w-2.5 rotate-45 border-l-[1.7px] border-t-[1.7px] border-[var(--arvl-outline-color)] bg-[#0E1630] ${
                  camArrowLeft !== null ? "-translate-x-1/2" : ""
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  setCamTooltipDismissed(true);
                  setShowButtonCallout(false);
                  setPickerOpen(true);
                }}
                className="flex items-center gap-1.5 text-left cursor-pointer"
              >
                <span className="text-[10.5px] leading-snug text-slate-200 sm:text-[11.5px]">
                  No video showing or no stream?{" "}
                  <strong className="font-semibold text-[#7CA8FF] underline decoration-[#7CA8FF]/50 underline-offset-2">
                    Click here to switch servers.
                  </strong>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCamTooltipDismissed(true)}
                aria-label="Dismiss tip"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer sm:h-5 sm:w-5"
              >
                <svg
                  className="h-2.5 w-2.5 sm:h-3 sm:w-3"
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
            </div>
          )}

          {!showCamTooltip && showButtonCallout && !calloutDismissed && (
            <div className="pointer-events-auto relative flex items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0E1630]/95 px-2 py-1 text-left shadow-[0_10px_24px_rgba(0,0,0,0.65)] backdrop-blur-md animate-[fadeIn_200ms_ease-out] sm:px-2.5 sm:py-1.5">
              {/* Upward-pointing caret aimed at the centered controls */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-[4px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-l-[1.7px] border-t-[1.7px] border-[var(--arvl-outline-color)] bg-[#0E1630]"
              />
              <button
                type="button"
                onClick={() => {
                  setShowButtonCallout(false);
                  setPickerOpen(true);
                }}
                className="flex items-center gap-1.5 text-left cursor-pointer"
              >
                <span className="text-[10px] leading-tight text-slate-200 sm:text-[11px]">
                  Can&apos;t play the video? Feeling stuck? Laggy?{" "}
                  <strong className="font-semibold text-[#7CA8FF] underline decoration-[#7CA8FF]/50 underline-offset-2">
                    Click here
                  </strong>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCalloutDismissed(true);
                  setShowButtonCallout(false);
                }}
                aria-label="Dismiss tip"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer sm:h-5 sm:w-5"
              >
                <svg
                  className="h-2.5 w-2.5 sm:h-3 sm:w-3"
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
            </div>
          )}
        </div>
      )}

      {/* BingeAPI built-in server & resolution instruction tooltip */}
      {isBingeApi && playbackConfirmed && !pickerOpen && showBingeGuide && !bingeGuideDismissed && (
        <div
          role="status"
          aria-live="polite"
          style={{
            bottom: `${bingeTooltipBottom}px`,
            right: `${bingeTooltipRight}px`,
            width: `${bingeTooltipWidth}px`,
          }}
          className="pointer-events-auto absolute z-20 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0E1630]/95 px-2.5 py-2 text-left shadow-[0_14px_36px_rgba(0,0,0,0.75)] backdrop-blur-md animate-[fadeIn_200ms_ease-out] sm:px-3 sm:py-2"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#7CA8FF] sm:text-[10px]">
              Server &amp; Quality
            </p>
            <button
              type="button"
              onClick={() => {
                setBingeGuideDismissed(true);
                setShowBingeGuide(false);
              }}
              aria-label="Dismiss server and quality tip"
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <svg
                className="h-2.5 w-2.5 sm:h-3 sm:w-3"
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
          </div>
          <p className="mt-1 text-[10.5px] leading-snug text-slate-200 sm:text-xs">
            Tap{" "}
            <span
              aria-label="server"
              className="mx-0.5 inline-flex items-center justify-center rounded border border-[#4F8BFF]/80 bg-[#2F6BFF]/25 px-1 py-0.5 align-middle text-[#9CC0FF] shadow-[0_0_10px_rgba(47,107,255,0.65)]"
            >
              <svg
                className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
                <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
                <line x1="6" x2="6.01" y1="6" y2="6" />
                <line x1="6" x2="6.01" y1="18" y2="18" />
              </svg>
            </span>{" "}
            below to change server or{" "}
            <strong className="font-semibold text-[#7CA8FF]">HD / 4K</strong>.
          </p>

          {/* Downward arrow dynamically aligned with the player's server icon */}
          <span
            aria-hidden="true"
            style={{ right: `${bingeArrowRightInTooltip}px` }}
            className="pointer-events-none absolute -bottom-5 flex items-center justify-center text-[#5B9BFF] drop-shadow-[0_0_8px_rgba(47,107,255,0.9)] animate-bounce"
          >
            <svg
              className="h-4 w-4 sm:h-[18px] sm:w-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 5v14" />
              <path d="m18 13-6 6-6-6" />
            </svg>
          </span>
        </div>
      )}

      {/* "Not playing right?" server-picker modal */}
      {pickerOpen && (
        <div
          role="dialog"
          aria-label="Not playing right? Switch embed server"
          className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/60 p-2 backdrop-blur-sm sm:p-4"
        >
          <div className="my-auto w-full max-w-[330px] rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0F1733]/95 p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] sm:max-w-[370px] sm:p-4">
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold tracking-tight text-white sm:text-sm">
                  Not playing right?
                </h2>
                <p className="mt-0.5 text-[10px] leading-snug text-slate-300/90 sm:text-xs">
                  Try these servers one by one.
                  {mainServerCount === 1
                    ? " We start you off with the ad-free one."
                    : mainServerCount > 1
                      ? " We start you off with the ad-free ones."
                      : " Pick the one that plays best for you."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close pop-up"
                title="Close"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white cursor-pointer sm:h-7 sm:w-7"
              >
                <svg
                  className="h-3.5 w-3.5"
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
            <div className="mt-2 space-y-1.5 sm:mt-3 sm:space-y-2">
              {featuredServers.map(({ name: serverName, index }) => {
                const isMain = index < mainServerCount;
                const isCurrent = selectedServer === index;
                const initial = serverName.trim().charAt(0).toUpperCase() || "S";

                return (
                  <div
                    key={serverName}
                    className={`flex items-center justify-between gap-2 rounded-[var(--arvl-radius-md)] border-[1.7px] px-2 py-1.5 transition sm:gap-2.5 sm:px-3 sm:py-2 ${
                      isMain
                        ? "border-emerald-500/35 bg-emerald-950/35"
                        : isCurrent
                          ? "border-transparent bg-[#3568FF]/20"
                          : "border-[var(--arvl-outline-color)] bg-[#131D3D]/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--arvl-radius-xs)] bg-[#1A2C63] text-[11px] font-bold text-white sm:h-7 sm:w-7 sm:text-xs"
                      >
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold leading-tight text-white sm:text-[13px]">
                          {serverName}
                        </p>
                        <p
                          className={`text-[10px] font-medium leading-tight sm:text-[11px] ${
                            isMain
                              ? "text-emerald-400"
                              : isCurrent
                                ? "text-[#84A9FF]"
                                : "text-slate-400"
                          }`}
                        >
                          {isCurrent
                            ? isMain
                              ? "Main server · Playing now"
                              : "Alternative (has ads) · Playing now"
                            : isMain
                              ? "Main server · Recommended"
                              : "Alternative server (has ads)"}
                        </p>
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="inline-flex shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-2.5 py-1 text-[10.5px] font-semibold text-white sm:px-3 sm:text-xs">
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
                        className="inline-flex shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-2.5 py-1 text-[10.5px] font-semibold text-white transition hover:bg-[#4778FF] disabled:opacity-50 cursor-pointer sm:px-3 sm:text-xs"
                      >
                        Switch
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="mt-2 flex items-center justify-between gap-2 sm:mt-3">
              <button
                type="button"
                onClick={handleSeeAll}
                className="text-[10.5px] font-medium text-[#5B9BFF] transition hover:text-[#8BB8FF] cursor-pointer sm:text-xs"
              >
                See all {usableServers.length} servers
              </button>

              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-transparent px-2.5 py-1 text-[10.5px] font-semibold text-slate-200 transition hover:bg-white/[0.06] hover:text-white cursor-pointer sm:px-3 sm:py-1.5 sm:text-xs"
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      )}

      {isVidPro && !vidProStarted && !pickerOpen && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-3 bottom-[4.75rem] z-20 flex flex-col items-start gap-1 animate-bounce sm:left-4 sm:bottom-[5.25rem]"
        >
          <div className="whitespace-nowrap rounded-[var(--arvl-radius-sm)] border-[1.7px] border-blue-400/80 bg-[#0A1226]/95 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_10px_26px_rgba(0,0,0,0.55),0_0_18px_rgba(59,130,246,0.45)] sm:text-[13px]">
            Click Play to start
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 28"
            fill="none"
            className="ml-3.5 h-6 w-5 text-blue-400 drop-shadow-[0_2px_8px_rgba(59,130,246,0.75)]"
          >
            <path
              d="M12 2V22M12 22L5 15M12 22L19 15"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </>
  );
}
