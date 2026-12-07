"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { resolveBackendUrl } from "@/lib/backend";

type ReportStatus = "open" | "resolved";

interface ProblemReport {
  id: string;
  name: string;
  contact: string;
  category: string;
  message: string;
  pageUrl: string;
  pageTitle: string;
  userAgent: string;
  status: ReportStatus;
  createdAt: string;
  resolvedAt: string | null;
}

interface ReportCounts {
  total: number;
  open: number;
  resolved: number;
}

const ADMIN_KEY_STORAGE = "arvlflix_reports_admin_key";

const CATEGORY_LABELS: Record<string, string> = {
  playback: "Video won't play",
  loading: "Slow loading",
  subtitles: "Subtitles",
  missing: "Missing title",
  bug: "Site bug",
  other: "Other",
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminReportsPage() {
  const [adminKey, setAdminKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [reports, setReports] = useState<ProblemReport[]>([]);
  const [counts, setCounts] = useState<ReportCounts>({
    total: 0,
    open: 0,
    resolved: 0,
  });
  const [filter, setFilter] = useState<"all" | ReportStatus>("open");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReports = useCallback(async (key: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(resolveBackendUrl("/api/reports"), {
        headers: { "x-admin-key": key },
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        reports?: ProblemReport[];
        counts?: ReportCounts;
        error?: string;
      } | null;

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setUnlocked(false);
          try {
            window.sessionStorage.removeItem(ADMIN_KEY_STORAGE);
          } catch {
            // ignore
          }
        }
        setError(data?.error || `Failed to load reports (HTTP ${res.status}).`);
        return;
      }

      setReports(Array.isArray(data?.reports) ? data.reports : []);
      if (data?.counts) setCounts(data.counts);
      setAdminKey(key);
      setUnlocked(true);
      try {
        window.sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
      } catch {
        // ignore
      }
    } catch {
      setError("Network error while connecting to the backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem(ADMIN_KEY_STORAGE);
      if (saved) {
        setKeyInput(saved);
        void loadReports(saved);
      }
    } catch {
      // ignore
    }
  }, [loadReports]);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setError("Enter your REPORTS_ADMIN_KEY.");
      return;
    }
    void loadReports(trimmed);
  };

  const handleSignOut = () => {
    setUnlocked(false);
    setAdminKey("");
    setKeyInput("");
    setReports([]);
    try {
      window.sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    } catch {
      // ignore
    }
  };

  const handleToggleStatus = async (report: ProblemReport) => {
    const nextStatus: ReportStatus =
      report.status === "open" ? "resolved" : "open";
    setBusyId(report.id);
    setError(null);
    try {
      const res = await fetch(
        resolveBackendUrl(`/api/reports/${encodeURIComponent(report.id)}`),
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-admin-key": adminKey,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const data = (await res.json().catch(() => null)) as {
        report?: ProblemReport;
        counts?: ReportCounts;
        error?: string;
      } | null;
      if (!res.ok || !data?.report) {
        setError(data?.error || "Could not update report status.");
        return;
      }
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? data.report! : r))
      );
      if (data.counts) setCounts(data.counts);
    } catch {
      setError("Network error while updating report.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(
        resolveBackendUrl(`/api/reports/${encodeURIComponent(id)}`),
        {
          method: "DELETE",
          headers: { "x-admin-key": adminKey },
        }
      );
      const data = (await res.json().catch(() => null)) as {
        counts?: ReportCounts;
        error?: string;
      } | null;
      if (!res.ok) {
        setError(data?.error || "Could not delete report.");
        return;
      }
      setReports((prev) => prev.filter((r) => r.id !== id));
      if (data?.counts) setCounts(data.counts);
    } catch {
      setError("Network error while deleting report.");
    } finally {
      setBusyId(null);
    }
  };

  const visibleReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.contact.toLowerCase().includes(q) ||
        r.message.toLowerCase().includes(q) ||
        r.pageUrl.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [reports, filter, search]);

  return (
    <div className="min-h-screen bg-[#060914] text-white px-4 py-8 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <Link
              href="/"
              className="text-xs font-semibold text-[#7AA4FF] hover:underline"
            >
              ← Back to ArvlFlix
            </Link>
            <h1 className="text-2xl font-bold tracking-tight mt-1">
              Problem Reports Inbox
            </h1>
          </div>

          {unlocked && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadReports(adminKey)}
                disabled={loading}
                className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Refreshing..." : "Refresh"}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                Lock
              </button>
            </div>
          )}
        </div>

        {!unlocked ? (
          <form
            onSubmit={handleUnlock}
            className="max-w-md mx-auto rounded-2xl border border-white/12 bg-[#0B1022]/90 p-6 space-y-4 shadow-2xl"
          >
            <div>
              <h2 className="text-base font-bold text-white">Admin Access</h2>
              <p className="text-xs text-slate-400 mt-1">
                Enter your backend{" "}
                <code className="text-slate-200">REPORTS_ADMIN_KEY</code> (or{" "}
                <code className="text-slate-200">INGEST_KEY</code>) to view
                submitted user reports.
              </p>
            </div>

            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Admin secret key"
              autoFocus
              className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#4F8BFF] focus:outline-none"
            />

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#2F6BFF] py-2.5 text-xs font-semibold text-white hover:bg-[#3E7BFF] disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Checking..." : "Unlock Reports"}
            </button>
          </form>
        ) : (
          <>
            {/* Summary & filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: "open", label: `Open (${counts.open})` },
                    { id: "resolved", label: `Resolved (${counts.resolved})` },
                    { id: "all", label: `All (${counts.total})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      filter === tab.id
                        ? "border-[#4F8BFF] bg-[#2F6BFF]/25 text-white"
                        : "border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, contact, message, page..."
                className="w-full sm:w-72 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-[#4F8BFF] focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            {visibleReports.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center text-sm text-slate-400">
                No reports match this filter.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleReports.map((report) => {
                  const isBusy = busyId === report.id;
                  return (
                    <article
                      key={report.id}
                      className="rounded-2xl border border-white/10 bg-[#0B1022]/85 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-white">
                              {report.name}
                            </span>
                            {report.contact && (
                              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs text-slate-300 font-mono">
                                {report.contact}
                              </span>
                            )}
                            <span className="rounded-full border border-[#4F8BFF]/40 bg-[#2F6BFF]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#9BBEFF]">
                              {CATEGORY_LABELS[report.category] || report.category}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                report.status === "resolved"
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                  : "bg-amber-500/15 text-amber-200 border border-amber-500/30"
                              }`}
                            >
                              {report.status === "resolved" ? "Resolved" : "Open"}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {formatDateTime(report.createdAt)}
                            {report.pageUrl && (
                              <>
                                {" · "}
                                <Link
                                  href={report.pageUrl}
                                  className="text-[#7AA4FF] hover:underline font-mono"
                                >
                                  {report.pageUrl}
                                </Link>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleStatus(report)}
                            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
                          >
                            {report.status === "open"
                              ? "Mark Resolved"
                              : "Reopen"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(report.id)}
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                        {report.message}
                      </p>

                      {report.userAgent && (
                        <p className="text-[11px] text-slate-500 truncate">
                          Device: {report.userAgent}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
