import type { MetadataRoute } from "next";
import { getSportsEvents } from "@/lib/sports";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/movies`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/series`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/anime`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/sports`,
      changeFrequency: "hourly",
      priority: 0.9,
    },
  ];

  const events = await getSportsEvents();
  const sportsEventRoutes: MetadataRoute.Sitemap = events
    .filter((event) => Boolean(event?.slug))
    .map((event) => ({
      url: `${SITE_URL}/sports/${event.slug}`,
      lastModified: event.starts_at ? new Date(event.starts_at) : undefined,
      changeFrequency: "hourly",
      priority: 0.8,
    }));

  return [...staticRoutes, ...sportsEventRoutes];
}
