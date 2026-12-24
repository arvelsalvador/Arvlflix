"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Hls from "hls.js";
import EmbedServerHint from "@/components/EmbedServerHint";
import type {
  SportplusEmbedStream,
  SportplusFixture,
  SportplusHighlightItem,
} from "@/lib/sportplus";
import { TeamCrest } from "./MatchupCards";
import {
  BroadcastSignalIcon,
  PlaySignalIcon,
  SportCategoryIcon,
  TrophyIcon,
} from "./SportIcons";
import {
  formatCountdown,
  getFixtureDisplayTitle,
  getTeamAccentHex,
  hexToRgba,
  isHeadToHeadFixture,
  isHlsStream,
  isSdStream,
} from "./sportsUtils";
import { useSportsStreamFailover } from "./useSportsStreamFailover";

const HLS_START_TIMEOUT_MS = 15_000;
const EMBED_OVERLAY_HIDE_MS = 8_000;

function toProxiedHlsUrl(url: string): string {
  if (url.startsWith("/api/sports/hls")) return url;
  return `/api/sports/hls?url=${encodeURIComponent(url)}`;
}

export function HlsVideoPlayer({
  src,
  title,
  onRetry,
  onFailure,
}: {
  src: string;
  title: string;
  onRetry: () => void;
  onFailure?: (reason: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onFailureRef = useRef(onFailure);
  useEffect(() => {
    onFailureRef.current = onFailure;
  }, [onFailure]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutedAutoplay, setMutedAutoplay] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const proxiedSrc = toProxiedHlsUrl(src);
    let hls: Hls | null = null;
    let cancelled = false;
    let failed = false;

    const attemptPlay = () => {
      video.play().catch((err: unknown) => {
        if (cancelled || failed) return;
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" && !video.muted) {
          video.muted = true;
          setMutedAutoplay(true);
          video.play().catch(() => {});
        }
      });
    };

    const clearWatchdog = () => {
      if (watchdog) {
        clearTimeout(watchdog);
        watchdog = null;
      }
    };

    const fail = (reason: string) => {
      if (cancelled || failed) return;
      failed = true;
      clearWatchdog();
      if (hls) {
        hls.destroy();
        hls = null;
      }
      setLoading(false);
      setErrorMsg(reason);
      onFailureRef.current?.(reason);
    };

    const onReady = () => {
      if (cancelled || failed) return;
      clearWatchdog();
      setLoading(false);
    };

    const onVideoError = () => {
      fail("HLS stream failed to load or is offline.");
    };

    let watchdog: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      fail("HLS stream timed out waiting for playback.");
    }, HLS_START_TIMEOUT_MS);

    video.addEventListener("canplay", onReady);
    video.addEventListener("playing", onReady);
    video.addEventListener("error", onVideoError);

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = proxiedSrc;
      attemptPlay();
    } else if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        manifestLoadingTimeOut: 10_000,
        manifestLoadingMaxRetry: 1,
        levelLoadingTimeOut: 10_000,
        levelLoadingMaxRetry: 1,
        fragLoadingTimeOut: 10_000,
        fragLoadingMaxRetry: 1,
      });
      hls.loadSource(proxiedSrc);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!cancelled && !failed) {
          attemptPlay();
        }
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          fail(
            data.response?.code
              ? `Stream returned HTTP ${data.response.code}.`
              : "This public IPTV stream is offline or geo-restricted."
          );
        }
      });
    } else {
      queueMicrotask(() => {
        fail("Your browser does not support HLS (.m3u8) playback.");
      });
    }

    return () => {
      cancelled = true;
      clearWatchdog();
      video.removeEventListener("canplay", onReady);
      video.removeEventListener("playing", onReady);
      video.removeEventListener("error", onVideoError);
      if (hls) hls.destroy();
      video.removeAttribute("src");
      video.load();
    };
  }, [src]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-black">
      <video
        ref={videoRef}
        controls
        playsInline
        autoPlay
        aria-label={title}
        onVolumeChange={() => {
          if (videoRef.current && !videoRef.current.muted) {
            setMutedAutoplay(false);
          }
        }}
        className="size-full bg-black object-contain"
      />
      {mutedAutoplay && !errorMsg && (
        <button
          type="button"
          onClick={() => {
            const v = videoRef.current;
            if (!v) return;
            v.muted = false;
            setMutedAutoplay(false);
            v.play().catch(() => {});
          }}
          className="absolute right-4 bottom-16 z-20 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-black/75 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-black/90"
        >
          Tap to Unmute
        </button>
      )}
      {loading && !errorMsg && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/55"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 backdrop-blur-sm">
            <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
            Connecting Ad-Free HLS stream...
          </span>
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/88 p-6 text-center"
        >
          <BroadcastSignalIcon className="size-8 text-rose-400" />
          <p className="mt-2.5 text-sm font-bold text-white">
            Stream Unavailable
          </p>
          <p className="mt-1.5 max-w-md text-xs text-slate-300">{errorMsg}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 min-h-[40px] cursor-pointer rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#4778FF]"
          >
            Retry Connection
          </button>
        </div>
      )}
    </div>
  );
}

