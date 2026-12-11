import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectDeviceType,
  isTvExcludedPath,
  shouldAutoRedirectToTv,
  shouldShowDeviceFallback,
} from "./deviceDetection.ts";

test("detects Smart TV browsers across Android TV, Google TV, Fire TV, Tizen, and webOS", () => {
  const tvUserAgents = [
    "Mozilla/5.0 (Linux; Android 11; BRAVIA 4K VH2) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/98.0.4758.101 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 12; Chromecast HD Build/STTE.220920.015) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 10; Android TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.91 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7292) AppleWebKit/537.36 (KHTML, like Gecko) Silk/102.3.1 like Chrome/102.0.5005.125 Safari/537.36",
    "Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36",
    "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36 WebAppManager",
    "Mozilla/5.0 (Linux; Android 9; MIBOX4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/88.0.4324.181 Safari/537.36",
  ];

  for (const userAgent of tvUserAgents) {
    assert.equal(detectDeviceType({ userAgent }), "tv", `Expected tv for: ${userAgent}`);
  }
});

test("detects TV APK WebView bridge as tv", () => {
  assert.equal(
    detectDeviceType({
      userAgent: "Mozilla/5.0 (Linux; Android 11; Generic) AppleWebKit/537.36",
      hasTvAppBridge: true,
    }),
    "tv"
  );
});

test("detects Android phones and tablets as android, not tv", () => {
  const androidUAs = [
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  ];

  for (const userAgent of androidUAs) {
    assert.equal(detectDeviceType({ userAgent }), "android");
  }
});

test("detects iPhone and iPadOS as ios", () => {
  assert.equal(
    detectDeviceType({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
    }),
    "ios"
  );
  assert.equal(
    detectDeviceType({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
      platform: "MacIntel",
      maxTouchPoints: 5,
    }),
    "ios"
  );
});

test("detects desktop and laptop browsers as desktop", () => {
  const desktopUAs = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Firefox/127.0",
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  ];

  for (const userAgent of desktopUAs) {
    assert.equal(detectDeviceType({ userAgent }), "desktop");
  }
});

test("returns unknown for empty or unrecognizable user agents", () => {
  assert.equal(detectDeviceType({ userAgent: "" }), "unknown");
  assert.equal(detectDeviceType({ userAgent: "CustomClient/1.0" }), "unknown");
});

test("never auto-redirects /tv, /tv-app, or /sports/sportplus", () => {
  assert.equal(isTvExcludedPath("/tv"), true);
  assert.equal(isTvExcludedPath("/tv/movies"), true);
  assert.equal(isTvExcludedPath("/tv-app"), true);
  assert.equal(isTvExcludedPath("/sports/sportplus"), true);
  assert.equal(isTvExcludedPath("/"), false);
  assert.equal(isTvExcludedPath("/movies"), false);

  assert.equal(
    shouldAutoRedirectToTv({
      pathname: "/tv-app",
      storedMode: null,
      deviceType: "tv",
    }),
    false
  );
});

test("auto-redirects detected Smart TVs unless user explicitly chose standard mode", () => {
  assert.equal(
    shouldAutoRedirectToTv({
      pathname: "/",
      storedMode: null,
      deviceType: "tv",
    }),
    true
  );
  assert.equal(
    shouldAutoRedirectToTv({
      pathname: "/",
      storedMode: "standard",
      deviceType: "tv",
    }),
    false
  );
  assert.equal(
    shouldAutoRedirectToTv({
      pathname: "/",
      search: "?tv=1",
      storedMode: "standard",
      deviceType: "desktop",
    }),
    true
  );
  assert.equal(
    shouldAutoRedirectToTv({
      pathname: "/",
      storedMode: null,
      deviceType: "desktop",
    }),
    false
  );
  assert.equal(
    shouldAutoRedirectToTv({
      pathname: "/",
      storedMode: null,
      deviceType: "android",
    }),
    false
  );
  assert.equal(
    shouldAutoRedirectToTv({
      pathname: "/",
      storedMode: null,
      deviceType: "ios",
    }),
    false
  );
});

test("shows device choice fallback only when detection is unknown and no choice is saved", () => {
  assert.equal(
    shouldShowDeviceFallback({
      pathname: "/",
      storedMode: null,
      deviceType: "unknown",
    }),
    true
  );
  assert.equal(
    shouldShowDeviceFallback({
      pathname: "/",
      storedMode: "standard",
      deviceType: "unknown",
    }),
    false
  );
  assert.equal(
    shouldShowDeviceFallback({
      pathname: "/",
      storedMode: "tv",
      deviceType: "unknown",
    }),
    false
  );
  assert.equal(
    shouldShowDeviceFallback({
      pathname: "/",
      storedMode: null,
      deviceType: "desktop",
    }),
    false
  );
  assert.equal(
    shouldShowDeviceFallback({
      pathname: "/tv-app",
      storedMode: null,
      deviceType: "unknown",
    }),
    false
  );
});
