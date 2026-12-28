import { useSyncExternalStore } from "react";
import type { DeviceType, StoredDeviceMode } from "./deviceDetection";

export type AppContext = "tv-app" | "phone-app" | "browser";

export const APP_CONTEXT_STORAGE_KEY = "arvlflix_app_context";

export interface AppContextSignals {
  search?: string;
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  hasTvAppBridge?: boolean;
  hasMobileAppBridge?: boolean;
  isStandalone?: boolean;
  storedContext?: string | null;
}

const TV_APP_UA_TOKEN = /\bArvlFlixTV\b/i;
const MOBILE_APP_UA_TOKEN = /\bArvlFlixMobile\b/i;
const SMART_TV_UA_HINT =
  /Android\s*TV|Google\s*TV|GoogleTV|Smart[- ]?TV|SMART-TV|HbbTV|Web0S|webOS|NetCast|BRAVIA|MIBOX|SHIELD|ADT-\d|Fire\s*TV|FireTV|\bAFT[A-Z0-9]{1,5}\b|Chromecast|CrKey|Roku|AppleTV|Viera|AQUOS|Hisense|VIDAA|PlayStation|Xbox|Nintendo|Leanback|TV\s+Safari|Large\s+Screen|Opera\s+TV|InettvBrowser|DLNADOC|CE-HTML|Android.*?\bTV\b/i;

function parseAppQueryFlag(search?: string): AppContext | null {
  if (!search) return null;
  const match = /[?&]app=([^&#]+)/i.exec(search);
  if (!match) return null;
  const value = decodeURIComponent(match[1]).trim().toLowerCase();
  if (value === "tv" || value === "tv-app") return "tv-app";
  if (value === "mobile" || value === "phone" || value === "phone-app") {
    return "phone-app";
  }
  if (value === "browser" || value === "web") return "browser";
  return null;
}

function isMobilePhoneOrTablet(
  ua: string,
  platform = "",
  maxTouchPoints = 0
): boolean {
  if (!ua || SMART_TV_UA_HINT.test(ua)) return false;
  if (/iPad|iPhone|iPod/i.test(ua) || (platform === "MacIntel" && maxTouchPoints > 1)) {
    return true;
  }
  return /\bAndroid\b/i.test(ua);
}

export function resolveAppContext(signals: AppContextSignals): AppContext {
  const queryContext = parseAppQueryFlag(signals.search);
  if (queryContext) return queryContext;

  const ua = signals.userAgent || "";
  if (signals.hasTvAppBridge || TV_APP_UA_TOKEN.test(ua)) {
    return "tv-app";
  }
  if (signals.hasMobileAppBridge || MOBILE_APP_UA_TOKEN.test(ua)) {
    return "phone-app";
  }

  if (signals.storedContext === "tv-app" || signals.storedContext === "phone-app") {
    return signals.storedContext;
  }

  if (
    signals.isStandalone &&
    isMobilePhoneOrTablet(ua, signals.platform, signals.maxTouchPoints)
  ) {
    return "phone-app";
  }

  return "browser";
}

export function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mqStandalone = window.matchMedia?.("(display-mode: standalone)").matches;
  const iosStandalone =
    "standalone" in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mqStandalone || iosStandalone);
}

export function getAppContext(): AppContext {
  if (typeof window === "undefined") return "browser";

  const win = window as Window & {
    ArvlFlixTvApp?: unknown;
    ArvlFlixMobileApp?: unknown;
  };
  const search = window.location?.search || "";
  let storedContext: string | null = null;
  try {
    storedContext = window.localStorage.getItem(APP_CONTEXT_STORAGE_KEY);
  } catch {
    storedContext = null;
  }

  const context = resolveAppContext({
    search,
    userAgent: window.navigator?.userAgent || "",
    platform: window.navigator?.platform || "",
    maxTouchPoints: window.navigator?.maxTouchPoints ?? 0,
    hasTvAppBridge: Boolean(win.ArvlFlixTvApp),
    hasMobileAppBridge: Boolean(win.ArvlFlixMobileApp),
    isStandalone: detectStandalone(),
    storedContext,
  });

  try {
    const queryFlag = parseAppQueryFlag(search);
    if (queryFlag === "browser") {
      window.localStorage.removeItem(APP_CONTEXT_STORAGE_KEY);
    } else if (context === "tv-app" || context === "phone-app") {
      window.localStorage.setItem(APP_CONTEXT_STORAGE_KEY, context);
    }
  } catch {
    // Ignore storage restrictions
  }

  return context;
}

