import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/** Data newer than this is shown without asking the server again. */
const FRESH_MS = 30_000;

const cache = new Map(); // key → { data, error, at, promise }
const listeners = new Set();
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function load(key, fetcher) {
  const entry = cache.get(key) ?? {};
  if (entry.promise) return entry.promise; // one request per key at a time
  const next = { ...entry, error: null };
  next.promise = fetcher().then(
    (data) => {
      if (cache.get(key) === next) {
        cache.set(key, { data, at: Date.now() });
        emit();
      }
    },
    (error) => {
      if (cache.get(key) === next) {
        cache.set(key, { data: entry.data, error: error.message, at: 0 });
        emit();
      }
    },
  );
  cache.set(key, next);
  emit();
  return next.promise;
}

const clearHooks = new Set();

/** For other in-memory data that belongs to the signed-in user. */
export const onClearCache = (hook) => clearHooks.add(hook);

/** Forget everything. Call when the signed-in user changes. */
export function clearCache() {
  cache.clear();
  clearHooks.forEach((hook) => hook());
  emit();
}

/** After a change on the server: data under these keys is fetched again. */
export function invalidate(prefix) {
  for (const [key, entry] of cache) {
    if (key.startsWith(prefix)) cache.set(key, { data: entry.data, at: 0 });
  }
  emit();
}

/** Put data we already have into the cache. */
export function primeCache(key, data) {
  cache.set(key, { data, at: Date.now() });
  emit();
}

const isStale = (key, freshMs) => {
  const entry = cache.get(key);
  return (
    !entry ||
    (!entry.promise && !entry.error && Date.now() - entry.at > freshMs)
  );
};

/**
 * Cached server data. A page you return to shows what it had at once and, if
 * that is old, refreshes in the background. `loading` is true only when there
 * is nothing to show yet.
 *
 * keepPrevious: while a new key loads, keep showing the last key's data. Only
 * for tables changing page or filter — never for a form about one record.
 */
export function useResource(
  key,
  fetcher,
  { freshMs = FRESH_MS, keepPrevious = false } = {},
) {
  const stamp = useSyncExternalStore(subscribe, () => version);
  const entry = cache.get(key);
  const [previous, setPrevious] = useState(entry?.data);
  if (entry?.data !== undefined && entry.data !== previous)
    setPrevious(entry.data);
  const data = entry?.data ?? (keepPrevious ? previous : undefined);

  // Coming back to a page that failed tries again.
  useEffect(() => {
    const current = cache.get(key);
    if (current?.error) {
      cache.set(key, { data: current.data, at: 0 });
      emit();
    }
  }, [key]);

  useEffect(() => {
    if (isStale(key, freshMs)) load(key, fetcher);
    // stamp changes whenever the cache does, so invalidated data loads again.
  }, [key, stamp, fetcher, freshMs]);

  const reload = useCallback(() => {
    // A new entry without the running request: that reply is ignored and a new
    // request starts. Copying it would leave the key waiting for ever.
    const current = cache.get(key);
    if (current) cache.set(key, { data: current.data, at: 0 });
    return load(key, fetcher);
  }, [key, fetcher]);

  return {
    data,
    error: entry?.error ?? "",
    loading: data === undefined && !entry?.error,
    refreshing: !!entry?.promise,
    reload,
  };
}
