"use client";

import {
  memo,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from "react";
import { resolveBackendUrl } from "@/lib/backend";
import {
  LOW_END_TIME_UPDATE_THROTTLE_MS,
  useLowEndMode,
} from "@/lib/lowEndMode";

/** Minimum torrent download progress (0-1) required before auto-starting playback */
export const MIN_PLAYBACK_BUFFER_RATIO = 0.015;
/** Fallback duration (ms) for temporary buffer boost UI state */
export const BUFFER_BOOST_FALLBACK_MS = 60_000;

function extractInfoHashFromSrc(src: string): string | null {
  const match = /\/api\/video\/([a-f0-9]{40})/i.exec(src);
  return match ? match[1] : null;
}

function isMobileTouch(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(pointer: coarse)").matches ||
    /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent || "")
  );
}

/** True for phone/tablet browsers where the sideways-landscape fallback makes sense. */
function isHandset(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
}

export type VideoAspectMode = "fit" | "stretch" | "crop";

const ASPECT_MODES: readonly {
  id: VideoAspectMode;
  label: string;
  shortLabel: string;
  objectClass: string;
}[] = [
  { id: "fit", label: "Fit Screen", shortLabel: "Fit", objectClass: "object-contain" },
  { id: "stretch", label: "Stretch", shortLabel: "Stretch", objectClass: "object-fill" },
  { id: "crop", label: "Cropped", shortLabel: "Crop", objectClass: "object-cover" },
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export interface EnhancedVideoPlayerProps {
  videoRef?: RefObject<HTMLVideoElement | null>;
  src: string;
  poster?: string;
  title?: string;
  autoPlay?: boolean;
  subtitleSizeClass?: string;
  className?: string;
  onLoadedMetadata?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onLoadStart?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onWaiting?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onStalled?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onCanPlay?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onCanPlayThrough?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onPlaying?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onSeeked?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onTimeUpdate?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onError?: (e: SyntheticEvent<HTMLVideoElement>) => void;
  /** Optional torrent download progress (0-1); delays auto-play until MIN_PLAYBACK_BUFFER_RATIO */
  downloadProgress?: number | null;
  /** Subtitle <track> elements */
  children?: ReactNode;
  /** Optional buffering overlay rendered inside the player container */
  overlay?: ReactNode;
}

function EnhancedVideoPlayer({
  videoRef: externalVideoRef,
  src,
  poster,
  title,
  autoPlay = true,
  subtitleSizeClass = "",
  className = "",
  onLoadedMetadata,
  onLoadStart,
  onWaiting,
  onStalled,
  onCanPlay,
  onCanPlayThrough,
  onPlaying,
  onSeeked,
  onTimeUpdate,
  onError,
  downloadProgress,
  children,
  overlay,
}: EnhancedVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRef = externalVideoRef ?? internalVideoRef;

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayMuted, setAutoplayMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [cssRotated, setCssRotated] = useState(false);
  const [aspectMode, setAspectMode] = useState<VideoAspectMode>("fit");
  const [isLocked, setIsLocked] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [toastText, setToastText] = useState<string | null>(null);
  const [bufferGatePassed, setBufferGatePassed] = useState(
    () =>
      downloadProgress === undefined ||
      (typeof downloadProgress === "number" &&
        downloadProgress >= MIN_PLAYBACK_BUFFER_RATIO)
  );
  const [isBufferBoosted, setIsBufferBoosted] = useState(false);
  const [isBoostingRequest, setIsBoostingRequest] = useState(false);

  const hideTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const boostTimerRef = useRef<number | null>(null);
  const userPausedRef = useRef(false);
  const lastTimeUpdateRef = useRef(0);
  const { lowEndMode } = useLowEndMode();

  const streamInfoHash = extractInfoHashFromSrc(src);
  const isPlaybackReady = downloadProgress === undefined || bufferGatePassed;
  const isPreBuffering =
    downloadProgress !== undefined && !bufferGatePassed && autoPlay;

  const attemptAutoPlay = (v: HTMLVideoElement | null) => {
    if (!v || !autoPlay || !isPlaybackReady || userPausedRef.current) return;
    const playPromise = v.play();
    if (!playPromise || typeof playPromise.catch !== "function") return;
    playPromise.catch((err: unknown) => {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" && !v.muted) {
        // Mobile browsers block unmuted autoplay after an async /api/stream fetch;
        // start muted so the torrent stream runs immediately and offer a 1-tap unmute pill.
        v.muted = true;
        setIsMuted(true);
        setAutoplayMuted(true);
        void v.play().catch(() => {});
      }
    });
  };

  const showToast = (text: string) => {
    setToastText(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
    }, 1400);
  };

  const scheduleHideControls = () => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused) {
        setControlsVisible(false);
      }
    }, 3200);
  };

  const revealControls = () => {
    setControlsVisible(true);
    scheduleHideControls();
  };

  useEffect(() => {
    const onFullscreenChange = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      const fsEl = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      const active = Boolean(fsEl && containerRef.current && fsEl === containerRef.current);
      setIsFullscreen(active);
      if (!active) {
        setIsLocked(false);
        setCssRotated(false);
        try {
          const orientation = screen.orientation as ScreenOrientation & {
            unlock?: () => void;
          };
          orientation?.unlock?.();
        } catch {
          // Ignore unlock errors on unsupported browsers
        }
      }
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    userPausedRef.current = false;
    setIsBufferBoosted(false);
    if (boostTimerRef.current) {
      window.clearTimeout(boostTimerRef.current);
      boostTimerRef.current = null;
    }
    const alreadyReady =
      downloadProgress === undefined ||
      (typeof downloadProgress === "number" &&
        downloadProgress >= MIN_PLAYBACK_BUFFER_RATIO);
    setBufferGatePassed(alreadyReady);
  }, [src]);

  useEffect(() => {
    if (
      !bufferGatePassed &&
      typeof downloadProgress === "number" &&
      downloadProgress >= MIN_PLAYBACK_BUFFER_RATIO
    ) {
      setBufferGatePassed(true);
    }
  }, [downloadProgress, bufferGatePassed]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !src) return;
    if (autoPlay && isPlaybackReady && !userPausedRef.current) {
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch((err: unknown) => {
          const name = err instanceof DOMException ? err.name : "";
          if (name === "NotAllowedError" && !v.muted) {
            v.muted = true;
            setIsMuted(true);
            setAutoplayMuted(true);
            void v.play().catch(() => {});
          }
        });
      }
    }
  }, [src, autoPlay, isPlaybackReady, videoRef]);

  useEffect(() => {
    const active = isPseudoFullscreen || cssRotated;
    if (!active) return;
    document.documentElement.dataset.arvlPlayerFullscreen = "true";
    return () => {
      delete document.documentElement.dataset.arvlPlayerFullscreen;
    };
  }, [isPseudoFullscreen, cssRotated]);

  // Keep the sideways-landscape fallback in sync if the device is rotated
  // (or the orientation lock is unavailable) while the player is fullscreen.
  useEffect(() => {
    if (!isPseudoFullscreen && !cssRotated) return;
    const syncRotation = () => {
      if (!isHandset()) return;
      setCssRotated(window.innerHeight > window.innerWidth);
    };
    window.addEventListener("resize", syncRotation);
    window.addEventListener("orientationchange", syncRotation);
    return () => {
      window.removeEventListener("resize", syncRotation);
      window.removeEventListener("orientationchange", syncRotation);
    };
  }, [isPseudoFullscreen, cssRotated]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (boostTimerRef.current) window.clearTimeout(boostTimerRef.current);
    };
  }, []);

  const handleBoostBuffer = async () => {
    if (!streamInfoHash || isBoostingRequest) return;
    setIsBoostingRequest(true);
    try {
      const res = await fetch(
        resolveBackendUrl(`/api/boost-buffer/${streamInfoHash}`),
        { method: "POST" }
      );
      if (!res.ok) {
        showToast("Buffer boost unavailable");
        return;
      }
      const data = (await res.json()) as {
        lookaheadBytes?: number;
        durationMs?: number;
      };
      const durationMs = data.durationMs ?? BUFFER_BOOST_FALLBACK_MS;
      const mb = data.lookaheadBytes
        ? Math.round(data.lookaheadBytes / (1024 * 1024))
        : null;
      setIsBufferBoosted(true);
      if (boostTimerRef.current) window.clearTimeout(boostTimerRef.current);
      boostTimerRef.current = window.setTimeout(() => {
        setIsBufferBoosted(false);
        boostTimerRef.current = null;
      }, durationMs);
      showToast(
        mb
          ? `Buffer boosted (${mb} MB for ${Math.round(durationMs / 1000)}s)`
          : "Buffer boosted"
      );
    } catch {
      showToast("Buffer boost failed");
    } finally {
      setIsBoostingRequest(false);
      revealControls();
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      userPausedRef.current = false;
      if (!bufferGatePassed) {
        setBufferGatePassed(true);
      }
      if (v.readyState === 0 && v.networkState === 0) {
        v.load();
      }
      void v.play().catch(() => {});
    } else {
      userPausedRef.current = true;
      v.pause();
    }
    revealControls();
  };

  const skipBy = (deltaSeconds: number) => {
    const v = videoRef.current;
    if (!v) return;
    const maxTime =
      Number.isFinite(v.duration) && v.duration > 0
        ? v.duration
        : v.currentTime + Math.max(0, deltaSeconds);
    const next = Math.max(0, Math.min(maxTime, v.currentTime + deltaSeconds));
    v.currentTime = next;
    setCurrentTime(next);
    showToast(deltaSeconds > 0 ? `+${deltaSeconds}s` : `${deltaSeconds}s`);
    revealControls();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
    if (!v.muted) setAutoplayMuted(false);
    revealControls();
  };

  const cycleAspectMode = () => {
    setAspectMode((prev) => {
      const idx = ASPECT_MODES.findIndex((m) => m.id === prev);
      const next = ASPECT_MODES[(idx + 1) % ASPECT_MODES.length];
      showToast(next.label);
      return next.id;
    });
    revealControls();
  };

  const enterFullscreen = async () => {
    const el = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    if (!el) return false;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: "hide" });
        return true;
      }
      if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        return true;
      }
    } catch {
      // Fallback handled by caller
    }
    return false;
  };

  const exitFullscreen = async () => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore exit errors
    }
  };

  const toggleFullscreen = async () => {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
      unlock?: () => void;
    };

    if (isFullscreen || isPseudoFullscreen || cssRotated) {
      setIsPseudoFullscreen(false);
      setCssRotated(false);
      setIsLocked(false);
      try {
        orientation?.unlock?.();
      } catch {
        // Ignore
      }
      await exitFullscreen();
    } else if (isMobileTouch()) {
      // Use the real Fullscreen API first: only native fullscreen can hide the
      // Android status/navigation bars. A CSS-only pseudo-fullscreen can cover
      // the web viewport, but always leaves the system-bar strip visible.
      const entered = await enterFullscreen();
      if (entered) {
        let orientationLocked = false;
        if (orientation?.lock) {
          try {
            await orientation.lock("landscape");
            orientationLocked = true;
          } catch {
            // Ignore browsers that reject orientation lock inside fullscreen.
          }
        }
        if (
          !orientationLocked &&
          isHandset() &&
          window.innerHeight > window.innerWidth
        ) {
          setCssRotated(true);
        }
      } else {
        // iOS Safari and browsers without Element.requestFullscreen keep the
        // CSS rotation fallback.
        setIsPseudoFullscreen(true);
        if (isHandset() && window.innerHeight > window.innerWidth) {
          setCssRotated(true);
        }
        showToast("Landscape Fullscreen");
      }
    } else {
      const entered = await enterFullscreen();
      if (!entered) {
        setIsPseudoFullscreen(true);
      }
      try {
        await orientation?.lock?.("landscape");
      } catch {
        // Ignore on desktop browsers
      }
    }
    revealControls();
  };

  const toggleLock = () => {
    setIsLocked((prev) => {
      const next = !prev;
      showToast(next ? "Controls Locked" : "Controls Unlocked");
      return next;
    });
    revealControls();
  };

  const activeAspect =
    ASPECT_MODES.find((m) => m.id === aspectMode) ?? ASPECT_MODES[0];
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      data-arvl-fullscreen-player={
        isFullscreen || isPseudoFullscreen || cssRotated ? "true" : undefined
      }
      onMouseMove={() => {
        if (!controlsVisible) revealControls();
        else scheduleHideControls();
      }}
      onClick={() => {
        if (controlsVisible && isPlaying) {
          setControlsVisible(false);
        } else {
          revealControls();
        }
      }}
      className={`group/player relative bg-black select-none overflow-hidden ${
        cssRotated
          ? "fixed left-1/2 top-1/2 z-[9999] h-[100dvw] w-[100dvh] -translate-x-1/2 -translate-y-1/2 rotate-90 rounded-none"
          : isPseudoFullscreen
            ? "fixed inset-0 z-[9999] h-[100dvh] w-[100dvw] rounded-none"
            : isFullscreen
              ? "h-full w-full rounded-none"
              : `h-full w-full ${className}`
      }`}
    >
      <video
        ref={videoRef}
        key={src}
        autoPlay={autoPlay && isPlaybackReady}
        playsInline
        crossOrigin="anonymous"
        preload="auto"
        poster={poster || undefined}
        src={src}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (Number.isFinite(v.duration)) setDuration(v.duration);
          setIsMuted(v.muted);
          onLoadedMetadata?.(e);
        }}
        onLoadStart={onLoadStart}
        onWaiting={onWaiting}
        onStalled={onStalled}
        onCanPlay={(e) => {
          attemptAutoPlay(e.currentTarget);
          onCanPlay?.(e);
        }}
        onCanPlayThrough={(e) => {
          attemptAutoPlay(e.currentTarget);
          onCanPlayThrough?.(e);
        }}
        onPlay={() => {
          setIsPlaying(true);
          scheduleHideControls();
        }}
        onPause={() => {
          setIsPlaying(false);
          setControlsVisible(true);
        }}
        onPlaying={(e) => {
          setIsPlaying(true);
          scheduleHideControls();
          onPlaying?.(e);
        }}
        onSeeked={onSeeked}
        onTimeUpdate={(e) => {
          if (lowEndMode) {
            const now = performance.now();
            if (now - lastTimeUpdateRef.current < LOW_END_TIME_UPDATE_THROTTLE_MS) {
              return;
            }
            lastTimeUpdateRef.current = now;
          }
          const v = e.currentTarget;
          setCurrentTime(v.currentTime);
          if (Number.isFinite(v.duration) && v.duration > 0) {
            setDuration(v.duration);
          }
          if (v.buffered.length > 0) {
            setBufferedEnd(v.buffered.end(v.buffered.length - 1));
          }
          onTimeUpdate?.(e);
        }}
        onError={onError}
        className={`h-full w-full bg-black ${activeAspect.objectClass} ${subtitleSizeClass}`}
      >
        {children}
      </video>

      {/* Optional buffering loader overlay */}
      {overlay}

      {/* Pre-buffer threshold notice while waiting for MIN_PLAYBACK_BUFFER_RATIO */}
      {isPreBuffering && !overlay && (
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-14 z-20 flex items-center justify-center bg-black/35 p-3">
          <div className="flex items-center gap-2.5 rounded-full border border-[#2F6BFF]/40 bg-[#0B0F1E]/85 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md shadow-lg">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-[#4F8BFF] border-t-transparent animate-spin shrink-0" />
            <span className="tabular-nums">
              Pre-buffering {Math.min(100, Math.max(0, (downloadProgress ?? 0) * 100)).toFixed(1)}% / {Math.round(MIN_PLAYBACK_BUFFER_RATIO * 100)}% before playback...
            </span>
          </div>
        </div>
      )}

      {/* Brief status toast (Fit / Stretch / Crop / ±10s / Lock / Landscape) */}
      {toastText && (
        <div className="pointer-events-none absolute left-1/2 top-4 sm:top-6 z-40 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-md shadow-lg">
          {toastText}
        </div>
      )}

      {/* 1-tap unmute pill when browser autoplay policy forced muted playback */}
      {autoplayMuted && isMuted && !isLocked && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleMute();
          }}
          className="absolute left-3 bottom-16 sm:left-4 sm:bottom-18 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#4F8BFF]/50 bg-black/80 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md shadow-lg transition hover:bg-[#2F6BFF]/35 cursor-pointer"
        >
          <svg className="h-3.5 w-3.5 text-[#7AA4FF]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <line x1="23" y1="9" x2="17" y2="15" />
            <line x1="17" y1="9" x2="23" y2="15" />
          </svg>
          <span>Tap to unmute</span>
        </button>
      )}

      {/* LOCKED STATE: only show an Unlock pill when tapped */}
      {isLocked ? (
        <div
          className={`absolute right-4 top-4 z-40 transition-opacity duration-200 ${
            controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={toggleLock}
            aria-label="Unlock player controls"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#4F8BFF]/50 bg-black/80 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md shadow-lg transition hover:bg-[#2F6BFF]/30 cursor-pointer"
          >
            <svg className="h-4 w-4 text-[#7AA4FF]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Unlock</span>
          </button>
        </div>
      ) : (
        /* UNLOCKED CONTROLS OVERLAY */
        <div
          className={`absolute inset-0 z-30 flex flex-col justify-between transition-opacity duration-200 ${
            controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          {/* Top gradient + title + quick lock & landscape pills */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/35 to-transparent px-3 py-2.5 sm:px-4 sm:py-3"
          >
            <p className="truncate text-xs sm:text-sm font-semibold text-white/95 drop-shadow">
              {title || ""}
            </p>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Boost Buffer button (temporarily expands backend lookahead window) */}
              {streamInfoHash && (
                <button
                  type="button"
                  onClick={handleBoostBuffer}
                  disabled={isBoostingRequest}
                  title="Temporarily increase lookahead buffer for smoother playback"
                  aria-label="Boost buffer"
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md transition cursor-pointer disabled:opacity-60 ${
                    isBufferBoosted
                      ? "border-[#4F8BFF]/70 bg-[#2F6BFF]/35 text-white"
                      : "border-white/15 bg-black/60 text-white hover:bg-white/20"
                  }`}
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                  <span>{isBufferBoosted ? "Boosted" : "Boost buffer"}</span>
                </button>
              )}

              {/* Screen Size / Aspect Mode button */}
              <button
                type="button"
                onClick={cycleAspectMode}
                title={`Screen size: ${activeAspect.label} (tap to switch Fit / Stretch / Cropped)`}
                aria-label={`Screen size: ${activeAspect.label}`}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-white/20 cursor-pointer"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M7 9h3v3M17 15h-3v-3" />
                </svg>
                <span>{activeAspect.shortLabel}</span>
              </button>

              {/* Lock Controls button */}
              <button
                type="button"
                onClick={toggleLock}
                title="Lock screen controls"
                aria-label="Lock screen controls"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur-md transition hover:bg-white/20 cursor-pointer"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                </svg>
              </button>
            </div>
          </div>

          {/* Center Transport: -10s, Play/Pause, +10s */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-center gap-6 sm:gap-10"
          >
            <button
              type="button"
              onClick={() => skipBy(-10)}
              aria-label="Skip backward 10 seconds"
              className="flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full bg-black/60 border border-white/15 text-white backdrop-blur-md transition hover:bg-white/20 active:scale-95 cursor-pointer"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span className="-mt-0.5 text-[9px] font-bold leading-none">10</span>
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center rounded-full bg-[#2F6BFF]/90 text-white shadow-[0_0_28px_rgba(47,107,255,0.55)] ring-2 ring-white/20 transition hover:bg-[#3B7BFF] active:scale-95 cursor-pointer"
            >
              {isPlaying ? (
                <svg className="h-6 w-6 sm:h-7 sm:w-7 fill-current" viewBox="0 0 24 24">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg className="h-6 w-6 sm:h-7 sm:w-7 fill-current ml-0.5" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={() => skipBy(10)}
              aria-label="Skip forward 10 seconds"
              className="flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full bg-black/60 border border-white/15 text-white backdrop-blur-md transition hover:bg-white/20 active:scale-95 cursor-pointer"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
              <span className="-mt-0.5 text-[9px] font-bold leading-none">10</span>
            </button>
          </div>

          {/* Bottom Scrubber + Controls Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-2.5 pt-4 sm:px-4 sm:pb-3"
          >
            {/* Seek bar */}
            <div className="relative mb-2 flex items-center">
              <div className="relative h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-white/35"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-[#4F8BFF]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.5}
                value={Math.min(currentTime, duration || 100)}
                aria-label="Seek video"
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (videoRef.current) {
                    videoRef.current.currentTime = next;
                  }
                  setCurrentTime(next);
                  revealControls();
                }}
                className="absolute inset-0 h-4 -top-1.5 w-full cursor-pointer opacity-0"
              />
            </div>

            {/* Bottom buttons row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/15 transition cursor-pointer"
                >
                  {isPlaying ? (
                    <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? "Unmute" : "Mute"}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/15 transition cursor-pointer"
                >
                  {isMuted ? (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <line x1="23" y1="9" x2="17" y2="15" />
                      <line x1="17" y1="9" x2="23" y2="15" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </svg>
                  )}
                </button>

                <span className="text-[11px] sm:text-xs font-medium text-white/90 tabular-nums">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              {/* Right controls: Fullscreen (auto-landscape on mobile) */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title={isFullscreen || isPseudoFullscreen || cssRotated ? "Exit fullscreen" : "Fullscreen (Landscape)"}
                  aria-label={isFullscreen || isPseudoFullscreen || cssRotated ? "Exit fullscreen" : "Fullscreen"}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/15 transition cursor-pointer"
                >
                  {isFullscreen || isPseudoFullscreen || cssRotated ? (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8V5a2 2 0 0 1 2-2h3" />
                      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                      <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
                      <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(EnhancedVideoPlayer);
