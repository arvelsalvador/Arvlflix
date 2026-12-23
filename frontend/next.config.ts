import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function readApkVersionName(fileName: string, fallback: string): string {
  try {
    const filePath = path.join(process.cwd(), "public", "downloads", fileName);
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      versionName?: string;
    };
    const version = (parsed.versionName || "").trim();
    return /^[0-9A-Za-z._-]+$/.test(version) ? version : fallback;
  } catch {
    return fallback;
  }
}

const tvApkVersion = readApkVersionName("tv-app-version.json", "1.7");
const phoneApkVersion = readApkVersionName("phone-app-version.json", "1.0.4");
const tvApkFilename = `ArvlFlix-TV-v${tvApkVersion}.apk`;
const phoneApkFilename = `ArvlFlix-Phone-v${phoneApkVersion}.apk`;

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
  async rewrites() {
    return [
      { source: "/downloads/ArvlFlix-TV-v:version.apk", destination: "/downloads/ArvlFlix-TV.apk" },
      { source: "/downloads/ArvlFlix-Phone-v:version.apk", destination: "/downloads/ArvlFlix-Phone.apk" },
      { source: "/tv", destination: "/tv/index.html" },
      { source: "/tv/movies", destination: "/tv/index.html" },
      { source: "/tv/series", destination: "/tv/index.html" },
      { source: "/tv/anime", destination: "/tv/index.html" },
      { source: "/tv/sports", destination: "/tv/index.html" },
      { source: "/tv/fixtures", destination: "/tv/index.html" },
      { source: "/tv/search", destination: "/tv/index.html" },
      { source: "/tv/saved", destination: "/tv/index.html" },
      { source: "/tv/watch/:type/:id", destination: "/tv/index.html" },
      { source: "/tv/play/:path*", destination: "/tv/index.html" },
    ];
  },
  async headers() {
    const tvDownloadHeaders = [
      {
        key: "Content-Disposition",
        value: `attachment; filename="${tvApkFilename}"`,
      },
      {
        key: "Cache-Control",
        value: "public, max-age=0, must-revalidate",
      },
    ];
    const phoneDownloadHeaders = [
      {
        key: "Content-Disposition",
        value: `attachment; filename="${phoneApkFilename}"`,
      },
      {
        key: "Cache-Control",
        value: "public, max-age=0, must-revalidate",
      },
    ];
    return [
      { source: "/downloads/ArvlFlix-TV.apk", headers: tvDownloadHeaders },
      { source: `/downloads/${tvApkFilename}`, headers: tvDownloadHeaders },
      { source: "/downloads/ArvlFlix-Phone.apk", headers: phoneDownloadHeaders },
      { source: `/downloads/${phoneApkFilename}`, headers: phoneDownloadHeaders },
    ];
  },
  turbopack: {
    root: path.resolve(process.cwd()),
    rules: {
      "*.css": {
        loaders: ["./legacy-css-loader.cjs", "@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
