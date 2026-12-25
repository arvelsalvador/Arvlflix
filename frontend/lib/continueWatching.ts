import { useCallback, useSyncExternalStore } from "react";

export interface ContinueWatchingItem {
  key: string;
  id: number;
  kind: "movie" | "series" | "anime";
  title: string;
  poster: string;
  backdrop?: string;
  year?: number;
  quality?: string;
  genre?: string;
  rating?: number;
  href: string;
  subtitle?: string;
  currentTime: number;
  duration: number;
  progress: number;
  updatedAt: number;
}

const STORAGE_KEY = "arvlflix_continue_watching";
const MAX_ITEMS = 12;
const EMPTY_ITEMS: ContinueWatchingItem[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: ContinueWatchingItem[] = EMPTY_ITEMS;

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): ContinueWatchingItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = EMPTY_ITEMS;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw);
    cachedSnapshot = Array.isArray(parsed) ? parsed : EMPTY_ITEMS;
    return cachedSnapshot;
  } catch {
    return EMPTY_ITEMS;
  }
}

function getServerSnapshot(): ContinueWatchingItem[] {
  return EMPTY_ITEMS;
}

function saveItems(next: ContinueWatchingItem[]) {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedSnapshot = next;
  } catch {
    cachedSnapshot = next;
  }
  listeners.forEach((l) => l());
}

export function upsertContinueWatching(
  item: Omit<ContinueWatchingItem, "progress" | "updatedAt"> & {
    progress?: number;
  }
) {
  const computedProgress =
    item.duration > 0
      ? Math.min(100, Math.max(0, (item.currentTime / item.duration) * 100))
      : Math.min(100, Math.max(0, item.progress ?? 0));

  const current = getSnapshot();

  // If the user finished watching (>= 95%), remove it from Continue Watching
  if (computedProgress >= 95) {
    const filtered = current.filter((i) => i.key !== item.key);
    if (filtered.length !== current.length) {
      saveItems(filtered);
    }
    return;
  }

  const entry: ContinueWatchingItem = {
    ...item,
    progress: Math.round(computedProgress),
    updatedAt: Date.now(),
  };

  const next = [entry, ...current.filter((i) => i.key !== item.key)].slice(
    0,
    MAX_ITEMS
  );
  saveItems(next);
}

export function removeContinueWatching(key: string) {
  const current = getSnapshot();
  const next = current.filter((i) => i.key !== key);
  if (next.length !== current.length) {
    saveItems(next);
  }
}

export function useContinueWatching() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const remove = useCallback((key: string) => {
    removeContinueWatching(key);
  }, []);

  return { items, remove };
}