export function EmbedIframePlayer({
  src,
  title,
  onFailure,
  children,
}: {
  src: string;
  title: string;
  onFailure?: (reason: string) => void;
  children?: ReactNode;
}) {
  const onFailureRef = useRef(onFailure);
  useEffect(() => {
    onFailureRef.current = onFailure;
  }, [onFailure]);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [overlayDismissedSrc, setOverlayDismissedSrc] = useState<string | null>(null);
  const loaded = loadedSrc === src;
  const showLoadingOverlay = !loaded && overlayDismissedSrc !== src;

  // Dismiss the "Connecting..." pill after a few seconds so slow third-party
  // embeds aren't aborted mid-load and users can interact with the iframe.
  useEffect(() => {
    if (loaded) return;
    const timer = setTimeout(() => {
      setOverlayDismissedSrc(src);
    }, EMBED_OVERLAY_HIDE_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [src, loaded]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-black">
      <iframe
        src={src}
        title={title}
        className="size-full border-0"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
        referrerPolicy="origin"
        onLoad={() => setLoadedSrc(src)}
        onError={() => onFailureRef.current?.("Embed player failed to load.")}
      />
      {showLoadingOverlay && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/70"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#4F8BFF]/40 bg-[#2F6BFF]/20 px-4 py-2 text-xs font-semibold text-[#C6DCFF] backdrop-blur-sm">
            <span className="size-2 animate-pulse rounded-full bg-[#4F8BFF]" />
            Connecting to broadcast server...
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

interface FixturePlayerModalProps {
  fixture: SportplusFixture;
  otherLiveFixtures: SportplusFixture[];
  preferSd: boolean;
  nowMs: number;
  onToggleSdFirst: () => void;
  onSwitchFixture: (fixture: SportplusFixture) => void;
  onClose: () => void;
}

export function FixturePlayerModal({
  fixture,
  otherLiveFixtures,
  preferSd,
  nowMs,
  onToggleSdFirst,
  onSwitchFixture,
  onClose,
}: FixturePlayerModalProps) {
  const selectionKey = `${fixture.id}:${preferSd ? "sd" : "hd"}`;
  const [playerEngine, setPlayerEngine] = useState<"jw" | "clappr">("jw");
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  // Dialog focus management + Escape handler + scroll lock
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [onClose]);

  const sortedMirrors = useMemo(() => {
    const raw = fixture.embed_streams ?? [];
    if (!preferSd) return raw;
    const sd: SportplusEmbedStream[] = [];
    const hd: SportplusEmbedStream[] = [];
    for (const m of raw) {
      if (isSdStream(m)) sd.push(m);
      else hd.push(m);
    }
    return [...sd, ...hd];
  }, [fixture, preferSd]);

  const {
    activeIndex: activeMirrorIndex,
    failedIndices,
    notice: failoverNotice,
    reloadNonce,
    allFailed,
    reportFailure,
    selectMirror: setActiveMirrorIndex,
    reloadCurrent,
    retryAll,
  } = useSportsStreamFailover(sortedMirrors, selectionKey, fixture.is_live);

  const failedSet = useMemo(() => new Set(failedIndices), [failedIndices]);

  const hasSdMirror = useMemo(
    () => (fixture.embed_streams ?? []).some(isSdStream),
    [fixture]
  );

  const currentMirror = sortedMirrors[activeMirrorIndex] ?? sortedMirrors[0];
  const currentIsHls = isHlsStream(currentMirror);
  const iframeSrc = currentMirror
    ? currentIsHls
      ? currentMirror.url
      : playerEngine === "clappr"
        ? `${currentMirror.url.split("#")[0]}#player=clappr`
        : currentMirror.url
    : null;

  const headToHead = isHeadToHeadFixture(fixture);
  const homeHex = getTeamAccentHex(
    fixture.home.name,
    fixture.home.color,
    fixture.home_color
  );
  const awayHex = getTeamAccentHex(
    fixture.away.name,
    fixture.away.color,
    fixture.away_color
  );
  const displayTitle = getFixtureDisplayTitle(fixture);
  const sportLabel = fixture.sport_name || "Sports";
  const tourneyLabel = fixture.tournament_name || sportLabel;
  const switchableLive = otherLiveFixtures
    .filter((f) => f.id !== fixture.id)
    .slice(0, 8);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="animate-arvl-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 backdrop-blur-md sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sports-player-modal-title"
        className="animate-arvl-popover-in relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#060e22] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Team-Color Split Accent */}
        <div
          className="h-[3px] w-full shrink-0"
          style={{
            background: headToHead
              ? `linear-gradient(90deg, ${homeHex} 0%, ${homeHex} 48%, rgba(255,255,255,0.35) 50%, ${awayHex} 52%, ${awayHex} 100%)`
              : "linear-gradient(90deg, #e11d48, #2f6bff)",
          }}
          aria-hidden="true"
        />

        {/* Broadcast Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b-[1.7px] border-[var(--arvl-outline-color)] bg-[#071127]/95 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            {headToHead && (
              <div className="hidden -space-x-2 sm:flex">
                <TeamCrest
                  team={fixture.home}
                  fallbackColor={fixture.home_color}
                  size="sm"
                />
                <TeamCrest
                  team={fixture.away}
                  fallbackColor={fixture.away_color}
                  size="sm"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold tracking-wider text-slate-200 uppercase">
                  <SportCategoryIcon
                    sport={sportLabel}
                    className="size-3 text-[#6BA0FF]"
                  />
                  <span>{tourneyLabel}</span>
                </span>
                {fixture.is_live ? (
                  <span className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#f43f5e] px-2.5 py-1 text-[11px] font-bold leading-none text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]">
                    <span className="size-1.5 animate-pulse motion-reduce:animate-none rounded-full bg-white" />
                    Live
                  </span>
                ) : (
                  <span className="rounded-md border border-[#4F8BFF]/35 bg-[#2F6BFF]/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#9ABFFF] uppercase">
                    Upcoming
                  </span>
                )}
              </div>
              <h2
                id="sports-player-modal-title"
                className="mt-1 truncate font-[family-name:var(--font-rank)] text-xl font-extrabold tracking-wide text-white uppercase sm:text-2xl"
              >
                {displayTitle}
              </h2>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close live player"
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.06] px-3 text-xs font-semibold text-slate-200 transition hover:border-transparent hover:bg-[#3568FF] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <svg
              className="size-4"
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
            <span className="hidden sm:inline">Close</span>
          </button>
        </div>

        {/* Scrollable Theater Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {!fixture.is_live ? (
            <div
              className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#071128] p-6 text-center"
              style={
                headToHead
                  ? {
                      backgroundImage: `radial-gradient(circle at 20% 50%, ${hexToRgba(homeHex, 0.28)}, transparent 55%), radial-gradient(circle at 80% 50%, ${hexToRgba(awayHex, 0.28)}, transparent 55%)`,
                    }
                  : undefined
              }
            >
              {headToHead && (
                <div className="mb-5 flex items-center gap-5 sm:gap-8">
                  <TeamCrest
                    team={fixture.home}
                    fallbackColor={fixture.home_color}
                    size="lg"
                  />
                  <span className="font-[family-name:var(--font-rank)] text-2xl font-extrabold tracking-widest text-slate-300">
                    VS
                  </span>
                  <TeamCrest
                    team={fixture.away}
                    fallbackColor={fixture.away_color}
                    size="lg"
                  />
                </div>
              )}

              <span className="inline-flex items-center gap-2 rounded-full border border-[#4F8BFF]/40 bg-[#2F6BFF]/20 px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#9ABFFF] uppercase">
                <span className="size-1.5 rounded-full bg-[#4F8BFF]" />
                Scheduled Broadcast
              </span>
              <h3 className="mt-3 font-[family-name:var(--font-rank)] text-3xl font-extrabold tracking-wide text-white uppercase sm:text-4xl">
                {formatCountdown(Date.parse(fixture.start) - nowMs)}
              </h3>
              <p className="mt-2 max-w-md text-xs text-slate-300 sm:text-sm">
                Tip-off / Kick-off:{" "}
                <span className="font-semibold text-white">
                  {new Date(fixture.start).toLocaleString([], {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                . Live mirrors unlock automatically when the broadcast begins.
              </p>
            </div>
          ) : iframeSrc ? (
            <>
              {allFailed ? (
                <div
                  role="alert"
                  className="flex aspect-video w-full flex-col items-center justify-center rounded-[var(--arvl-radius-md)] border-[1.7px] border-rose-500/30 bg-[#08132b]/95 p-6 text-center"
                >
                  <BroadcastSignalIcon className="size-9 text-rose-400" />
                  <p className="mt-3 text-base font-bold text-white">
                    All Broadcast Mirrors Unavailable
                  </p>
                  <p className="mt-1.5 max-w-md text-xs text-slate-300 sm:text-sm">
                    Every stream source for this match timed out, is offline, or blocked embedding. Try retrying or opening the feed in a new tab.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={retryAll}
                      className="min-h-[40px] cursor-pointer rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#4778FF]"
                    >
                      Retry All Mirrors
                    </button>
                    {!currentIsHls && (
                      <a
                        href={iframeSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.06] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                      >
                        Open in New Tab &#8599;
                      </a>
                    )}
                  </div>
                </div>
              ) : currentIsHls ? (
                <HlsVideoPlayer
                  key={`${iframeSrc}::${reloadNonce}`}
                  src={iframeSrc}
                  title={`${displayTitle} — ${currentMirror?.label || "IPTV HLS"}`}
                  onRetry={reloadCurrent}
                  onFailure={(reason) => reportFailure(activeMirrorIndex, reason)}
                />
              ) : (
                <EmbedIframePlayer
                  key={`${iframeSrc}::${reloadNonce}`}
                  src={iframeSrc}
                  title={`${displayTitle} — ${currentMirror?.label || "DamiTV"}`}
                  onFailure={(reason) => reportFailure(activeMirrorIndex, reason)}
                >
                  <EmbedServerHint
                    servers={sortedMirrors.map(
                      (m, idx) => m.label || `DamiTV — Server ${idx + 1}`
                    )}
                    selectedServer={activeMirrorIndex}
                    deadServerIndices={failedIndices}
                    onSelectServer={setActiveMirrorIndex}
                    onReload={reloadCurrent}
                  />
                </EmbedIframePlayer>
              )}

              {failoverNotice && !allFailed && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-200"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-amber-400" />
                  <span>{failoverNotice}</span>
                </div>
              )}

              {/* Broadcast Feed Control Deck */}
              <div className="rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#08132b]/90 p-3.5 sm:p-4">
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Feeds:
                    </span>
                    {sortedMirrors.map((mirror, idx) => {
                      const isActive = idx === activeMirrorIndex;
                      const isFailed = failedSet.has(idx);
                      const isSd = isSdStream(mirror);
                      const isHls = isHlsStream(mirror);
                      const lang = mirror.language?.toUpperCase() || "EN";
                      return (
                        <button
                          key={`${mirror.url}-${idx}`}
                          type="button"
                          onClick={() => setActiveMirrorIndex(idx)}
                          className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF] ${
                            isActive
                              ? "border-transparent bg-[#3568FF] text-white"
                              : isFailed
                                ? "border-rose-500/30 bg-rose-950/20 text-slate-400 hover:border-rose-400/45 hover:text-slate-200"
                                : "border-[var(--arvl-outline-color)] bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]"
                          }`}
                        >
                          <span className={isFailed && !isActive ? "line-through" : ""}>
                            {mirror.label}
                          </span>
                          {isFailed && (
                            <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 uppercase">
                              Offline
                            </span>
                          )}
                          {isHls && (
                            <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                              HLS
                            </span>
                          )}
                          {isSd && (
                            <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                              SD
                            </span>
                          )}
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200 uppercase">
                            {lang}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Secondary Player Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    {hasSdMirror && (
                      <button
                        type="button"
                        onClick={onToggleSdFirst}
                        className={`min-h-[34px] cursor-pointer rounded-[var(--arvl-radius-sm)] border-[1.7px] px-2.5 py-1 text-[11px] font-semibold transition ${
                          preferSd
                            ? "border-transparent bg-emerald-500/25 text-emerald-200"
                            : "border-[var(--arvl-outline-color)] bg-white/[0.04] text-slate-300 hover:text-white"
                        }`}
                      >
                        {preferSd ? "SD First: ON" : "SD First: OFF"}
                      </button>
                    )}

                    {!currentIsHls && (
                      <div className="inline-flex items-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-black/35 p-0.5">
                        {(["jw", "clappr"] as const).map((engine) => (
                          <button
                            key={engine}
                            type="button"
                            onClick={() => setPlayerEngine(engine)}
                            className={`min-h-[30px] cursor-pointer rounded-[var(--arvl-radius-xs)] border-[1.7px] border-transparent px-2.5 text-[11px] font-bold uppercase transition ${
                              playerEngine === engine
                                ? "bg-[#3568FF] text-white"
                                : "text-slate-400 hover:text-white"
                            }`}
                          >
                            {engine}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={reloadCurrent}
                      className="min-h-[34px] cursor-pointer rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10"
                    >
                      Reload
                    </button>

                    {!currentIsHls && (
                      <a
                        href={iframeSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
                      >
                        Pop-out &#8599;
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#08132b]/80 p-6 text-center">
              <BroadcastSignalIcon className="size-9 text-[#6BA0FF]" />
              <p className="mt-3 text-base font-bold text-white">
                Checking Live Mirrors
              </p>
              <p className="mt-1 max-w-sm text-sm text-slate-400">
                Broadcast feeds for this match are currently syncing. Try again in a moment.
              </p>
            </div>
          )}

          {/* Channel Surf: Quick-Switch Other Live Matches Without Leaving Theater */}
          {switchableLive.length > 0 && (
            <div className="border-t-[1.7px] border-[var(--arvl-outline-color)] pt-3.5">
              <p className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Switch Live Broadcast
              </p>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {switchableLive.map((liveItem) => (
                  <button
                    key={liveItem.id}
                    type="button"
                    onClick={() => onSwitchFixture(liveItem)}
                    className="group flex shrink-0 cursor-pointer items-center gap-2 rounded-[var(--arvl-radius-sm)] bg-white/[0.06] px-3 py-2 text-left transition hover:bg-white/[0.11]"
                  >
                    <span className="size-1.5 rounded-full bg-rose-500" />
                    <div className="max-w-[180px]">
                      <p className="truncate text-xs font-bold text-white group-hover:text-[#9ABFFF]">
                        {getFixtureDisplayTitle(liveItem)}
                      </p>
                      <p className="truncate text-[10px] text-slate-400 uppercase">
                        {liveItem.tournament_name || liveItem.sport_name}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

interface HighlightDetailModalProps {
  item: SportplusHighlightItem;
  onClose: () => void;
}

export function HighlightDetailModal({
  item,
  onClose,
}: HighlightDetailModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [onClose]);

  const homeHex = getTeamAccentHex(item.home.name, item.home.color);
  const awayHex = getTeamAccentHex(item.away.name, item.away.color);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="animate-arvl-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sports-highlight-modal-title"
        className="animate-arvl-popover-in relative w-full max-w-2xl overflow-hidden rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#060e22] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="h-[3px] w-full bg-gradient-to-r from-amber-400 via-amber-500 to-emerald-400"
          aria-hidden="true"
        />

        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-200 uppercase">
                <TrophyIcon className="size-3.5" />
                <span>
                  {item.tournament_name} · {item.status_detail || "Final"}
                </span>
              </span>
              <h2
                id="sports-highlight-modal-title"
                className="mt-2 font-[family-name:var(--font-rank)] text-2xl font-extrabold tracking-wide text-white uppercase sm:text-3xl"
              >
                {item.home.name} vs {item.away.name}
              </h2>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close highlights modal"
              className="inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.06] text-slate-200 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <svg
                className="size-4"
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

          {/* Post-Game Box Score Stage */}
          <div
            className="mt-5 flex flex-col items-center rounded-2xl border border-white/10 bg-[#08132b] p-6 text-center"
            style={{
              backgroundImage: `radial-gradient(circle at 18% 45%, ${hexToRgba(homeHex, 0.26)}, transparent 55%), radial-gradient(circle at 82% 45%, ${hexToRgba(awayHex, 0.26)}, transparent 55%)`,
            }}
          >
            <div className="grid w-full max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-4">
              <div className="flex min-w-0 flex-col items-center">
                <TeamCrest team={item.home} size="lg" />
                <p
                  className={`mt-2.5 truncate max-w-full text-xs font-bold sm:text-sm ${
                    item.home_winner ? "text-white" : "text-slate-300"
                  }`}
                >
                  {item.home.name}
                </p>
                {item.home_winner && (
                  <span className="mt-0.5 text-[10px] font-bold tracking-wider text-emerald-400 uppercase">
                    Winner
                  </span>
                )}
              </div>

              <div className="text-center">
                {item.home_score !== null && item.away_score !== null ? (
                  <p className="font-[family-name:var(--font-rank)] text-4xl font-extrabold leading-none tracking-tight text-white tabular-nums sm:text-5xl">
                    <span className={item.home_winner ? "text-amber-300" : ""}>
                      {item.home_score}
                    </span>
                    <span className="mx-2 text-slate-500">–</span>
                    <span className={item.away_winner ? "text-amber-300" : ""}>
                      {item.away_score}
                    </span>
                  </p>
                ) : (
                  <p className="font-[family-name:var(--font-rank)] text-2xl font-extrabold text-amber-300 uppercase">
                    FINAL
                  </p>
                )}
                {item.status_detail && (
                  <p className="mt-1.5 font-mono text-[11px] font-semibold text-slate-400 uppercase">
                    {item.status_detail}
                  </p>
                )}
              </div>

              <div className="flex min-w-0 flex-col items-center">
                <TeamCrest team={item.away} size="lg" />
                <p
                  className={`mt-2.5 truncate max-w-full text-xs font-bold sm:text-sm ${
                    item.away_winner ? "text-white" : "text-slate-300"
                  }`}
                >
                  {item.away.name}
                </p>
                {item.away_winner && (
                  <span className="mt-0.5 text-[10px] font-bold tracking-wider text-emerald-400 uppercase">
                    Winner
                  </span>
                )}
              </div>
            </div>

            <p className="mt-5 max-w-md text-xs text-slate-300 sm:text-sm">
              The live broadcast has concluded. Jump straight to official YouTube highlights or the full match replay.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <a
                href={item.highlights_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#4778FF]"
              >
                <PlaySignalIcon className="size-3.5" />
                <span>Watch Highlights &#8599;</span>
              </a>
              <a
                href={item.replay_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.06] px-5 py-2.5 text-xs font-bold text-slate-100 transition hover:bg-white/[0.12]"
              >
                <span>Full Game Replay &#8599;</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
