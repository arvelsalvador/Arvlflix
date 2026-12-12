"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const STORAGE_PREFIX = "arvlflix_embed_pos_";
const MIN_RESUME_SECONDS = 5;
const RESUME_MATCH_TOLERANCE_SECONDS = 8;
const MAX_SEEK_ATTEMPTS = 4;
const SEEK_RETRY_GAP_MS = 600;
const PENDING_RESUME_TIMEOUT_MS = 25_000;
const UI_UPDATE_STEP_SECONDS = 5;

export interface ParsedEmbedMessage {
  isBingeApi: boolean;
  event: string;
  seconds: number | null;
}

export function formatResumeTime(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds < MIN_RESUME_SECONDS) return null;
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

export function parseEmbedPlayerMessage(data: unknown): ParsedEmbedMessage | null {
  let payload: unknown = data;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return null;
    }
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }

  const record = payload as Record<string, unknown>;

  // BingeAPI official embed postMessage protocol:
  // { source: "bingeapi_player", event: "time"|"seek"|"duration"|"play"|"pause"|"ended", info: number|null }
  if (record.source === "bingeapi_player" && typeof record.event === "string") {
    const info =
      typeof record.info === "number" && Number.isFinite(record.info)
        ? record.info
        : null;
    return {
      isBingeApi: true,
      event: record.event.toLowerCase(),
      seconds: info,
    };
  }

  // Generic embed player progress events (e.g. VidLink / VidFast / VidPlus PLAYER_EVENT)
  if (
    record.type === "PLAYER_EVENT" &&
    record.data &&
    typeof record.data === "object"
  ) {
    const inner = record.data as Record<string, unknown>;
    const ev = typeof inner.event === "string" ? inner.event.toLowerCase() : "";
    const rawTime = inner.currentTime ?? inner.time;
    const secs =
      typeof rawTime === "number" && Number.isFinite(rawTime) ? rawTime : null;
    if (ev) {
      return { isBingeApi: false, event: ev, seconds: secs };
    }
  }

  return null;
}

