"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";
import {
  detectStandalone,
  getUiVisibility,
  useAppContext,
} from "@/lib/appContext";
import {
  APK_DOWNLOAD_OPTIONS,
  type ApkDownloadOption,
  type ApkPlatformId,
} from "@/lib/appDownloads";
import { useModalBackHistory } from "@/lib/historyNavigation";

const MODAL_EXIT_MS = 220;
const DOWNLOAD_CHECK_TIMEOUT_MS = 5000;

const FEATURES = [
  {
    icon: "fullscreen" as const,
    title: "Fullscreen playback",
    description: "Watch without browser bars",
  },
  {
    icon: "shield" as const,
    title: "Ad and popup blocking",
    description: "Built in, nothing to set up",
  },
  {
    icon: "bolt" as const,
    title: "Faster streaming",
    description: "Movies, series, anime and live sports",
  },
] as const;

type FeatureIconKind = "fullscreen" | "shield" | "bolt";
type OptionDownloadStatus = "idle" | "loading" | "started" | "error";

interface DownloadFeedback {
  tone: "info" | "success" | "error";
  message: string;
}

const INITIAL_DOWNLOAD_STATUS: Record<ApkPlatformId, OptionDownloadStatus> = {
  phone: "idle",
  tv: "idle",
};

const TRIGGER_BUTTON_CLASS =
  "group inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330]/90 px-3.5 py-1.5 text-xs font-semibold text-[#C5D9FF] backdrop-blur-md transition-[background-color,border-color,color,transform] duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:border-transparent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#3568FF] [@media(hover:hover)_and_(pointer:fine)]:hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3568FF] cursor-pointer";

function subscribeNoop() {
  return () => {};
}

function triggerBrowserDownload(href: string, filename: string): void {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function DownloadIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

function FeatureIcon({ kind }: { kind: FeatureIconKind }) {
  if (kind === "fullscreen") {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
        <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
        <path d="M3 16v3a2 2 0 0 0 2 2h3" />
        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
      </svg>
    );
  }

  if (kind === "shield") {
    return (
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }

  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
    </svg>
  );
}

function PlatformIcon({ id }: { id: ApkPlatformId }) {
  if (id === "phone") {
    return (
      <svg
        className="h-5 w-5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="6" y="2" width="12" height="20" rx="2" />
        <path d="M12 18h.01" />
      </svg>
    );
  }

  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="4" width="20" height="14" rx="2" />
      <path d="M8 20h8" />
      <path d="M12 18v2" />
    </svg>
  );
}

function OptionStatusIcon({
  status,
  available,
}: {
  status: OptionDownloadStatus;
  available: boolean;
}) {
  if (!available) {
    return (
      <svg
        className="h-4 w-4 shrink-0 text-slate-400"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="m4.9 4.9 14.2 14.2" />
      </svg>
    );
  }

  if (status === "loading") {
    return (
      <span
        aria-hidden="true"
        className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
      />
    );
  }

  if (status === "started") {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    );
  }

  return <DownloadIcon className="h-4 w-4 shrink-0" />;
}

