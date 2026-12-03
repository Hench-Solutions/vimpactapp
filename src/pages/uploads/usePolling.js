import { useEffect, useRef, useState } from "react";

const FIRST_MS = 3000;
const SLOWEST_MS = 15_000;

/**
 * Reloads while `watching` is not empty, waiting for each reply before timing
 * the next, and resting while the tab is hidden. The wait doubles while
 * `watching` stays the same, so an upload nobody finishes is asked about rarely.
 */
export function usePolling(watching, busy, reload) {
  const [visible, setVisible] = useState(() => !document.hidden);
  const wait = useRef(FIRST_MS);

  useEffect(() => {
    const check = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  // Something changed, so look again soon. Must stay above the timer's effect.
  useEffect(() => {
    wait.current = FIRST_MS;
  }, [watching]);

  useEffect(() => {
    if (!watching || busy || !visible) return undefined;
    const timer = setTimeout(() => {
      wait.current = Math.min(wait.current * 2, SLOWEST_MS);
      reload();
    }, wait.current);
    return () => clearTimeout(timer);
  }, [watching, busy, visible, reload]);
}
