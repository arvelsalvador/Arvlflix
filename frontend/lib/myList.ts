import { useCallback, useSyncExternalStore } from "react";
import type { Movie } from "@/types/movie";

const MY_LIST_STORAGE_KEY = "arvlflix_my_list";
const EMPTY_MOVIES: Movie[] = [];

const myListListeners = new Set<() => void>();
let cachedMyListRaw: string | null = null;
let cachedMyListSnapshot: Movie[] = EMPTY_MOVIES;

function subscribeMyList(callback: () => void) {
  myListListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === MY_LIST_STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    myListListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getMyListSnapshot(): Movie[] {
  try {
    const raw = window.localStorage.getItem(MY_LIST_STORAGE_KEY);
    if (raw === cachedMyListRaw) return cachedMyListSnapshot;
    cachedMyListRaw = raw;
    if (!raw) {
      cachedMyListSnapshot = EMPTY_MOVIES;
      return cachedMyListSnapshot;
    }
    const parsed = JSON.parse(raw);
    cachedMyListSnapshot = Array.isArray(parsed) ? parsed : EMPTY_MOVIES;
    return cachedMyListSnapshot;
  } catch {
    return EMPTY_MOVIES;
  }
}

function getServerMyListSnapshot(): Movie[] {
  return EMPTY_MOVIES;
}

function saveMyList(next: Movie[]) {
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(MY_LIST_STORAGE_KEY, raw);
    cachedMyListRaw = raw;
    cachedMyListSnapshot = next;
  } catch {
    cachedMyListSnapshot = next;
  }
  myListListeners.forEach((listener) => listener());
}

export function useMyList() {
  const myList = useSyncExternalStore(
    subscribeMyList,
    getMyListSnapshot,
    getServerMyListSnapshot
  );

  const isInMyList = useCallback(
    (movieId: number) => myList.some((m) => m.id === movieId),
    [myList]
  );

  const toggleMyList = useCallback((movie: Movie) => {
    const current = getMyListSnapshot();
    const exists = current.some((m) => m.id === movie.id);
    const next = exists
      ? current.filter((m) => m.id !== movie.id)
      : [movie, ...current];
    saveMyList(next);
  }, []);

  return { myList, isInMyList, toggleMyList };
}
