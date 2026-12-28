"use client";

import { useEffect, useState } from "react";
import { getLowEndModeSnapshot } from "@/lib/lowEndMode";

export const SPLASH_SEEN_KEY = "arvlflix_splash_seen_v3";

const FULL_EXIT_START_MS = 2260;
const FULL_UNMOUNT_MS = 2660;
const LOW_END_EXIT_START_MS = 2240;
const LOW_END_UNMOUNT_MS = 2600;
const REDUCED_EXIT_START_MS = 1850;
const REDUCED_UNMOUNT_MS = 2120;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clearSplashActiveGate() {
  if (typeof document !== "undefined") {
    delete document.documentElement.dataset.splashActive;
  }
}

export default function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let alreadySeen = false;
    try {
      if (window.sessionStorage.getItem(SPLASH_SEEN_KEY) === "1") {
        alreadySeen = true;
      } else {
        window.sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
      }
    } catch {
      // Ignore storage restrictions
    }

    const skipImmediately =
      alreadySeen ||
      document.documentElement.dataset.splashSkip === "true";

    if (skipImmediately) {
      clearSplashActiveGate();
      const immediateTimer = window.setTimeout(() => {
        setVisible(false);
      }, 0);
      return () => window.clearTimeout(immediateTimer);
    }

    const lowEnd = getLowEndModeSnapshot();
    const reduced = prefersReducedMotion();
    const exitStartMs = reduced
      ? REDUCED_EXIT_START_MS
      : lowEnd
        ? LOW_END_EXIT_START_MS
        : FULL_EXIT_START_MS;
    const unmountMs = reduced
      ? REDUCED_UNMOUNT_MS
      : lowEnd
        ? LOW_END_UNMOUNT_MS
        : FULL_UNMOUNT_MS;

    const fadeTimer = window.setTimeout(() => {
      // Reveal underlying homepage right as the splash begins its crisp fade+scale exit
      clearSplashActiveGate();
      setExiting(true);
    }, exitStartMs);

    const hideTimer = window.setTimeout(() => {
      clearSplashActiveGate();
      setVisible(false);
    }, unmountMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
      clearSplashActiveGate();
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="presentation"
      aria-hidden="true"
      data-arvl-splash="true"
      data-exiting={exiting ? "true" : "false"}
      className="arvl-splash arvl-splash-failsafe"
    >
      {/* Centered stacked hero lockup */}
      <div className="arvl-splash-center">
        <div className="arvl-splash-lockup">
          {/* Blue clapperboard emblem */}
          <svg
            className="arvl-splash-mark"
            viewBox="0 0 80 74"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="arvlSplashBodyGrad"
                x1="10"
                y1="28"
                x2="70"
                y2="70"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#5897FF" />
                <stop offset="55%" stopColor="#3B7BFF" />
                <stop offset="100%" stopColor="#215BF6" />
              </linearGradient>
              <clipPath id="arvlSplashArmClip">
                <rect x="8" y="12" width="64" height="12" rx="3.4" />
              </clipPath>
            </defs>

            {/* Top angled striped clapper arm */}
            <g className="arvl-splash-clapper-arm" transform="rotate(-8 10 24)">
              <rect
                x="8"
                y="12"
                width="64"
                height="12"
                rx="3.4"
                fill="#F8FAFC"
              />
              <g clipPath="url(#arvlSplashArmClip)">
                <polygon points="12,12 20,12 14,24 6,24" fill="#3B7BFF" />
                <polygon points="26,12 34,12 28,24 20,24" fill="#3B7BFF" />
                <polygon points="40,12 48,12 42,24 34,24" fill="#3B7BFF" />
                <polygon points="54,12 62,12 56,24 48,24" fill="#3B7BFF" />
                <polygon points="68,12 76,12 70,24 62,24" fill="#3B7BFF" />
              </g>
            </g>

            {/* Rounded blue clapperboard body */}
            <rect
              x="8"
              y="28"
              width="64"
              height="42"
              rx="10"
              fill="url(#arvlSplashBodyGrad)"
            />

            {/* Dark navy play triangle cutout */}
            <path
              d="M34.2 39.2C33 38.5 31.6 39.4 31.6 40.7V57.3C31.6 58.6 33 59.5 34.2 58.8L48.6 50.5C49.8 49.8 49.8 48.2 48.6 47.5L34.2 39.2Z"
              fill="#070B16"
            />
          </svg>

          <span className="arvl-splash-wordmark">
            <span className="arvl-splash-wordmark-white">Arvl</span>
            <span className="arvl-splash-wordmark-blue">Flix</span>
          </span>
        </div>

        <p className="arvl-splash-subtitle">
          <span>MOVIES</span>
          <span className="arvl-splash-dot" aria-hidden="true">
            •
          </span>
          <span>SERIES</span>
          <span className="arvl-splash-dot" aria-hidden="true">
            •
          </span>
          <span>ANIME</span>
          <span className="arvl-splash-dot" aria-hidden="true">
            •
          </span>
          <span>SPORTS</span>
        </p>
      </div>

      {/* Bottom section: Loading..., Apple-style pill progress bar, and copyright */}
      <div className="arvl-splash-footer">
        <span className="arvl-splash-loading-label">Loading...</span>
        <div className="arvl-splash-progress-track">
          <div className="arvl-splash-progress-fill" />
        </div>
        <span className="arvl-splash-copyright">
          © 2026 ArvlFlix. All rights reserved.
        </span>
      </div>
    </div>
  );
}
