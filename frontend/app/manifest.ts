import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ArvlFlix",
    short_name: "ArvlFlix",
    description:
      "ArvlFlix — search, discover, and stream movies, series, anime, and live sports.",
    start_url: "/",
    display: "standalone",
    background_color: "#050b1f",
    theme_color: "#050b1f",
    icons: [
      {
        src: "/icons/app-icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/mark-dark.png",
        sizes: "1024x1024",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
