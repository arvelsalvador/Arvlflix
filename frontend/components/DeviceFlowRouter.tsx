"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  readStoredDeviceMode,
  saveStoredDeviceMode,
} from "@/lib/deviceDetection";
import { getAppContext, getAppRouteRedirect } from "@/lib/appContext";

export default function DeviceFlowRouter() {
  const pathname = usePathname();

  useEffect(() => {
    const appContext = getAppContext();
    if (appContext === "browser") return;

    const currentPath =
      pathname ||
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const search =
      typeof window !== "undefined" ? window.location.search || "" : "";

    const redirectTarget = getAppRouteRedirect({
      appContext,
      pathname: currentPath,
      search,
      storedMode: readStoredDeviceMode(),
      deviceType: "unknown",
    });

    // Installed native apps stay locked to their dedicated routes
    if (redirectTarget) {
      if (redirectTarget === "/tv") {
        saveStoredDeviceMode("tv");
      }
      window.location.replace(redirectTarget);
    }
  }, [pathname]);

  return null;
}
