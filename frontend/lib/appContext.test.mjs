import assert from "node:assert/strict";
import { test } from "node:test";
import {
  APP_CONTEXT_STORAGE_KEY,
  getAppContext,
  getAppRouteRedirect,
  getBrowserAppDownloadPrompt,
  getUiVisibility,
  resolveAppContext,
  shouldShowBrowserDeviceFallback,
} from "./appContext.ts";

test("resolveAppContext detects tv-app from query flag, UA token, bridge, or stored context", () => {
  assert.equal(resolveAppContext({ search: "?app=tv" }), "tv-app");
  assert.equal(
    resolveAppContext({
      userAgent: "Mozilla/5.0 (Linux; Android 11; SHIELD) AppleWebKit/537.36 ArvlFlixTV",
    }),
    "tv-app"
  );
  assert.equal(resolveAppContext({ hasTvAppBridge: true }), "tv-app");
  assert.equal(resolveAppContext({ storedContext: "tv-app" }), "tv-app");
});

test("resolveAppContext detects phone-app from query flag, UA token, bridge, stored context, or standalone mobile PWA", () => {
  assert.equal(resolveAppContext({ search: "?app=mobile" }), "phone-app");
  assert.equal(resolveAppContext({ search: "?app=phone" }), "phone-app");
  assert.equal(
    resolveAppContext({
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 ArvlFlixMobile",
    }),
    "phone-app"
  );
  assert.equal(resolveAppContext({ hasMobileAppBridge: true }), "phone-app");
  assert.equal(resolveAppContext({ storedContext: "phone-app" }), "phone-app");
  assert.equal(
    resolveAppContext({
      isStandalone: true,
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36",
    }),
    "phone-app"
  );
  assert.equal(
    resolveAppContext({
      isStandalone: true,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1",
    }),
    "phone-app"
  );
});

test("resolveAppContext defaults to browser and lets ?app=browser override stored context", () => {
  assert.equal(
    resolveAppContext({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36",
    }),
    "browser"
  );
  assert.equal(
    resolveAppContext({
      search: "?app=browser",
      storedContext: "tv-app",
    }),
    "browser"
  );
  // Desktop standalone PWA stays browser so desktop users aren't misclassified as phone-app
  assert.equal(
    resolveAppContext({
      isStandalone: true,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36",
    }),
    "browser"
  );
});

test("getAppContext persists detected app context in localStorage across page navigations", () => {
  const storage = new Map();
  const prevWindow = globalThis.window;

  globalThis.window = {
    location: { search: "?app=mobile" },
    navigator: {
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36",
      platform: "Linux armv8l",
      maxTouchPoints: 5,
    },
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
  };

  try {
    assert.equal(getAppContext(), "phone-app");
    assert.equal(storage.get(APP_CONTEXT_STORAGE_KEY), "phone-app");

    // Subsequent page without ?app=mobile still resolves to phone-app via localStorage
    globalThis.window.location.search = "";
    assert.equal(getAppContext(), "phone-app");

    // Explicit ?app=browser clears persisted app context
    globalThis.window.location.search = "?app=browser";
    assert.equal(getAppContext(), "browser");
    assert.equal(storage.has(APP_CONTEXT_STORAGE_KEY), false);
  } finally {
    globalThis.window = prevWindow;
  }
});

test("getUiVisibility hides all download, TV-app, chooser, and exit buttons inside tv-app", () => {
  const tvApp = getUiVisibility("tv-app", "tv");
  assert.deepEqual(tvApp, {
    showDownloadAppButton: false,
    showGetTvAppLink: false,
    showTvModeButton: false,
    showLeaveTvModeButton: false,
    showDeviceChooserFallback: false,
  });
});

test("getUiVisibility hides TV Mode, Get the TV app, and Download App inside phone-app", () => {
  const phoneApp = getUiVisibility("phone-app", "android");
  assert.deepEqual(phoneApp, {
    showDownloadAppButton: false,
    showGetTvAppLink: false,
    showTvModeButton: false,
    showLeaveTvModeButton: false,
    showDeviceChooserFallback: false,
  });
});

test("getUiVisibility keeps browser behavior (TV Mode only on TV browsers, Download App & TV link visible)", () => {
  assert.deepEqual(getUiVisibility("browser", "desktop"), {
    showDownloadAppButton: true,
    showGetTvAppLink: true,
    showTvModeButton: false,
    showLeaveTvModeButton: true,
    showDeviceChooserFallback: false,
  });

  assert.deepEqual(getUiVisibility("browser", "android"), {
    showDownloadAppButton: true,
    showGetTvAppLink: true,
    showTvModeButton: false,
    showLeaveTvModeButton: true,
    showDeviceChooserFallback: false,
  });

  assert.deepEqual(getUiVisibility("browser", "tv"), {
    showDownloadAppButton: true,
    showGetTvAppLink: true,
    showTvModeButton: true,
    showLeaveTvModeButton: true,
    showDeviceChooserFallback: false,
  });
});

