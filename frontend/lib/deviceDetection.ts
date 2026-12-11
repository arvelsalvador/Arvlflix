import { useSyncExternalStore } from "react";

export type DeviceType = "tv" | "android" | "ios" | "desktop" | "unknown";
export type StoredDeviceMode = "tv" | "standard" | null;

export const TV_MODE_STORAGE_KEY = "arvlflix_mode";

export interface DeviceSignals {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  hasTvAppBridge?: boolean;
}

const SMART_TV_UA_PATTERN =
  /Android\s*TV|Google\s*TV|GoogleTV|Smart[- ]?TV|SMART-TV|HbbTV|Web0S|webOS|NetCast|BRAVIA|MIBOX|SHIELD|ADT-\d|Fire\s*TV|FireTV|\bAFT[A-Z0-9]{1,5}\b|Chromecast|CrKey|Roku|AppleTV|Viera|AQUOS|Hisense|VIDAA|PlayStation|Xbox|Nintendo|Leanback|TV\s+Safari|Large\s+Screen|Opera\s+TV|InettvBrowser|DLNADOC|CE-HTML|Android.*?\bTV\b/i;

const TIZEN_TV_PATTERN = /\bTizen\b/i;
const MOBILE_TOKEN_PATTERN = /\bMobile\b|\bPhone\b/i;
const IOS_UA_PATTERN = /iPad|iPhone|iPod/i;
const ANDROID_UA_PATTERN = /\bAndroid\b/i;
const DESKTOP_OS_PATTERN =
  /\bWindows\b|Macintosh|Mac OS X|\bCrOS\b|\bLinux\b|\bX11\b|\bUbuntu\b|\bFedora\b/i;

export function detectDeviceType(signals: DeviceSignals): DeviceType {
  if (signals.hasTvAppBridge) return "tv";

  const ua = (signals.userAgent || "").trim();
  const platform = signals.platform || "";
  const maxTouchPoints = signals.maxTouchPoints ?? 0;

  if (!ua) return "unknown";

  if (
    SMART_TV_UA_PATTERN.test(ua) ||
    (TIZEN_TV_PATTERN.test(ua) && !MOBILE_TOKEN_PATTERN.test(ua))
  ) {
    return "tv";
  }

  if (IOS_UA_PATTERN.test(ua) || (platform === "MacIntel" && maxTouchPoints > 1)) {
    return "ios";
  }

  if (ANDROID_UA_PATTERN.test(ua)) {
    return "android";
  }

  if (DESKTOP_OS_PATTERN.test(ua)) {
    return "desktop";
  }

  return "unknown";
}

export function getClientDeviceType(): DeviceType {
  if (typeof window === "undefined") return "desktop";
  const win = window as Window & { ArvlFlixTvApp?: unknown };
  return detectDeviceType({
    userAgent: window.navigator?.userAgent || "",
    platform: window.navigator?.platform || "",
    maxTouchPoints: window.navigator?.maxTouchPoints ?? 0,
    hasTvAppBridge: Boolean(win.ArvlFlixTvApp),
  });
}

export function isTvExcludedPath(pathname: string): boolean {
  const path = pathname || "/";
  return (
    path === "/tv" ||
    path.startsWith("/tv/") ||
    path === "/tv-app" ||
    path.startsWith("/tv-app/") ||
    path === "/sports/sportplus" ||
    path.startsWith("/sports/sportplus/")
  );
}

export function hasTvQueryFlag(search: string): boolean {
  return /[?&]tv=1(?:&|$)/.test(search || "");
}

export function readStoredDeviceMode(): StoredDeviceMode {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TV_MODE_STORAGE_KEY);
    if (raw === "tv" || raw === "standard") return raw;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredDeviceMode(mode: "tv" | "standard"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TV_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors (private browsing / restricted WebView)
  }
}

export interface DeviceRoutingContext {
  pathname: string;
  search?: string;
  storedMode: StoredDeviceMode;
  deviceType: DeviceType;
}

export function shouldAutoRedirectToTv({
  pathname,
  search = "",
  storedMode,
  deviceType,
}: DeviceRoutingContext): boolean {
  if (isTvExcludedPath(pathname)) return false;
  if (hasTvQueryFlag(search)) return true;
  if (storedMode === "standard") return false;
  if (storedMode === "tv") return true;
  return deviceType === "tv";
}

export function shouldShowDeviceFallback({
  pathname,
  search = "",
  storedMode,
  deviceType,
}: DeviceRoutingContext): boolean {
  if (isTvExcludedPath(pathname)) return false;
  if (hasTvQueryFlag(search)) return false;
  if (storedMode === "tv" || storedMode === "standard") return false;
  return deviceType === "unknown";
}

function subscribeNoop() {
  return () => {};
}

export function useDeviceType(): DeviceType {
  return useSyncExternalStore(
    subscribeNoop,
    getClientDeviceType,
    (): DeviceType => "desktop"
  );
}
