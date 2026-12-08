"use client";

import { useEffect, useMemo, useState } from "react";

export type SourceAvailability = "available" | "loading" | "unavailable";

interface EmbedAvailabilityOptions {
  /** IMDb id for movies/TV, or the provider id for anime. */
  id?: string | null;
  type: "movie" | "tv" | "anime";
  season?: number | null;
  episode?: number | null;
  /** True while the parent is still loading the title/episode details. */
  detailsLoading?: boolean;
}

interface EmbedProbeResult {
  key: string;
  status: "available" | "unavailable";
  availableServerIndices: number[];
  deadServerIndices: number[];
  defaultServerIndex: number;
}

export interface EmbedAvailability {
  availability: SourceAvailability;
  availableServerIndices: number[];
  deadServerIndices: number[];
  defaultServerIndex: number;
}

const EMPTY_INDICES: number[] = [];

function buildKey(
  id: string,
  type: "movie" | "tv" | "anime",
  season?: number | null,
  episode?: number | null
): string {
  return `${type}:${id}:${season ?? ""}:${episode ?? ""}`;
}

/**
 * Probes every embed server for the given title (and episode, for TV/anime)
 * before the user presses Play, mirroring the movie watch page behaviour.
 * Results are cached server-side by `/api/universal?check=1`.
 */
export function useEmbedAvailability({
  id,
  type,
  season,
  episode,
  detailsLoading = false,
}: EmbedAvailabilityOptions): EmbedAvailability {
  const normalizedId = id?.trim() ?? "";
  const needsEpisode = type !== "movie";
  const hasEpisode = typeof episode === "number" && episode > 0;
  const ready = Boolean(normalizedId) && (!needsEpisode || hasEpisode);
  const key = ready ? buildKey(normalizedId, type, season, episode) : "";

  const [probe, setProbe] = useState<EmbedProbeResult | null>(null);

  useEffect(() => {
    if (!ready || !key) return;

    let active = true;
    const controller = new AbortController();

    const params = new URLSearchParams({
      id: normalizedId,
      type,
      check: "1",
    });
    if (typeof season === "number" && season > 0) {
      params.set("season", String(season));
    }
    if (typeof episode === "number" && episode > 0) {
      params.set("episode", String(episode));
    }

    fetch(`/api/universal?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then(
        (data: {
          available?: boolean;
          success?: boolean;
          serverIndex?: number;
          availableServerIndices?: number[];
          deadServerIndices?: number[];
        }) => {
          if (!active) return;
          const isAvailable = Boolean(data?.available ?? data?.success);
          const indices = Array.isArray(data?.availableServerIndices)
            ? data.availableServerIndices
            : EMPTY_INDICES;
          const deadIndices = Array.isArray(data?.deadServerIndices)
            ? data.deadServerIndices
            : EMPTY_INDICES;
          const defaultIndex =
            typeof data?.serverIndex === "number" && data.serverIndex >= 0
              ? data.serverIndex
              : indices[0] ?? 0;

          setProbe({
            key,
            status: isAvailable ? "available" : "unavailable",
            availableServerIndices: indices,
            deadServerIndices: deadIndices,
            defaultServerIndex: defaultIndex,
          });
        }
      )
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!active) return;
        setProbe({
          key,
          status: "unavailable",
          availableServerIndices: EMPTY_INDICES,
          deadServerIndices: EMPTY_INDICES,
          defaultServerIndex: 0,
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [ready, key, normalizedId, type, season, episode]);

  return useMemo<EmbedAvailability>(() => {
    if (!ready) {
      return {
        availability: detailsLoading ? "loading" : "unavailable",
        availableServerIndices: EMPTY_INDICES,
        deadServerIndices: EMPTY_INDICES,
        defaultServerIndex: 0,
      };
    }
    if (probe && probe.key === key) {
      return {
        availability: probe.status,
        availableServerIndices: probe.availableServerIndices,
        deadServerIndices: probe.deadServerIndices,
        defaultServerIndex: probe.defaultServerIndex,
      };
    }
    return {
      availability: "loading",
      availableServerIndices: EMPTY_INDICES,
      deadServerIndices: EMPTY_INDICES,
      defaultServerIndex: 0,
    };
  }, [ready, detailsLoading, probe, key]);
}
