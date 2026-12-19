"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

interface HorizontalCarouselProps {
  children: ReactNode;
  ariaLabel?: string;
}

export default function HorizontalCarousel({
  children,
  ariaLabel,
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

      {/* Right-edge soft fade indicator only (no arrow button) */}
      {canScrollRight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12"
          style={{
            background:
              "linear-gradient(90deg, rgba(5,9,30,0) 0%, rgba(5,9,30,0.68) 58%, rgba(5,9,30,0.96) 100%)",
          }}
        />
      )}
    </div>
  );
}
