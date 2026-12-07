import path from "node:path";
import type { NextConfig } from "next";

const configuredBackendUrl = (
  process.env.BACKEND_URL ||
  process.env.API_URL ||
  ""
).trim();
const configuredPublicBackendUrl = (
  process.env.NEXT_PUBLIC_BACKEND_URL || ""
).trim();
const configuredSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();

function getPublicHttpsHostname(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.hostname.toLowerCase() : "";
  } catch {
    return "";
  }
}

function isLocalHostname(hostname: string) {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "[::1]" ||
    hostname.startsWith("127.") ||
    hostname === "0.0.0.0"
  );
}

if (process.env.NODE_ENV === "production") {
  const backendHostname = getPublicHttpsHostname(configuredBackendUrl);
  if (!backendHostname || isLocalHostname(backendHostname)) {
    throw new Error(
      "Set BACKEND_URL to a non-local HTTPS origin for the streaming backend before building for production.",
    );
  }

  const publicBackendHostname = getPublicHttpsHostname(
    configuredPublicBackendUrl,
  );
  if (!publicBackendHostname || isLocalHostname(publicBackendHostname)) {
    throw new Error(
      "Set NEXT_PUBLIC_BACKEND_URL to a non-local HTTPS origin for browser playback before building for production.",
    );
  }

  const siteHostname = getPublicHttpsHostname(configuredSiteUrl);
  if (!siteHostname || isLocalHostname(siteHostname)) {
    throw new Error(
      "Set NEXT_PUBLIC_SITE_URL to the non-local HTTPS origin of the deployed frontend before building for production.",
    );
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: false,
  partialPrefetching: false,
  experimental: {
    proxyTimeout: 180_000,
  },
  turbopack: {
    root: path.resolve(process.cwd()),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const backendUrl = (
      configuredBackendUrl || "http://localhost:3001"
    ).replace(/\/$/, "");
    return [
      {
        source: "/api/stream",
        destination: `${backendUrl}/api/stream`,
      },
      {
        source: "/api/prefetch",
        destination: `${backendUrl}/api/prefetch`,
      },
      {
        source: "/api/video/:path*",
        destination: `${backendUrl}/api/video/:path*`,
      },
      {
        source: "/api/health",
        destination: `${backendUrl}/api/health`,
      },
      {
        source: "/api/status/:path*",
        destination: `${backendUrl}/api/status/:path*`,
      },
      {
        source: "/api/boost-buffer/:path*",
        destination: `${backendUrl}/api/boost-buffer/:path*`,
      },
      {
        source: "/api/torrent-subtitles/:path*",
        destination: `${backendUrl}/api/torrent-subtitles/:path*`,
      },
      {
        source: "/api/proxy/:path*",
        destination: `${backendUrl}/api/proxy/:path*`,
      },
      {
        source: "/api/sports/:path*",
        destination: `${backendUrl}/api/sports/:path*`,
      },
      {
        source: "/api/reports",
        destination: `${backendUrl}/api/reports`,
      },
      {
        source: "/api/reports/:path*",
        destination: `${backendUrl}/api/reports/:path*`,
      },
    ];
  },
};

export default nextConfig;
