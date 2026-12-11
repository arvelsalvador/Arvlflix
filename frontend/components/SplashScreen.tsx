"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import logoMark from "@/public/icons/logo-mark.png";
import DeviceSetupOverlay from "@/components/DeviceSetupOverlay";
import { getLowEndModeSnapshot } from "@/lib/lowEndMode";

const SPLASH_SEEN_KEY = "arvlflix_splash_seen_v1";
const DEVICE_SELECTED_KEY = "arvlflix_device_selected_v1";

type SplashStage = "splash" | "device" | "done";

export default function SplashScreen() {
  const pathname = usePathname();
  const [stage, setStage] = useState<SplashStage>("splash");
  const [fading, setFading] = useState(false);
  const [needsDeviceSetup, setNeedsDeviceSetup] = useState(false);

  useEffect(() => {
    let splashSeen = false;
    let deviceSelected = false;

    try {
      splashSeen = window.sessionStorage.getItem(SPLASH_SEEN_KEY) === "1";
      if (!splashSeen) {
        window.sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
      }
      deviceSelected =
        window.sessionStorage.getItem(DEVICE_SELECTED_KEY) === "desktop";
    } catch {
      // Ignore storage restrictions
    }

    const skipDeviceSetup = deviceSelected || pathname === "/tv-app";
    const nextStage: SplashStage = skipDeviceSetup ? "done" : "device";

    if (splashSeen || getLowEndModeSnapshot()) {
      const immediateTimer = window.setTimeout(() => {
        setStage(nextStage);
      }, 0);
      return () => window.clearTimeout(immediateTimer);
    }

    const fadeTimer = window.setTimeout(() => {
      if (!skipDeviceSetup) {
        setNeedsDeviceSetup(true);
      }
      setFading(true);
    }, 320);

    const hideTimer = window.setTimeout(() => {
      setStage(nextStage);
    }, 540);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [pathname]);

  const handleSelectDesktop = () => {
    try {
      window.sessionStorage.setItem(DEVICE_SELECTED_KEY, "desktop");
    } catch {
      // Ignore storage restrictions
    }
    setNeedsDeviceSetup(false);
    setStage("done");
  };

  if (stage === "done") return null;

  return (
    <>
      {(stage === "device" || needsDeviceSetup) && (
        <DeviceSetupOverlay onSelectDesktop={handleSelectDesktop} />
      )}
      {stage === "splash" && (
        <div
          aria-hidden="true"
          className={`arvl-splash-failsafe fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#050b1f] transition-opacity duration-400 ease-out ${
            fading ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          {/* Ambient blue radial glow */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#2F6BFF]/25 blur-[95px] animate-arvl-glow" />
          </div>

          {/* Brand emblem + wordmark */}
          <div className="relative z-10 flex flex-col items-center gap-4">
            <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-[#4F8BFF]/30 bg-[#0b1533]/90 shadow-[0_0_45px_rgba(47,107,255,0.4)]">
              <Image
                src={logoMark}
                alt="ArvlFlix"
                width={48}
                height={48}
                priority
                className="h-12 w-12 object-contain"
              />
            </div>

            <div className="flex flex-col items-center">
              <span className="font-[family-name:var(--font-poppins)] text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-none select-none">
                <span className="text-white">Arvl</span>
                <span className="bg-gradient-to-r from-[#4F8BFF] via-[#6B9EFF] to-[#93B8FF] bg-clip-text text-transparent">
                  Flix
                </span>
              </span>
              <span className="mt-2 text-[11px] font-medium uppercase tracking-[0.26em] text-slate-400">
                Stream without limits
              </span>
            </div>

            {/* Sleek loading bar */}
            <div className="mt-3 h-1 w-32 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#2F6BFF] via-[#60A5FA] to-[#93B8FF] animate-[arvl-splash-bar_320ms_cubic-bezier(0.22,1,0.36,1)_forwards]" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
