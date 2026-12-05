"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import MatchAnalyticsPanel from "@/components/MatchAnalyticsPanel";
import type { MatchAnalytics, SportsEvent } from "@/lib/sports";

interface MatchAnalyticsDrawerProps {
  event: SportsEvent | null;
  onClose: () => void;
  onBack?: () => void;
}

export default function MatchAnalyticsDrawer({
  event,
  onClose,
  onBack,
}: MatchAnalyticsDrawerProps) {
  const cacheRef = useRef<Map<string, MatchAnalytics>>(new Map());
  const [cachedAnalytics, setCachedAnalytics] = useState<MatchAnalytics | null>(
    null
  );

  useEffect(() => {
    if (!event) return;
    const hit = cacheRef.current.get(event.slug) ?? null;
    setCachedAnalytics(hit);

    if (!hit) {
      let cancelled = false;
      fetch(`/api/sports/events/${encodeURIComponent(event.slug)}/analytics`, {
        cache: "no-store",
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data && typeof data === "object") {
            const parsed = data as MatchAnalytics;
            cacheRef.current.set(event.slug, parsed);
            setCachedAnalytics(parsed);
          }
        })
        .catch(() => {
          // Handled inside panel
        });
      return () => {
        cancelled = true;
      };
    }
  }, [event]);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [event, onClose]);

  if (!event || typeof document === "undefined") return null;

  const isLive = event.status === "in";
  const isEnded = event.status === "post";

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Analytics for ${event.home} vs ${event.away}`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#050b1f] shadow-[-16px_0_48px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-2.5 border-b border-white/[0.08] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack ?? onClose}
              aria-label="Go back"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#4F8BFF]/55 hover:bg-[#4F8BFF]/15 hover:text-white"
            >
              <svg
                className="size-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
              <span>Back</span>
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-wider text-[#7BA8FF] uppercase">
                Quick Analytics
              </p>
              <h2 className="truncate text-sm sm:text-base font-bold text-white">
                {event.home} vs {event.away}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close analytics drawer"
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
          >
            <svg
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Analytics Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <MatchAnalyticsPanel
            slug={event.slug}
            initialAnalytics={cachedAnalytics}
            autoRefreshLive={isLive}
            compact
          />
        </div>

        {/* Sticky Footer CTA */}
        <div className="border-t border-white/[0.08] bg-[#071024]/90 px-4 py-3.5 sm:px-5">
          <Link
            href={`/sports/${event.slug}`}
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(47,107,255,0.35)] transition hover:bg-[#3B7BFF]"
          >
            <span>
              {isLive
                ? "Watch Live Stream"
                : isEnded
                  ? "Watch Game Highlights & Full Stats"
                  : "Open Match Page"}
            </span>
            <svg
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
