"use client";

import { useEffect, useState } from "react";
import { getLowEndModeSnapshot } from "@/lib/lowEndMode";

export const SPLASH_SEEN_KEY = "arvlflix_splash_seen_v3";

const FULL_EXIT_START_MS = 3260;
const FULL_UNMOUNT_MS = 3800;
const LOW_END_EXIT_START_MS = 3360;
const LOW_END_UNMOUNT_MS = 3800;
const REDUCED_EXIT_START_MS = 3480;
const REDUCED_UNMOUNT_MS = 3800;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      setExiting(true);
    }, exitStartMs);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, unmountMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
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
      {/* Centered hero lockup */}
      <div className="arvl-splash-center">
        <div className="arvl-splash-lockup">
          {/* Blue clapperboard emblem (matches ArvlFlix brand mark) */}
          <svg
            className="arvl-splash-mark"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="arvlSplashBodyGrad"
                x1="8"
                y1="26"
                x2="56"
                y2="60"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#5694FF" />
                <stop offset="55%" stopColor="#3574FF" />
                <stop offset="100%" stopColor="#1D56F5" />
              </linearGradient>
              <clipPath id="arvlSplashArmClip">
                <rect x="6" y="10" width="52" height="11" rx="3.2" />
              </clipPath>
            </defs>

            {/* Top angled striped clapper arm */}
            <g className="arvl-splash-clapper-arm" transform="rotate(-9 7 22)">
              <rect
                x="6"
                y="10"
                width="52"
                height="11"
                rx="3.2"
                fill="#FFFFFF"
              />
              <g clipPath="url(#arvlSplashArmClip)">
                <polygon points="10,10 17,10 12,21 5,21" fill="#3B7BFF" />
                <polygon points="22,10 29,10 24,21 17,21" fill="#3B7BFF" />
                <polygon points="34,10 41,10 36,21 29,21" fill="#3B7BFF" />
                <polygon points="46,10 53,10 48,21 41,21" fill="#3B7BFF" />
              </g>
            </g>

            {/* Rounded blue clapperboard body */}
            <rect
              x="6"
              y="25"
              width="52"
              height="34"
              rx="8.5"
              fill="url(#arvlSplashBodyGrad)"
            />

            {/* Dark navy play triangle cutout */}
            <path
              d="M27.4 34.4C26.4 33.8 25.2 34.5 25.2 35.6V48.4C25.2 49.5 26.4 50.2 27.4 49.6L38.6 43.2C39.6 42.6 39.6 41.4 38.6 40.8L27.4 34.4Z"
              fill="#060A14"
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

        {/* Apple-style loading bar directly below title/subtitle */}
        <div className="arvl-splash-loader">
          <span className="arvl-splash-loading-label">Loading...</span>
          <div className="arvl-splash-progress-track">
            <div className="arvl-splash-progress-fill" />
          </div>
        </div>
      </div>

      {/* Subtle bottom copyright */}
      <div className="arvl-splash-footer">
        <span className="arvl-splash-copyright">
          © 2026 ArvlFlix. All rights reserved.
        </span>
      </div>
    </div>
  );
}
