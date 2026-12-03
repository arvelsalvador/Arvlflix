import { useCallback, useEffect, useSyncExternalStore } from "react";

export const LOW_END_MODE_STORAGE_KEY = "arvlflix_low_end_mode";
export const DEFAULT_LOW_END_MODE = false;
/** Reduced torrent stats polling interval (ms) when Low End Devices mode is ON */
export const LOW_END_STATS_POLL_MS = 7000;
/** Throttle interval (ms) for player onTimeUpdate re-renders when Low End Devices mode is ON */
export const LOW_END_TIME_UPDATE_THROTTLE_MS = 1000;

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedValue = DEFAULT_LOW_END_MODE;

function applyLowEndDocumentAttr(enabled: boolean): void {
  if (typeof document === "undefined") return;
  if (enabled) {
    document.documentElement.dataset.lowEndMode = "true";
  } else {
    delete document.documentElement.dataset.lowEndMode;
  }
}

function subscribeLowEndMode(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOW_END_MODE_STORAGE_KEY) {
      applyLowEndDocumentAttr(getLowEndModeSnapshot());
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function getLowEndModeSnapshot(): boolean {
  try {
    const raw = window.localStorage.getItem(LOW_END_MODE_STORAGE_KEY);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    cachedValue = raw === "true" ? true : raw === "false" ? false : DEFAULT_LOW_END_MODE;
    return cachedValue;
  } catch {
    return DEFAULT_LOW_END_MODE;
  }
}

function getServerLowEndModeSnapshot(): boolean {
  return DEFAULT_LOW_END_MODE;
}

export function saveLowEndMode(next: boolean): void {
  const raw = next ? "true" : "false";
  try {
    window.localStorage.setItem(LOW_END_MODE_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedValue = next;
  } catch {
    cachedValue = next;
  }
  applyLowEndDocumentAttr(next);
  listeners.forEach((listener) => listener());
}

export function useLowEndMode() {
  const lowEndMode = useSyncExternalStore(
    subscribeLowEndMode,
    getLowEndModeSnapshot,
    getServerLowEndModeSnapshot
  );

  useEffect(() => {
    applyLowEndDocumentAttr(lowEndMode);
  }, [lowEndMode]);

  const setLowEndMode = useCallback((next: boolean) => {
    saveLowEndMode(next);
  }, []);

  const toggleLowEndMode = useCallback(() => {
    saveLowEndMode(!getLowEndModeSnapshot());
  }, []);

  return { lowEndMode, setLowEndMode, toggleLowEndMode };
}
