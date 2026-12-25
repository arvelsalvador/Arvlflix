"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  getCamMainServerOrder,
  parseCamEmbedHealthEvent,
  serverEmitsPlaybackTelemetry,
} from "@/lib/camServerSelection";

const TELEMETRY_FAILOVER_TIMEOUT_MS = 6500;

interface UseCamServerFailoverOptions {
  enabled: boolean;
  type: "movie" | "tv" | "anime";
  resetKey: string;
  embedUrl: string | null;
  activeServerIndex: number;
  orderedServers?: readonly number[] | null;
  iframeRef?: RefObject<HTMLIFrameElement | null>;
  onFailover: (nextServerIndex: number) => void;
}

/**
 * Monitors an active CAM embed iframe for real playback readiness/errors via
 * postMessage and automatically switches to the next untried main server when
 * a telemetry-enabled server fails to load or emits an error.
 * Completely inactive for regular non-CAM titles and manual server switches.
 */
export function useCamServerFailover({
  enabled,
  type,
  resetKey,
  embedUrl,
  activeServerIndex,
  orderedServers,
  iframeRef,
  onFailover,
}: UseCamServerFailoverOptions) {
  const triedRef = useRef<Set<number>>(new Set());
  const confirmedRef = useRef(false);
  const onFailoverRef = useRef(onFailover);

  useEffect(() => {
    onFailoverRef.current = onFailover;
  }, [onFailover]);

  useEffect(() => {
    triedRef.current = new Set();
    confirmedRef.current = false;
  }, [resetKey]);

  useEffect(() => {
    if (!enabled || !embedUrl || confirmedRef.current) return;

    triedRef.current.add(activeServerIndex);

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
      if (confirmedRef.current) return;
      clearTimer();
      const nextIdx = pickNextUntried();
      if (nextIdx !== null) {
        triedRef.current.add(nextIdx);
        onFailoverRef.current(nextIdx);
      }
    };

    const onMessage = (event: MessageEvent) => {
      const iframeWin = iframeRef?.current?.contentWindow;
      if (iframeWin && event.source && event.source !== iframeWin) {
        return;
      }
      const health = parseCamEmbedHealthEvent(event.data);
      if (health === "ready") {
        confirmedRef.current = true;
        clearTimer();
      } else if (health === "error") {
        triggerFailover();
      }
    };

    window.addEventListener("message", onMessage);

    if (serverEmitsPlaybackTelemetry(type, activeServerIndex)) {
      timerId = window.setTimeout(triggerFailover, TELEMETRY_FAILOVER_TIMEOUT_MS);
    }

    return () => {
      clearTimer();
      window.removeEventListener("message", onMessage);
    };
  }, [enabled, type, embedUrl, activeServerIndex, orderedServers, iframeRef]);
}
