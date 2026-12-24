"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface ScrollableFilterRowProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  role?: string;
  ariaLabel?: string;
}

export default function ScrollableFilterRow({
  children,
  className = "",
  innerClassName = "",
  role,
  ariaLabel,
}: ScrollableFilterRowProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateScrollState = () => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(maxScroll - el.scrollLeft > 4);
    };

    updateScrollState();
    el.addEventListener("scroll", updateScrollState, { passive: true });
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);

    return () => {
      el.removeEventListener("scroll", updateScrollState);
      ro.disconnect();
    };
  }, [children]);

  const scrollByAmount = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <div className={`relative min-w-0 max-w-full ${className}`}>
      <div
        ref={scrollRef}
        role={role}
        aria-label={ariaLabel}
        className={`no-scrollbar overflow-x-auto ${innerClassName}`}
      >
        {children}
      </div>

      {/* Left scroll fade + chevron cue */}
      {canScrollLeft && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-[#050b1f] via-[#050b1f]/85 to-transparent pr-6 pl-0.5">
          <button
            type="button"
            onClick={() => scrollByAmount(-220)}
            aria-label="Scroll filters left"
            className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0e1936]/95 text-white/90 shadow-md transition hover:border-transparent hover:bg-[#3568FF] cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        </div>
      )}

      {/* Right scroll fade + chevron cue */}
      {canScrollRight && (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-[#050b1f] via-[#050b1f]/85 to-transparent pl-8 pr-0.5">
          <button
            type="button"
            onClick={() => scrollByAmount(220)}
            aria-label="Scroll filters right"
            className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0e1936]/95 text-[#9AB8FF] shadow-md transition hover:border-transparent hover:bg-[#3568FF] hover:text-white cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
