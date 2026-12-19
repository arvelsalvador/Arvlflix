"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { MobileCatalogItem, MobileMediaKind } from "./mobileTypes";

const MY_LIST_STORAGE_KEY = "arvlflix_my_list";

export interface StoredSavedEntry {
  id: number;
  _tvKind?: MobileMediaKind;
  title?: string;
  title_english?: string;
  name?: string;
  year?: number;
  rating?: number;
  genres?: string[];
  poster?: string;
  medium_cover_image?: string;
  large_cover_image?: string;
  background_image?: string;
  imdb_code?: string;
  imdb_id?: string | null;
  summary?: string;
}

const EMPTY_SAVED: StoredSavedEntry[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: StoredSavedEntry[] = EMPTY_SAVED;

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === MY_LIST_STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): StoredSavedEntry[] {
  try {
    const raw = window.localStorage.getItem(MY_LIST_STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = EMPTY_SAVED;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw);
    cachedSnapshot = Array.isArray(parsed) ? parsed : EMPTY_SAVED;
    return cachedSnapshot;
  } catch {
    return EMPTY_SAVED;
  }
}

function getServerSnapshot(): StoredSavedEntry[] {
  return EMPTY_SAVED;
}

function writeSnapshot(next: StoredSavedEntry[]) {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(MY_LIST_STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedSnapshot = next;
  } catch {
    cachedSnapshot = next;
  }
  listeners.forEach((cb) => cb());
}

export function normalizeSavedEntry(entry: StoredSavedEntry): MobileCatalogItem {
  const kind: MobileMediaKind =
    entry._tvKind === "series" || entry._tvKind === "anime"
      ? entry._tvKind
      : "movie";
  return {
    id: Number(entry.id),
    kind,
    title: entry.title_english || entry.title || entry.name || "Untitled",
    year: Number(entry.year) || 0,
    rating: Number(entry.rating) || 0,
    poster:
      entry.poster || entry.medium_cover_image || entry.large_cover_image || "",
    backdrop: entry.background_image || "",
    genres: Array.isArray(entry.genres) ? entry.genres : [],
    summary: entry.summary || "",
    imdbCode: entry.imdb_code || entry.imdb_id || undefined,
  };
}

function toStoredEntry(item: MobileCatalogItem): StoredSavedEntry {
  return {
    id: item.id,
    _tvKind: item.kind,
    title: item.title,
    title_english: item.title,
    name: item.kind === "series" ? item.title : undefined,
    year: item.year,
    rating: item.rating,
    genres: item.genres,
    poster: item.poster,
    medium_cover_image: item.poster,
    large_cover_image: item.poster,
    background_image: item.backdrop,
    imdb_code: item.imdbCode,
    summary: item.summary,
  };
}

export function useMobileSaved() {
  const rawItems = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const savedItems: MobileCatalogItem[] = rawItems.map(normalizeSavedEntry);

  const isSaved = useCallback(
    (id: number, kind?: MobileMediaKind) =>
      rawItems.some((item) => {
        const itemKind: MobileMediaKind =
          item._tvKind === "series" || item._tvKind === "anime"
            ? item._tvKind
            : "movie";
        if (String(item.id) !== String(id)) return false;
        return kind ? itemKind === kind : true;
      }),
    [rawItems]
  );

  const toggleSaved = useCallback((item: MobileCatalogItem) => {
    const current = getSnapshot();
    const exists = current.some((entry) => {
      const entryKind: MobileMediaKind =
        entry._tvKind === "series" || entry._tvKind === "anime"
          ? entry._tvKind
          : "movie";
      return String(entry.id) === String(item.id) && entryKind === item.kind;
    });
    const next = exists
      ? current.filter((entry) => {
          const entryKind: MobileMediaKind =
            entry._tvKind === "series" || entry._tvKind === "anime"
              ? entry._tvKind
              : "movie";
          return !(
            String(entry.id) === String(item.id) && entryKind === item.kind
          );
        })
      : [toStoredEntry(item), ...current];
    writeSnapshot(next);
    return !exists;
  }, []);

  const removeSaved = useCallback((id: number, kind: MobileMediaKind) => {
    const current = getSnapshot();
    const next = current.filter((entry) => {
      const entryKind: MobileMediaKind =
        entry._tvKind === "series" || entry._tvKind === "anime"
          ? entry._tvKind
          : "movie";
      return !(String(entry.id) === String(id) && entryKind === kind);
    });
    writeSnapshot(next);
  }, []);

  return { savedItems, isSaved, toggleSaved, removeSaved };
}