export default function InstallAppButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<
    Record<ApkPlatformId, OptionDownloadStatus>
  >(INITIAL_DOWNLOAD_STATUS);
  const [feedback, setFeedback] = useState<DownloadFeedback | null>(null);

  const isClosingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const abortControllersRef = useRef<
    Partial<Record<ApkPlatformId, AbortController>>
  >({});
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const modalCardRef = useRef<HTMLDivElement | null>(null);

  const appContext = useAppContext();
  const { showDownloadAppButton } = getUiVisibility(appContext);
  const isStandalone = useSyncExternalStore(
    subscribeNoop,
    detectStandalone,
    () => false
  );

  const abortPendingChecks = useCallback(() => {
    const controllers = abortControllersRef.current;
    for (const key of Object.keys(controllers) as ApkPlatformId[]) {
      controllers[key]?.abort();
      delete controllers[key];
    }
  }, []);

  const openModal = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    isClosingRef.current = false;
    setIsClosing(false);
    setDownloadStatus(INITIAL_DOWNLOAD_STATUS);
    setFeedback(null);
    setIsOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    if (!isOpen || isClosingRef.current) return;
    isClosingRef.current = true;
    abortPendingChecks();
    setIsClosing(true);

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      isClosingRef.current = false;
      setIsOpen(false);
      setIsClosing(false);
      setDownloadStatus(INITIAL_DOWNLOAD_STATUS);
      setFeedback(null);
      triggerButtonRef.current?.focus();
    }, MODAL_EXIT_MS);
  }, [abortPendingChecks, isOpen]);

  useModalBackHistory(isOpen && !isClosing, closeModal, "downloadAppModal");

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors (e.g. non-HTTPS local preview)
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      abortPendingChecks();
    };
  }, [abortPendingChecks]);

  useEffect(() => {
    if (!isOpen) return;

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverscroll = body.style.overscrollBehavior;
    const prevBodyTouchAction = body.style.touchAction;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";
    body.style.touchAction = "none";

    modalCardRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
      body.style.touchAction = prevBodyTouchAction;
    };
  }, [isOpen, closeModal]);

  const handleDownloadClick = useCallback(
    async (e: MouseEvent<HTMLAnchorElement>, option: ApkDownloadOption) => {
      e.preventDefault();

      if (!option.href) {
        setDownloadStatus((prev) => ({ ...prev, [option.id]: "error" }));
        setFeedback({
          tone: "error",
          message: `${option.label} download link is currently unavailable.`,
        });
        return;
      }

      if (downloadStatus[option.id] === "loading") return;

      abortControllersRef.current[option.id]?.abort();
      const controller = new AbortController();
      abortControllersRef.current[option.id] = controller;
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        DOWNLOAD_CHECK_TIMEOUT_MS
      );

      setDownloadStatus((prev) => ({ ...prev, [option.id]: "loading" }));
      setFeedback({
        tone: "info",
        message: `Preparing ${option.label} download...`,
      });

      try {
        const res = await fetch(option.href, {
          method: "HEAD",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!res.ok && res.status !== 405) {
          throw new Error(`HTTP ${res.status}`);
        }

        triggerBrowserDownload(option.href, option.filename);
        setDownloadStatus((prev) => ({ ...prev, [option.id]: "started" }));
        setFeedback({
          tone: "success",
          message: `${option.label} download started (${option.filename}).`,
        });
      } catch (err) {
        if (
          err instanceof DOMException &&
          err.name === "AbortError" &&
          isClosingRef.current
        ) {
          return;
        }
        setDownloadStatus((prev) => ({ ...prev, [option.id]: "error" }));
        setFeedback({
          tone: "error",
          message: `Could not start the ${option.label} download. Please try again.`,
        });
      } finally {
        window.clearTimeout(timeoutId);
        if (abortControllersRef.current[option.id] === controller) {
          delete abortControllersRef.current[option.id];
        }
      }
    },
    [downloadStatus]
  );

  if (isStandalone || !showDownloadAppButton) return null;

  const backdropAnim = isClosing
    ? "animate-arvl-backdrop-out"
    : "animate-arvl-backdrop-in";
  const modalAnim = isClosing
    ? "animate-arvl-popover-out"
    : "animate-arvl-popover-in";

  const modal =
    isOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="download-app-modal-title"
            onClick={closeModal}
            className={`${backdropAnim} fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4 touch-none overscroll-none`}
          >
            <div
              ref={modalCardRef}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className={`${modalAnim} relative w-full max-w-[380px] max-h-[90dvh] overflow-y-auto rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0C1224] p-6 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)] focus:outline-none`}
            >
              <div className="flex items-start justify-between gap-3">
                <Image
                  src={logoMark}
                  alt="ArvlFlix"
                  width={64}
                  height={64}
                  priority
                  className="h-16 w-16 object-contain"
                />
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close app download modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.08] text-slate-300 transition-[background-color,color,transform] duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/[0.15] [@media(hover:hover)_and_(pointer:fine)]:hover:text-white active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3568FF] cursor-pointer"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>

              <h2
                id="download-app-modal-title"
                className="mt-4 font-[family-name:var(--font-poppins)] text-[22px] font-bold tracking-tight text-white"
              >
                Get the ArvlFlix app
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Choose your free Android APK
              </p>

              <ul className="mt-5 space-y-3.5">
                {FEATURES.map((feature) => (
                  <li key={feature.title} className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#19223A] text-[#7BA8FF]">
                      <FeatureIcon kind={feature.icon} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold leading-snug text-white">
                        {feature.title}
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-snug text-slate-400">
                        {feature.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-6 space-y-2.5">
                {APK_DOWNLOAD_OPTIONS.map((option) => {
                  const status = downloadStatus[option.id];
                  const isAvailable = Boolean(option.href);
                  const isPrimary = option.id === "phone";
                  const subtitle = !isAvailable
                    ? "Download link unavailable"
                    : status === "loading"
                      ? "Preparing download..."
                      : status === "started"
                        ? "Download started"
                        : option.version
                          ? `${option.description} · v${option.version}`
                          : option.description;

                  if (!isAvailable) {
                    return (
                      <div
                        key={option.id}
                        aria-disabled="true"
                        className="flex w-full items-center justify-between gap-3 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.04] px-4 py-3 text-slate-400 opacity-65 cursor-not-allowed"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <PlatformIcon id={option.id} />
                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold leading-tight text-slate-300">
                              {option.label}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-slate-400">
                              {subtitle}
                            </p>
                          </div>
                        </div>
                        <OptionStatusIcon status={status} available={false} />
                      </div>
                    );
                  }

                  return (
                    <a
                      key={option.id}
                      href={option.href}
                      download={option.filename}
                      aria-busy={status === "loading"}
                      onClick={(e) => handleDownloadClick(e, option)}
                      className={
                        isPrimary
                          ? "flex w-full items-center justify-between gap-3 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] px-4 py-3 text-white transition-[background-color,transform] duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#4778FF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7BA8FF] cursor-pointer"
                          : "flex w-full items-center justify-between gap-3 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#19223A] px-4 py-3 text-white transition-[background-color,border-color,transform] duration-150 [@media(hover:hover)_and_(pointer:fine)]:hover:border-[#3568FF] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#223055] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7BA8FF] cursor-pointer"
                      }
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <PlatformIcon id={option.id} />
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold leading-tight text-white">
                            {option.label}
                          </p>
                          <p
                            className={`mt-0.5 truncate text-[12px] ${
                              isPrimary ? "text-blue-100/85" : "text-slate-400"
                            }`}
                          >
                            {subtitle}
                          </p>
                        </div>
                      </div>
                      <OptionStatusIcon status={status} available={true} />
                    </a>
                  );
                })}
              </div>

              {feedback && (
                <p
                  role={feedback.tone === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`mt-3 rounded-[var(--arvl-radius-sm)] border px-3 py-2 text-xs leading-snug ${
                    feedback.tone === "error"
                      ? "border-rose-400/35 bg-rose-500/10 text-rose-200"
                      : feedback.tone === "success"
                        ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
                        : "border-[#3568FF]/35 bg-[#3568FF]/10 text-blue-100"
                  }`}
                >
                  {feedback.message}
                </p>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerButtonRef}
        type="button"
        onClick={openModal}
        aria-label="Download ArvlFlix App for Phone or TV"
        title="Download ArvlFlix Phone APK or TV APK"
        className={TRIGGER_BUTTON_CLASS}
      >
        <DownloadIcon className="h-3.5 w-3.5 text-[#7BA8FF] transition-transform duration-150 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-y-0.5" />
        <span>Download App</span>
      </button>
      {modal}
    </>
  );
}