test("getAppRouteRedirect enforces route locking per app context", () => {
  // tv-app always redirects main site and /tv-app into /tv, even if storedMode was standard
  assert.equal(
    getAppRouteRedirect({
      appContext: "tv-app",
      pathname: "/",
      storedMode: "standard",
      deviceType: "tv",
    }),
    "/tv"
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "tv-app",
      pathname: "/tv-app",
      storedMode: null,
      deviceType: "tv",
    }),
    "/tv"
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "tv-app",
      pathname: "/tv/movies",
      storedMode: null,
      deviceType: "tv",
    }),
    null
  );

  // phone-app locks users into /mobile and redirects /, /tv, /tv/*, and /tv-app to /mobile
  assert.equal(
    getAppRouteRedirect({
      appContext: "phone-app",
      pathname: "/tv",
      storedMode: "tv",
      deviceType: "tv",
    }),
    "/mobile"
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "phone-app",
      pathname: "/tv/movies",
      storedMode: "tv",
      deviceType: "android",
    }),
    "/mobile"
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "phone-app",
      pathname: "/tv-app",
      storedMode: null,
      deviceType: "android",
    }),
    "/mobile"
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "phone-app",
      pathname: "/",
      search: "?tv=1",
      storedMode: "tv",
      deviceType: "tv",
    }),
    "/mobile"
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "phone-app",
      pathname: "/mobile",
      storedMode: null,
      deviceType: "android",
    }),
    null
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "phone-app",
      pathname: "/mobile/watch/movie/123",
      storedMode: null,
      deviceType: "android",
    }),
    null
  );

  // browser visitors are never auto-redirected regardless of device or stored mode
  assert.equal(
    getAppRouteRedirect({
      appContext: "browser",
      pathname: "/",
      storedMode: null,
      deviceType: "tv",
    }),
    null
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "browser",
      pathname: "/",
      storedMode: "tv",
      deviceType: "tv",
    }),
    null
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "browser",
      pathname: "/",
      storedMode: null,
      deviceType: "android",
    }),
    null
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "browser",
      pathname: "/",
      storedMode: null,
      deviceType: "ios",
    }),
    null
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "browser",
      pathname: "/tv-app",
      storedMode: null,
      deviceType: "tv",
    }),
    null
  );
  assert.equal(
    getAppRouteRedirect({
      appContext: "browser",
      pathname: "/mobile",
      storedMode: null,
      deviceType: "tv",
    }),
    null
  );
});

test("getBrowserAppDownloadPrompt shows phone or TV APK prompt only in browser on matching devices", () => {
  // Phone (Android & iPhone) in browser -> phone prompt
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/",
      deviceType: "android",
    }),
    "phone"
  );
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/movies",
      deviceType: "ios",
    }),
    "phone"
  );

  // Smart TV in browser -> tv prompt
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/",
      deviceType: "tv",
    }),
    "tv"
  );

  // Desktop / laptop / unknown -> no prompt
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/",
      deviceType: "desktop",
    }),
    null
  );
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/",
      deviceType: "unknown",
    }),
    null
  );

  // Never show inside installed phone-app or tv-app
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "phone-app",
      pathname: "/",
      deviceType: "android",
    }),
    null
  );
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "tv-app",
      pathname: "/",
      deviceType: "tv",
    }),
    null
  );

  // Dismissed or non-main-site routes -> no prompt
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/",
      deviceType: "android",
      dismissed: true,
    }),
    null
  );
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/tv-app",
      deviceType: "tv",
    }),
    null
  );
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/tv",
      deviceType: "tv",
    }),
    null
  );
  assert.equal(
    getBrowserAppDownloadPrompt({
      appContext: "browser",
      pathname: "/mobile",
      deviceType: "android",
    }),
    null
  );
});

test("device chooser fallback only shows in browser context for unknown devices", () => {
  assert.equal(
    shouldShowBrowserDeviceFallback({
      appContext: "tv-app",
      pathname: "/",
      storedMode: null,
      deviceType: "unknown",
    }),
    false
  );
  assert.equal(
    shouldShowBrowserDeviceFallback({
      appContext: "phone-app",
      pathname: "/",
      storedMode: null,
      deviceType: "unknown",
    }),
    false
  );
  assert.equal(
    shouldShowBrowserDeviceFallback({
      appContext: "browser",
      pathname: "/",
      storedMode: null,
      deviceType: "unknown",
    }),
    true
  );
});
