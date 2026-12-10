"use client";

import { useEffect, type RefObject } from "react";
import {
  findNextTvFocusTarget,
  shouldHandleTvRemoteKey,
  shouldIgnoreTvArrowKey,
  type FocusRect,
  type TvDirection,
} from "@/lib/tvNavigation";

const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';

const KEY_DIRECTIONS: Record<string, TvDirection> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

function isEnabledAndVisible(element: HTMLElement): boolean {
  if (
    element.matches(":disabled") ||
    element.closest(
      "[hidden], [inert], [aria-hidden='true'], [aria-disabled='true']",
    )
  ) {
    return false;
  }

  const style = window.getComputedStyle(element);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    element.getClientRects().length > 0
  );
}

function toFocusRect(element: HTMLElement): FocusRect {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
  };
}

const TV_USER_AGENT_RE =
  /SmartTV|Tizen|Web0S|webOS|GoogleTV|Android TV|BRAVIA|AFT[A-Z]|FireTV|AppleTV|CrKey|Roku|Viera|NetCast|HbbTV|PlayStation|Xbox/i;

export function useTvRemoteNavigation(
  rootRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const isTvBrowser =
      typeof navigator !== "undefined" &&
      TV_USER_AGENT_RE.test(navigator.userAgent);

    const fromTvMode =
      typeof window !== "undefined" &&
      (window.location.search.indexOf("from=tv") !== -1 ||
        (() => {
          try {
            return window.localStorage.getItem("arvlflix_tv_mode") === "1";
          } catch {
            return false;
          }
        })());

    if (isTvBrowser || fromTvMode) {
      document.documentElement.setAttribute("data-tv-mode", "true");
    }

    // Skip DOM mutation scanning on touch-first mobile phones (no D-pad/keyboard focus needed).
    const isCoarseTouchOnly =
      !isTvBrowser &&
      !fromTvMode &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(pointer: coarse) and (max-width: 768px)").matches;
    if (isCoarseTouchOnly) return;

    let autoFocusedPrimaryPlay = false;
    const focusPrimaryPlayIfReady = () => {
      if (!fromTvMode || autoFocusedPrimaryPlay) return;
      const playBtn = root.querySelector<HTMLElement>("[data-tv-primary-play]");
      if (playBtn && isEnabledAndVisible(playBtn)) {
        autoFocusedPrimaryPlay = true;
        playBtn.focus();
      }
    };

    const markFocusableElements = (container: ParentNode & Node) => {
      if (
        container instanceof HTMLElement &&
        container.matches(FOCUSABLE_SELECTOR)
      ) {
        container.setAttribute("data-tv-focusable", "");
      }

      container
        .querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        .forEach((element) => element.setAttribute("data-tv-focusable", ""));
      focusPrimaryPlayIfReady();
    };

    markFocusableElements(document.body);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) markFocusableElements(node);
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const modalScopes = Array.from(
        document.querySelectorAll<HTMLElement>(
          "[data-tv-focus-scope][aria-modal='true']",
        ),
      );
      const modalScope = modalScopes.find(isEnabledAndVisible);
      if (
        !shouldHandleTvRemoteKey(
          isEnabledAndVisible(root),
          root.contains(target),
          Boolean(modalScope),
        )
      ) {
        return;
      }

      // Smart TV remote OK/Select and Back hardware keys
      const isEditable =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        (target instanceof HTMLElement && target.isContentEditable);

      if (event.key === "Select" && !isEditable) {
        const focused = target.closest<HTMLElement>("[data-tv-focusable]");
        if (focused) {
          event.preventDefault();
          focused.click();
          return;
        }
      }

      const legacyCode = event.keyCode || event.which || 0;
      const isTvBackKey =
        event.key === "GoBack" ||
        event.key === "BrowserBack" ||
        event.key === "XF86Back" ||
        legacyCode === 10009 ||
        legacyCode === 461 ||
        (fromTvMode && (event.key === "Escape" || event.key === "Backspace"));

      if (isTvBackKey && !isEditable && !modalScope) {
        event.preventDefault();
        window.history.back();
        return;
      }

      const direction = KEY_DIRECTIONS[event.key];
      const disabledTarget = target.closest(
        ":disabled, [aria-disabled='true']",
      );
      if (
        shouldIgnoreTvArrowKey({
          key: event.key,
          defaultPrevented: event.defaultPrevented,
          isComposing: event.isComposing,
          targetTagName: target.tagName,
          targetIsContentEditable:
            target instanceof HTMLElement && target.isContentEditable,
          targetDisabled: Boolean(disabledTarget),
          targetIsNativeMediaControl: Boolean(target.closest("video, audio")),
        }) ||
        !direction
      ) {
        return;
      }

      const current = target.closest<HTMLElement>("[data-tv-focusable]");
      const currentScope = current?.closest<HTMLElement>(
        "[data-tv-focus-scope]",
      );
      const scope =
        modalScope ??
        (currentScope &&
        (root.contains(currentScope) || document.body.contains(currentScope))
          ? currentScope
          : root);
      const candidates = Array.from(
        scope.querySelectorAll<HTMLElement>("[data-tv-focusable]"),
      ).filter(isEnabledAndVisible);

      if (candidates.length === 0) return;

      if (!current || !scope.contains(current)) {
        event.preventDefault();
        candidates[0].focus();
        candidates[0].scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: "smooth",
        });
        return;
      }

      const nextIndex = findNextTvFocusTarget(
        toFocusRect(current),
        candidates.map(toFocusRect),
        direction,
      );
      if (nextIndex === null) return;

      event.preventDefault();
      const nextTarget = candidates[nextIndex];
      nextTarget?.focus();
      nextTarget?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: "smooth",
      });
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [rootRef]);
}

export default function TvRemoteNavigation({
  rootRef,
}: {
  rootRef: RefObject<HTMLElement | null>;
}) {
  useTvRemoteNavigation(rootRef);
  return null;
}
