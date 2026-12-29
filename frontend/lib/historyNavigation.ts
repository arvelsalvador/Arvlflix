"use client";

import { useEffect, useRef } from "react";

function getCurrentRelativeUrl(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.pathname}${window.location.search}`;
}

function hasStateFlag(state: unknown, stateKey: string): boolean {
  return Boolean(
    state &&
      typeof state === "object" &&
      (state as Record<string, unknown>)[stateKey] === true
  );
}

/**
 * Clears an active modal's history flag in-place so closing the modal to
 * navigate away does not trigger an asynchronous `window.history.back()` race
 * against `router.push` / `router.replace`.
 * Returns true if a modal history entry was present and consumed.
 */
export function consumeModalHistoryEntry(stateKey: string): boolean {
  if (typeof window === "undefined") return false;
  if (!hasStateFlag(window.history.state, stateKey)) return false;
  try {
    const rest = { ...(window.history.state as Record<string, unknown>) };
    delete rest[stateKey];
    window.history.replaceState(rest, "", window.location.href);
    return true;
  } catch {
    return false;
  }
}

/**
 * Push a same-route URL change onto browser/WebView history while preserving
 * Next.js's existing history state. Skips duplicate entries.
 */
export function pushUrlHistory(nextUrl: string): boolean {
  if (typeof window === "undefined") return false;
  if (!nextUrl || nextUrl === getCurrentRelativeUrl()) return false;
  try {
    window.history.pushState(window.history.state ?? null, "", nextUrl);
    return true;
  } catch {
    return false;
  }
}

/**
 * Replace the current URL while preserving Next.js's existing history state.
 */
export function replaceUrlHistory(nextUrl: string): boolean {
  if (typeof window === "undefined") return false;
  if (!nextUrl || nextUrl === getCurrentRelativeUrl()) return false;
  try {
    window.history.replaceState(window.history.state ?? null, "", nextUrl);
    return true;
  } catch {
    return false;
  }
}

/**
 * Keeps an in-page modal/overlay aligned with the browser & hardware Back button:
 * - Opening pushes a history entry on the current URL.
 * - Pressing Back pops that entry and closes the modal instead of leaving the page.
 * - Closing via UI pops the entry only if it is still on top of history.
 */
export function useModalBackHistory(
  isOpen: boolean,
  onClose: () => void,
  stateKey: string
): void {
  const onCloseRef = useRef(onClose);
  const pushedRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;

    closedByPopstateRef.current = false;

    if (!hasStateFlag(window.history.state, stateKey)) {
      try {
        const baseState =
          window.history.state && typeof window.history.state === "object"
            ? (window.history.state as Record<string, unknown>)
            : {};
        window.history.pushState(
          { ...baseState, [stateKey]: true },
          "",
          window.location.href
        );
        pushedRef.current = true;
      } catch {
        pushedRef.current = false;
      }
    } else {
      pushedRef.current = true;
    }

    const handlePopState = () => {
      if (!hasStateFlag(window.history.state, stateKey)) {
        closedByPopstateRef.current = true;
        pushedRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (pushedRef.current && !closedByPopstateRef.current) {
        pushedRef.current = false;
        if (hasStateFlag(window.history.state, stateKey)) {
          try {
            window.history.back();
          } catch {
            // Ignore history errors
          }
        }
      }
    };
  }, [isOpen, stateKey]);
}
