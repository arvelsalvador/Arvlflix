"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getLowEndModeSnapshot } from "@/lib/lowEndMode";
import {
  getClientDeviceType,
  readStoredDeviceMode,
  saveStoredDeviceMode,
} from "@/lib/deviceDetection";
import {
  getAppContext,
  getAppRouteRedirect,
  shouldShowBrowserDeviceFallback,
} from "@/lib/appContext";

const POST_SPLASH_DELAY_MS = 560;

export default function DeviceFlowRouter() {
  const pathname = usePathname();
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    const currentPath =
      pathname ||
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const search =
      typeof window !== "undefined" ? window.location.search || "" : "";
    const appContext = getAppContext();
    const storedMode = readStoredDeviceMode();
    const deviceType = getClientDeviceType();

    const redirectTarget = getAppRouteRedirect({
      appContext,
      pathname: currentPath,
      search,
      storedMode,
      deviceType,
    });

    // Installed apps redirect blocked routes immediately without waiting for splash
    if (redirectTarget && appContext !== "browser") {
      if (redirectTarget === "/tv") {
        saveStoredDeviceMode("tv");
      }
      window.location.replace(redirectTarget);
      return;
    }

    const needsFallback =
      !redirectTarget &&
      shouldShowBrowserDeviceFallback({
        appContext,
        pathname: currentPath,
        search,
        storedMode,
        deviceType,
      });

    if (!redirectTarget && !needsFallback) return;

    const delay = getLowEndModeSnapshot() ? 0 : POST_SPLASH_DELAY_MS;
    const timer = window.setTimeout(() => {
      if (redirectTarget) {
        if (redirectTarget === "/tv") {
          saveStoredDeviceMode("tv");
        }
        window.location.replace(redirectTarget);
        return;
      }
      setShowFallback(true);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!showFallback) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        saveStoredDeviceMode("standard");
        setShowFallback(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showFallback]);

  if (!showFallback) return null;

  const chooseStandard = () => {
    saveStoredDeviceMode("standard");
    setShowFallback(false);
  };

  const chooseTv = () => {
    saveStoredDeviceMode("tv");
    setShowFallback(false);
    window.location.replace("/tv");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-fallback-title"
      onClick={chooseStandard}
      className="animate-arvl-backdrop-in fixed inset-0 z-[150] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-arvl-popover-in w-full max-w-sm rounded-2xl border border-white/[0.12] bg-[#0D1326] p-6 text-left text-white shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
      >
        <h2
          id="device-fallback-title"
          className="font-[family-name:var(--font-poppins)] text-lg font-bold text-white"
        >
          What are you watching on?
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          We couldn&apos;t tell your device automatically. Pick one and
          we&apos;ll remember it next time.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={chooseStandard}
            className="flex items-center justify-between rounded-xl border border-[#4F8BFF]/40 bg-[#2F6BFF]/20 px-4 py-3 text-left transition hover:bg-[#2F6BFF]/30 cursor-pointer"
          >
            <div>
              <p className="text-sm font-semibold text-white">
                Phone, Tablet, or Computer
              </p>
              <p className="text-[11px] text-slate-300">
                Continue to the main ArvlFlix site
              </p>
            </div>
            <span className="text-sm text-[#8AB4FF]" aria-hidden="true">
              &rarr;
            </span>
          </button>

          <button
            type="button"
            onClick={chooseTv}
            className="flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-left transition hover:bg-white/[0.1] cursor-pointer"
          >
            <div>
              <p className="text-sm font-semibold text-white">Smart TV</p>
              <p className="text-[11px] text-slate-300">
                Open the remote-friendly TV layout
              </p>
            </div>
            <span className="text-sm text-slate-300" aria-hidden="true">
              &rarr;
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