export interface UiVisibility {
  showDownloadAppButton: boolean;
  showGetTvAppLink: boolean;
  showTvModeButton: boolean;
  showLeaveTvModeButton: boolean;
  showDeviceChooserFallback: boolean;
}

export function getUiVisibility(
  appContext: AppContext,
  deviceType: DeviceType
): UiVisibility {
  if (appContext === "tv-app") {
    return {
      showDownloadAppButton: false,
      showGetTvAppLink: false,
      showTvModeButton: false,
      showLeaveTvModeButton: false,
      showDeviceChooserFallback: false,
    };
  }

  if (appContext === "phone-app") {
    return {
      showDownloadAppButton: false,
      showGetTvAppLink: false,
      showTvModeButton: false,
      showLeaveTvModeButton: false,
      showDeviceChooserFallback: false,
    };
  }

  return {
    showDownloadAppButton: true,
    showGetTvAppLink: true,
    showTvModeButton: deviceType === "tv",
    showLeaveTvModeButton: true,
    showDeviceChooserFallback: deviceType === "unknown",
  };
}

export function isTvModePath(pathname: string): boolean {
  const path = pathname || "/";
  return path === "/tv" || path.startsWith("/tv/");
}

export function isTvAppDownloadPath(pathname: string): boolean {
  const path = pathname || "/";
  return path === "/tv-app" || path.startsWith("/tv-app/");
}

export function isMobileAppPath(pathname: string): boolean {
  const path = pathname || "/";
  return path === "/mobile" || path.startsWith("/mobile/");
}

function isSportplusPath(pathname: string): boolean {
  const path = pathname || "/";
  return path === "/sports/sportplus" || path.startsWith("/sports/sportplus/");
}

function hasTvQueryParam(search: string): boolean {
  return /[?&]tv=1(?:&|$)/.test(search || "");
}

export interface AppRouteDecisionInput {
  appContext: AppContext;
  pathname: string;
  search?: string;
  storedMode: StoredDeviceMode;
  deviceType: DeviceType;
}

export type AppDownloadPromptTarget = "phone" | "tv" | null;

export interface AppDownloadPromptInput {
  appContext: AppContext;
  pathname: string;
  deviceType: DeviceType;
  dismissed?: boolean;
}

export function getAppRouteRedirect({
  appContext,
  pathname,
}: AppRouteDecisionInput): "/tv" | "/mobile" | "/" | null {
  const path = pathname || "/";

  if (appContext === "tv-app") {
    if (isTvModePath(path) || isSportplusPath(path)) return null;
    // Always lock TV app users into TV Mode (including /tv-app and main site routes)
    return "/tv";
  }

  if (appContext === "phone-app") {
    if (isMobileAppPath(path) || isSportplusPath(path)) {
      return null;
    }
    // Always lock Phone APK users into the dedicated Mobile App UI
    return "/mobile";
  }

  // Normal browser visitors stay on the main website (no auto-redirect)
  return null;
}

export function getBrowserAppDownloadPrompt({
  appContext,
  pathname,
  deviceType,
  dismissed = false,
}: AppDownloadPromptInput): AppDownloadPromptTarget {
  if (dismissed || appContext !== "browser") return null;
  const path = pathname || "/";
  if (
    isTvModePath(path) ||
    isTvAppDownloadPath(path) ||
    isMobileAppPath(path) ||
    isSportplusPath(path)
  ) {
    return null;
  }
  if (deviceType === "tv") return "tv";
  if (deviceType === "android" || deviceType === "ios") return "phone";
  return null;
}

export function shouldShowBrowserDeviceFallback({
  appContext,
  pathname,
  search = "",
  storedMode,
  deviceType,
}: AppRouteDecisionInput): boolean {
  if (appContext !== "browser") return false;
  const path = pathname || "/";
  if (
    isTvModePath(path) ||
    isTvAppDownloadPath(path) ||
    isMobileAppPath(path) ||
    isSportplusPath(path)
  ) {
    return false;
  }
  if (hasTvQueryParam(search)) return false;
  if (storedMode === "tv" || storedMode === "standard") return false;
  return deviceType === "unknown";
}

function subscribeNoop() {
  return () => {};
}

export function useAppContext(): AppContext {
  return useSyncExternalStore(
    subscribeNoop,
    getAppContext,
    (): AppContext => "browser"
  );
}
