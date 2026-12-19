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
let autoDetectChecked = false;

export interface AutoLowEndEnv {
  storedValue: string | null;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  isMobile?: boolean;
  isPhoneApp?: boolean;
  saveData?: boolean;
  effectiveType?: string;
}

export function shouldAutoEnableLowEndMode(env: AutoLowEndEnv): boolean {
  if (env.storedValue === "true" || env.storedValue === "false") return false;
  const mem = typeof env.deviceMemory === "number" ? env.deviceMemory : 0;
  const cores = typeof env.hardwareConcurrency === "number" ? env.hardwareConcurrency : 0;
  const mobile = Boolean(env.isMobile || env.isPhoneApp);
  if (mem > 0 && mem <= 2) return true;
  if (mobile && mem > 0 && mem <= 4) return true;
  if (mobile && cores > 0 && cores <= 4) return true;
  if (env.saveData === true) return true;
  const eff = String(env.effectiveType || "").toLowerCase();
  if (mobile && (eff === "slow-2g" || eff === "2g" || eff === "3g")) return true;
  return false;
}

function detectLowEndDeviceOnce(storedValue: string | null): boolean {
  if (autoDetectChecked || typeof window === "undefined") return false;
  autoDetectChecked = true;
  if (storedValue === "true" || storedValue === "false") return false;
  try {
    const nav = window.navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean; effectiveType?: string };
      mozConnection?: { saveData?: boolean; effectiveType?: string };
      webkitConnection?: { saveData?: boolean; effectiveType?: string };
    };
    const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    const ua = nav.userAgent || "";
    const isPhoneApp =
      Boolean((window as Window & { ArvlFlixMobileApp?: unknown }).ArvlFlixMobileApp) ||
      /\bArvlFlixMobile\b/i.test(ua);
    const isMobile =
      isPhoneApp ||
      /android|iphone|ipod|mobile/i.test(ua) ||
      (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 767px)").matches);

    if (
      shouldAutoEnableLowEndMode({
        storedValue,
        deviceMemory: nav.deviceMemory,
        hardwareConcurrency: nav.hardwareConcurrency,
        isMobile,
        isPhoneApp,
        saveData: Boolean(conn?.saveData),
        effectiveType: conn?.effectiveType,
      })
    ) {
      window.localStorage.setItem(LOW_END_MODE_STORAGE_KEY, "true");
      applyLowEndDocumentAttr(true);
      return true;
    }
  } catch {
    // Ignore storage/navigator errors
  }
  return false;
}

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
    let raw = window.localStorage.getItem(LOW_END_MODE_STORAGE_KEY);
    if (raw === null && detectLowEndDeviceOnce(raw)) {
      raw = "true";
    }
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
