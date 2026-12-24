"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface TrailerModalProps {
  open: boolean;
  youtubeId: string;
  title: string;
  onClose: () => void;
}

export function TrailerModal({
  open,
  youtubeId,
  title,
  onClose,
}: TrailerModalProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open || !youtubeId || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      data-tv-focus-scope=""
      aria-labelledby={titleId}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-[fadeIn_150ms_ease-out]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-[var(--arvl-radius-lg)] overflow-hidden bg-[#0E1220] border-[1.7px] border-[var(--arvl-outline-color)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b-[1.7px] border-[var(--arvl-outline-color)]">
          <h2
            id={titleId}
            className="text-sm font-semibold text-white truncate"
          >
            {title} — Official Trailer
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close trailer"
            className="shrink-0 h-8 w-8 rounded-[var(--arvl-radius-sm)] bg-white/[0.08] hover:bg-white/[0.16] border-[1.7px] border-[var(--arvl-outline-color)] text-slate-200 hover:text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3568FF]"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
        <div className="aspect-video w-full bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0`}
            title={`${title} Trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}

export interface TrailerButtonProps {
  youtubeId?: string | null;
  title: string;
}

export default function TrailerButton({
  youtubeId,
  title,
}: TrailerButtonProps) {
  const [open, setOpen] = useState(false);
  const trimmedId = youtubeId?.trim() || "";

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  if (!trimmedId) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-[var(--arvl-radius-sm)] text-xs font-bold bg-[#E51A2E] hover:bg-[#F5273B] active:scale-[0.98] border-[1.7px] border-transparent text-white shadow-[0_4px_16px_rgba(229,26,46,0.4)] hover:shadow-[0_6px_20px_rgba(245,39,59,0.52)] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
      >
        <svg
          className="h-4 w-4 shrink-0 fill-current"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
        <span>Watch Trailer</span>
      </button>

      <TrailerModal
        open={open}
        youtubeId={trimmedId}
        title={title}
        onClose={handleClose}
      />
    </>
  );
}
