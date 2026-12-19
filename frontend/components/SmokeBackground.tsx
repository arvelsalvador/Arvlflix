"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { useLowEndMode } from "@/lib/lowEndMode";

function isWatchPagePath(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/movie/") ||
    pathname.startsWith("/series/") ||
    pathname.startsWith("/anime/") ||
    pathname.startsWith("/sports/") ||
    pathname === "/mobile" ||
    pathname.startsWith("/mobile/")
  );
}

const WRAPPER_BASE_STYLE: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: -1,
  pointerEvents: "none",
  overflow: "hidden",
  backgroundColor: "#050b1f",
};

const STATIC_FALLBACK_STYLE: CSSProperties = {
  ...WRAPPER_BASE_STYLE,
  background:
    "radial-gradient(ellipse at 30% 20%, rgba(37,99,235,0.35), transparent 60%), #050b1f",
};

const VIDEO_STYLE: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "cover",
  mixBlendMode: "screen",
  opacity: 0.6,
};

const OVERLAY_STYLE: CSSProperties = {
  position: "absolute",
  inset: 0,
  background: "linear-gradient(to bottom, rgba(5,11,31,0) 50%, #050b1f 100%)",
};

export default function SmokeBackground() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pathname = usePathname();
  const { lowEndMode } = useLowEndMode();
  // Start with static fallback so mobile phones never mount/download the <video> on first paint.
  const [useStaticFallback, setUseStaticFallback] = useState(true);
  // Also disable the background video on watch pages so GPU/video decoding goes 100% to the stream player.
  const effectiveStaticFallback =
    lowEndMode || useStaticFallback || isWatchPagePath(pathname);

  // Detect reduced-motion and mobile (<= 768px) in JS
  useEffect(() => {
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    const mobileQuery = window.matchMedia("(max-width: 768px)");

    const updateFallback = () => {
      setUseStaticFallback(reducedMotionQuery.matches || mobileQuery.matches);
    };

    updateFallback();

    reducedMotionQuery.addEventListener("change", updateFallback);
    mobileQuery.addEventListener("change", updateFallback);

    return () => {
      reducedMotionQuery.removeEventListener("change", updateFallback);
      mobileQuery.removeEventListener("change", updateFallback);
    };
  }, []);

  // Manage muted attribute, autoplay, and tab visibility pause/resume
  useEffect(() => {
    if (effectiveStaticFallback) return;

    const video = videoRef.current;
    if (!video) return;

    // Ensure the muted attribute is present in the DOM so autoplay is never blocked
    video.defaultMuted = true;
    video.muted = true;
    video.setAttribute("muted", "");

    const syncPlayback = () => {
      if (!document.hidden) {
        try {
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === "function") {
            playPromise.catch(() => {
              // Fail silently if browser autoplay policy blocks playback
            });
          }
        } catch {
          // Fail silently if autoplay is blocked
        }
      } else {
        video.pause();
      }
    };

    syncPlayback();

    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, [effectiveStaticFallback]);

  return (
    <div
      className="smoke"
      aria-hidden="true"
      style={effectiveStaticFallback ? STATIC_FALLBACK_STYLE : WRAPPER_BASE_STYLE}
    >
      {!effectiveStaticFallback && (
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          poster="/assets/video/fog-poster.jpg"
          style={VIDEO_STYLE}
        >
          <source src="/assets/video/fog-blue.webm" type="video/webm" />
          <source src="/assets/video/fog-blue.mp4" type="video/mp4" />
        </video>
      )}
      <div aria-hidden="true" style={OVERLAY_STYLE} />
    </div>
  );
}
