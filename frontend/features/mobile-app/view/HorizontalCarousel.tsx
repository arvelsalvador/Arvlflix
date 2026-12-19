"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRightIcon } from "./MobileIcons";

interface HorizontalCarouselProps {
  children: ReactNode;
  ariaLabel?: string;
  scrollStepPx?: number;
}

export default function HorizontalCarousel({
  children,
  ariaLabel,
  scrollStepPx = 260,
}: HorizontalCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncScrollHint = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const remaining = el.scrollWidth - el.clientWidth - el.scrollLeft;
    setCanScrollRight(remaining > 10);
  }, []);

  useEffect(() => {
    syncScrollHint();
    const raf = window.requestAnimationFrame(syncScrollHint);
    window.addEventListener("resize", syncScrollHint);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", syncScrollHint);
    };
  }, [syncScrollHint, children]);

  const handleNudgeRight = () => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: scrollStepPx, behavior: "smooth" });
  };

  return (
    <div className="relative -mx-4">
      <div
        ref={scrollerRef}
        onScroll={syncScrollHint}
        aria-label={ariaLabel}
        className="apk-no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1"
      >
        {children}
      </div>

      {/* Right-edge swipe-more gradient + floating chevron indicator */}
      {canScrollRight && (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-12 items-center justify-end pr-1.5"
          style={{
            background:
              "linear-gradient(90deg, rgba(5,9,30,0) 0%, rgba(5,9,30,0.72) 55%, rgba(5,9,30,0.96) 100%)",
          }}
        >
          <button
            type="button"
            onClick={handleNudgeRight}
            aria-label={ariaLabel ? `Scroll more ${ariaLabel}` : "Scroll right for more"}
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-[#4B82FF]/50 bg-[#0D1A4A]/90 text-[#B8D0FF] shadow-[0_4px_14px_rgba(0,0,0,0.55)] active:scale-95 transition-transform cursor-pointer"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
