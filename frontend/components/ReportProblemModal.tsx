"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { resolveBackendUrl } from "@/lib/backend";

interface ReportProblemModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORIES = [
  { id: "playback", label: "Video won't play" },
  { id: "loading", label: "Slow loading" },
  { id: "subtitles", label: "Subtitles" },
  { id: "missing", label: "Missing title" },
  { id: "bug", label: "Site bug" },
  { id: "other", label: "Other" },
] as const;

type CategoryId = (typeof CATEGORIES)[number]["id"];

export default function ReportProblemModal({
  open,
  onClose,
}: ReportProblemModalProps) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [category, setCategory] = useState<CategoryId>("playback");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // hidden honeypot
  const [pageUrl, setPageUrl] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    setPageUrl(`${window.location.pathname}${window.location.search}`);
    setPageTitle(document.title || "");
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const handleResetAndClose = () => {
    setSubmittedId(null);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }
    if (trimmedMessage.length < 5) {
      setError("Please describe the problem (at least 5 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(resolveBackendUrl("/api/reports"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          contact: contact.trim(),
          category,
          message: trimmedMessage,
          pageUrl,
          pageTitle,
          website,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        id?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setError(
          data?.error ||
            (res.status === 429
              ? "You have sent too many reports recently. Please wait a few minutes."
              : "Could not send your report right now. Please try again.")
        );
        return;
      }

      setSubmittedId(data.id || "sent");
      setMessage("");
    } catch {
      setError("Network error while sending your report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-problem-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={handleResetAndClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#0B1022]/98 text-white shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2F6BFF]/20 border border-[#4F8BFF]/35 text-[#7AA4FF]">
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
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                <line x1="4" y1="22" x2="4" y2="15" />
              </svg>
            </span>
            <div>
              <h2
                id="report-problem-title"
                className="text-base font-bold tracking-tight text-white"
              >
                Report a Problem
              </h2>
              <p className="text-xs text-slate-400">
                Tell us what went wrong so we can fix it fast.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close report dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        {submittedId ? (
          <div className="px-5 py-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
              <svg
                className="h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-white">
                Report received — thank you!
              </h3>
              <p className="text-xs text-slate-300 max-w-sm mx-auto">
                We&apos;ve logged your report along with the current page so we can
                investigate and fix it.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setSubmittedId(null)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                Send another
              </button>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-xl bg-[#2F6BFF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#3E7BFF] transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-5 py-4 space-y-4">
            {/* Hidden honeypot */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="report-name"
                  className="block text-xs font-semibold text-slate-200 mb-1.5"
                >
                  Your Name <span className="text-rose-400">*</span>
                </label>
                <input
                  id="report-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex"
                  className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#4F8BFF] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="report-contact"
                  className="block text-xs font-semibold text-slate-200 mb-1.5"
                >
                  Contact Info{" "}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="report-contact"
                  type="text"
                  maxLength={120}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Email, Discord, Telegram, etc."
                  className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#4F8BFF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-200 mb-1.5">
                What kind of problem?
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((item) => {
                  const active = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[#4F8BFF] bg-[#2F6BFF]/25 text-white"
                          : "border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/[0.1] hover:text-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="report-message"
                  className="text-xs font-semibold text-slate-200"
                >
                  Describe the problem <span className="text-rose-400">*</span>
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {message.length}/2000
                </span>
              </div>
              <textarea
                id="report-message"
                required
                rows={4}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us what happened, which movie/episode or button didn't work, or anything else we should know..."
                className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#4F8BFF] focus:outline-none resize-none"
              />
            </div>

            {pageUrl && (
              <div className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-400">
                <span className="shrink-0 font-semibold text-slate-300">
                  Page:
                </span>
                <span className="truncate font-mono">{pageUrl}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-xl border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2F6BFF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#3E7BFF] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting && (
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                )}
                {submitting ? "Sending..." : "Submit Report"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
