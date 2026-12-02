import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    proxyTimeout: 180_000,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL || "http://localhost:3001";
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
    ];
  },
};

export default nextConfig;
