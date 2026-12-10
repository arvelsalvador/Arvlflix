import path from "node:path";
import type { NextConfig } from "next";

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
