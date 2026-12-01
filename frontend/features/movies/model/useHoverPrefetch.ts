import { useEffect, useRef } from "react";
import { MOVIE_PREFETCH_DELAY_MS } from "./constants";

export function useHoverPrefetch<T>(item: T, onPrefetch?: (item: T) => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const onMouseEnter = () => {
    if (!onPrefetch) return;
    clear();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onPrefetch(item);
    }, MOVIE_PREFETCH_DELAY_MS);
  };

  return { onMouseEnter, onMouseLeave: clear };
}