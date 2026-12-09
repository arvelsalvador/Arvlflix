"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const ENDED_EVENT_NAMES = new Set([
  "ended",
  "complete",
  "completed",
  "media_ended",
  "playback_ended",
  "video_ended",
  "episode_ended",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Detect whether a cross-origin iframe `postMessage` payload signals that
 * playback of the current episode has finished.
 */
export function detectEmbedEndedEvent(rawData: unknown): boolean {
  let payload: unknown = rawData;

  if (typeof payload === "string") {
    const trimmed = payload.trim();
    if (!trimmed) return false;
    if (ENDED_EVENT_NAMES.has(trimmed.toLowerCase())) return true;
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        payload = JSON.parse(trimmed);
      } catch {
        return false;
      }
    } else {
      return false;
    }
  }

  if (!isRecord(payload)) return false;

  const checkName = (val: unknown): boolean =>
    typeof val === "string" && ENDED_EVENT_NAMES.has(val.trim().toLowerCase());

  if (checkName(payload.event) || checkName(payload.type) || checkName(payload.action)) {
    return true;
  }

  const nested = isRecord(payload.data) ? payload.data : null;
  if (nested) {
    if (checkName(nested.event) || checkName(nested.type) || checkName(nested.state)) {
      return true;
    }
    const ct = Number(nested.currentTime ?? nested.time);
    const dur = Number(nested.duration);
    if (Number.isFinite(ct) && Number.isFinite(dur) && dur > 60 && ct >= dur - 2) {
      return true;
    }
  }

  const topCt = Number(payload.currentTime ?? payload.time);
  const topDur = Number(payload.duration);
  if (
    Number.isFinite(topCt) &&
    Number.isFinite(topDur) &&
    topDur > 60 &&
    topCt >= topDur - 2
  ) {
    return true;
  }

  return false;
}

interface UseEmbedAutoNextOptions {
  enabled: boolean;
  active: boolean;
  hasNext: boolean;
  resetKey: string;
  countdownSeconds?: number;
  onAdvance: () => void;
}

export function useEmbedAutoNext({
  enabled,
  active,
  hasNext,
  resetKey,
  countdownSeconds = 5,
  onAdvance,
}: UseEmbedAutoNextOptions) {
  const [countdown, setCountdown] = useState<{
    key: string;
    secondsLeft: number;
  } | null>(null);
  const triggeredKeyRef = useRef<string | null>(null);
  const onAdvanceRef = useRef(onAdvance);

  useEffect(() => {
    onAdvanceRef.current = onAdvance;
  }, [onAdvance]);

  const secondsLeft =
    enabled && active && hasNext && countdown?.key === resetKey
      ? countdown.secondsLeft
      : null;

  const cancelCountdown = useCallback(() => {
    triggeredKeyRef.current = resetKey;
    setCountdown(null);
  }, [resetKey]);

  const triggerNow = useCallback(() => {
    triggeredKeyRef.current = resetKey;
    setCountdown(null);
    onAdvanceRef.current();
  }, [resetKey]);

  useEffect(() => {
    if (!enabled || !active || !hasNext) return;

    const handleMessage = (event: MessageEvent) => {
      if (triggeredKeyRef.current === resetKey) return;
      if (!detectEmbedEndedEvent(event.data)) return;
      triggeredKeyRef.current = resetKey;
      setCountdown({ key: resetKey, secondsLeft: countdownSeconds });
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [enabled, active, hasNext, resetKey, countdownSeconds]);

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft <= 0) {
      const immediate = window.setTimeout(() => {
        setCountdown(null);
        onAdvanceRef.current();
      }, 0);
      return () => window.clearTimeout(immediate);
    }

    const timer = window.setTimeout(() => {
      setCountdown((prev) =>
        prev && prev.key === resetKey
          ? { key: prev.key, secondsLeft: prev.secondsLeft - 1 }
          : null
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, resetKey]);

  return { secondsLeft, cancelCountdown, triggerNow };
}
