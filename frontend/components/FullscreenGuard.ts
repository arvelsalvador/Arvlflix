"use client";

import { useEffect } from "react";

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
};

export function syncFullscreenState(
  doc: FullscreenDocument,
  win: Pick<Window, "matchMedia" | "screen">,
  forcedState?: boolean,
): boolean {
  const isFullscreen =
    forcedState ?? Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

  if (isFullscreen) {
    doc.documentElement.dataset.fullscreen = "true";
    // Lock mobile browsers to landscape so they enter true full-bleed fullscreen instead of rotating inside portrait.
    if (win.matchMedia?.("(pointer: coarse)")?.matches) {
      const orientation = win.screen?.orientation as LockableOrientation | undefined;
      void orientation?.lock?.("landscape")?.catch(() => {});
    }
  } else {
    delete doc.documentElement.dataset.fullscreen;
    try {
      win.screen?.orientation?.unlock?.();
    } catch {
      // Ignore browsers that reject orientation unlock outside fullscreen.
    }
  }

  return isFullscreen;
}

export default function FullscreenGuard() {
  useEffect(() => {
    const doc = document as FullscreenDocument;
    const onChange = () => {
      syncFullscreenState(doc, window);
    };
    const onWebkitBegin = () => {
      syncFullscreenState(doc, window, true);
    };
    const onWebkitEnd = () => {
      syncFullscreenState(doc, window, false);
    };

    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    document.addEventListener("webkitbeginfullscreen", onWebkitBegin, true);
    document.addEventListener("webkitendfullscreen", onWebkitEnd, true);

    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
      document.removeEventListener("webkitbeginfullscreen", onWebkitBegin, true);
      document.removeEventListener("webkitendfullscreen", onWebkitEnd, true);
      syncFullscreenState(doc, window, false);
    };
  }, []);

  return null;
}