function readStoredPosition(mediaKey: string): number {
  if (typeof window === "undefined" || !mediaKey) return 0;
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${mediaKey}`);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= MIN_RESUME_SECONDS ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredPosition(mediaKey: string, seconds: number): void {
  if (typeof window === "undefined" || !mediaKey) return;
  try {
    if (seconds < MIN_RESUME_SECONDS) {
      window.sessionStorage.removeItem(`${STORAGE_PREFIX}${mediaKey}`);
    } else {
      window.sessionStorage.setItem(
        `${STORAGE_PREFIX}${mediaKey}`,
        String(Math.floor(seconds)),
      );
    }
  } catch {
    // ignore storage errors
  }
}

interface UseEmbedReloadResumeOptions {
  mediaKey: string;
  embedUrl: string | null;
  iframeRef: RefObject<HTMLIFrameElement | null>;
}

export interface UseEmbedReloadResumeResult {
  reloadNonce: number;
  resumeLabel: string | null;
  handleReload: () => void;
}

/**
 * Tracks playback time reported by the embed iframe (including BingeAPI's
 * `bingeapi_player` postMessage API) and provides a 1-click reload action
 * that remounts the iframe and seeks right back to the saved timestamp.
 */
export function useEmbedReloadResume({
  mediaKey,
  embedUrl,
  iframeRef,
}: UseEmbedReloadResumeOptions): UseEmbedReloadResumeResult {
  const [reloadNonce, setReloadNonce] = useState(0);
  const [savedState, setSavedState] = useState<{
    key: string;
    seconds: number;
  }>({ key: "", seconds: 0 });

  const latestTimeRef = useRef(0);
  const durationRef = useRef(0);
  const lastUiSyncRef = useRef(0);
  const pendingResumeRef = useRef<{
    target: number;
    attempts: number;
    lastAttemptAt: number;
    expiresAt: number;
  } | null>(null);

  // Reset per-title refs when mediaKey changes
  useEffect(() => {
    const stored = readStoredPosition(mediaKey);
    latestTimeRef.current = stored;
    durationRef.current = 0;
    lastUiSyncRef.current = stored;
    pendingResumeRef.current = null;
  }, [mediaKey]);

  const setSavedSeconds = useCallback(
    (seconds: number) => {
      setSavedState({ key: mediaKey, seconds });
    },
    [mediaKey],
  );

  const sendBingeSeek = useCallback(
    (targetSeconds: number) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(
          {
            source: "bingeapi_player_command",
            command: "seek",
            value: Math.floor(targetSeconds),
          },
          "*",
        );
      } catch {
        // ignore cross-origin postMessage errors
      }
    },
    [iframeRef],
  );

  useEffect(() => {
    if (!embedUrl || !mediaKey) return;

    const onMessage = (event: MessageEvent) => {
      const iframeWin = iframeRef.current?.contentWindow;
      if (iframeWin && event.source && event.source !== iframeWin) {
        return;
      }

      const parsed = parseEmbedPlayerMessage(event.data);
      if (!parsed) return;

      if (parsed.event === "duration" && parsed.seconds && parsed.seconds > 0) {
        durationRef.current = parsed.seconds;
      }

      if (parsed.event === "ended") {
        latestTimeRef.current = 0;
        lastUiSyncRef.current = 0;
        pendingResumeRef.current = null;
        writeStoredPosition(mediaKey, 0);
        setSavedSeconds(0);
        return;
      }

      // If we are waiting to restore a timestamp after a reload, handle seek first
      const pending = pendingResumeRef.current;
      if (pending) {
        const now = Date.now();
        if (now > pending.expiresAt) {
          pendingResumeRef.current = null;
        } else {
          // If the player already resumed near the target (e.g. via BingeAPI's bb:resume or our seek)
          if (
            (parsed.event === "time" || parsed.event === "seek") &&
            parsed.seconds !== null &&
            Math.abs(parsed.seconds - pending.target) <=
              RESUME_MATCH_TOLERANCE_SECONDS
          ) {
            pendingResumeRef.current = null;
            latestTimeRef.current = parsed.seconds;
            lastUiSyncRef.current = parsed.seconds;
            writeStoredPosition(mediaKey, parsed.seconds);
            setSavedSeconds(Math.floor(parsed.seconds));
            return;
          }

          // Trigger seek on BingeAPI once metadata/playback starts
          if (
            parsed.isBingeApi &&
            (parsed.event === "duration" ||
              parsed.event === "play" ||
              parsed.event === "time") &&
            pending.attempts < MAX_SEEK_ATTEMPTS &&
            now - pending.lastAttemptAt >= SEEK_RETRY_GAP_MS
          ) {
            pending.attempts += 1;
            pending.lastAttemptAt = now;
            sendBingeSeek(pending.target);
          }

          // Do not overwrite saved timestamp with 0 while waiting for seek
          return;
        }
      }

      // Normal playback tracking
      if (
        (parsed.event === "time" ||
          parsed.event === "timeupdate" ||
          parsed.event === "seek") &&
        parsed.seconds !== null &&
        parsed.seconds >= MIN_RESUME_SECONDS
      ) {
        const dur = durationRef.current;
        if (dur > 0 && parsed.seconds > Math.max(dur * 0.97, dur - 30)) {
          latestTimeRef.current = 0;
          lastUiSyncRef.current = 0;
          writeStoredPosition(mediaKey, 0);
          setSavedSeconds(0);
          return;
        }

        latestTimeRef.current = parsed.seconds;
        if (
          parsed.event === "seek" ||
          Math.abs(parsed.seconds - lastUiSyncRef.current) >=
            UI_UPDATE_STEP_SECONDS
        ) {
          lastUiSyncRef.current = parsed.seconds;
          writeStoredPosition(mediaKey, parsed.seconds);
          setSavedSeconds(Math.floor(parsed.seconds));
        }
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [embedUrl, mediaKey, iframeRef, sendBingeSeek, setSavedSeconds]);

  const handleReload = useCallback(() => {
    const target = Math.floor(latestTimeRef.current);
    if (target >= MIN_RESUME_SECONDS) {
      writeStoredPosition(mediaKey, target);
      setSavedSeconds(target);
      pendingResumeRef.current = {
        target,
        attempts: 0,
        lastAttemptAt: 0,
        expiresAt: Date.now() + PENDING_RESUME_TIMEOUT_MS,
      };
    } else {
      pendingResumeRef.current = null;
    }
    setReloadNonce((n) => n + 1);
  }, [mediaKey, setSavedSeconds]);

  const activeSavedSeconds =
    savedState.key === mediaKey ? savedState.seconds : 0;

  return {
    reloadNonce,
    resumeLabel: formatResumeTime(activeSavedSeconds),
    handleReload,
  };
}
