"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  getCamMainServerOrder,
  parseCamEmbedHealthEvent,
  parseEmbedResolutionEvent,
  serverEmitsPlaybackTelemetry,
} from "@/lib/camServerSelection";
import type { ResolutionTier } from "@/lib/mediaQuality";

const TELEMETRY_FAILOVER_TIMEOUT_MS = 4500;

interface UseCamServerFailoverOptions {
  /** Enables automatic switching to the next untried server on error/timeout. */
  enabled: boolean;
  type: "movie" | "tv" | "anime";
  resetKey: string;
  embedUrl: string | null;
  activeServerIndex: number;
  orderedServers?: readonly number[] | null;
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  /** Custom timeout (ms) before failing over on a silent telemetry server. */
  timeoutMs?: number;
  onFailover: (nextServerIndex: number) => void;
  /** Fires when the iframe emits real playback/media readiness telemetry. */
  onPlaybackReady?: (detectedTier: ResolutionTier | null) => void;
  /** Fires whenever the iframe reports an explicit stream resolution/height. */
  onResolutionDetected?: (tier: ResolutionTier) => void;
  /** Fires when automatic failover runs out of untried servers. */
  onFailoverExhausted?: () => void;
}

/**
 * Monitors an active embed iframe for real playback readiness, resolution
 * metadata, and errors via postMessage. When `enabled` is true, automatically
 * switches to the next untried main server if a telemetry-enabled server fails
 * to load (e.g. "No streaming sources available") or emits an error.
 */
export function useCamServerFailover({
  enabled,
  type,
  resetKey,
  embedUrl,
  activeServerIndex,
  orderedServers,
  iframeRef,
  timeoutMs = TELEMETRY_FAILOVER_TIMEOUT_MS,
  onFailover,
  onPlaybackReady,
  onResolutionDetected,
  onFailoverExhausted,
}: UseCamServerFailoverOptions) {
  const triedRef = useRef<Set<number>>(new Set());
  const confirmedRef = useRef(false);
  const onFailoverRef = useRef(onFailover);
  const onPlaybackReadyRef = useRef(onPlaybackReady);
  const onResolutionDetectedRef = useRef(onResolutionDetected);
  const onFailoverExhaustedRef = useRef(onFailoverExhausted);

  useEffect(() => {
    onFailoverRef.current = onFailover;
    onPlaybackReadyRef.current = onPlaybackReady;
    onResolutionDetectedRef.current = onResolutionDetected;
    onFailoverExhaustedRef.current = onFailoverExhausted;
  }, [onFailover, onPlaybackReady, onResolutionDetected, onFailoverExhausted]);

  useEffect(() => {
    triedRef.current = new Set();
    confirmedRef.current = false;
  }, [resetKey]);

  useEffect(() => {
    if (!embedUrl) return;

    confirmedRef.current = false;

    if (enabled) {
      triedRef.current.add(activeServerIndex);
    }

    const candidates =
      orderedServers && orderedServers.length > 0
        ? orderedServers
        : getCamMainServerOrder(type);

    const pickNextUntried = (): number | null => {
      for (const idx of candidates) {
        if (!triedRef.current.has(idx)) return idx;
      }
      return null;
    };

    let timerId: number | null = null;
    const clearTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const triggerFailover = () => {
      if (!enabled || confirmedRef.current) return;
      clearTimer();
      const nextIdx = pickNextUntried();
      if (nextIdx !== null) {
        triedRef.current.add(nextIdx);
        onFailoverRef.current(nextIdx);
      } else {
        onFailoverExhaustedRef.current?.();
      }
    };

    const onMessage = (event: MessageEvent) => {
      const iframeWin = iframeRef?.current?.contentWindow;
      if (iframeWin && event.source && event.source !== iframeWin) {
        return;
      }
      const detectedTier = parseEmbedResolutionEvent(event.data);
      if (detectedTier) {
        onResolutionDetectedRef.current?.(detectedTier);
      }

      const health = parseCamEmbedHealthEvent(event.data);
      if (health === "ready") {
        if (!confirmedRef.current) {
          confirmedRef.current = true;
          clearTimer();
          onPlaybackReadyRef.current?.(detectedTier);
        }
      } else if (health === "error") {
        if (enabled) {
          triggerFailover();
        }
      }
    };

    window.addEventListener("message", onMessage);

    if (enabled && serverEmitsPlaybackTelemetry(type, activeServerIndex)) {
      timerId = window.setTimeout(triggerFailover, timeoutMs);
    }

    return () => {
      clearTimer();
      window.removeEventListener("message", onMessage);
    };
  }, [enabled, type, embedUrl, activeServerIndex, orderedServers, iframeRef, timeoutMs]);
}
