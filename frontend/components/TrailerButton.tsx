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
        className="w-full max-w-4xl rounded-2xl overflow-hidden bg-[#0E1220] border border-white/15 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-white/10">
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
            className="shrink-0 h-8 w-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.1] text-slate-200 hover:text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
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
        className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-[#2F6BFF]/20 hover:bg-[#2F6BFF]/30 border border-[#2F6BFF]/45 text-[#9AB5FF] hover:text-white shadow-[0_0_20px_rgba(47,107,255,0.2)] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
      >
        <svg
          className="h-4 w-4 fill-current"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M8 5v14l11-7z" />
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
