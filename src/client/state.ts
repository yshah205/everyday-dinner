// Small React helpers: which family member this phone belongs to, a tiny router, and live data.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

// ---- Who is using this phone (remembered on the device; no login) ----

const meKey = (token: string) => `ed:me:${token}`;

export function useMe(token: string): [string | null, (id: string | null) => void] {
  const [me, setMe] = useState<string | null>(() => localStorage.getItem(meKey(token)));
  const update = useCallback(
    (id: string | null) => {
      if (id) localStorage.setItem(meKey(token), id);
      else localStorage.removeItem(meKey(token));
      setMe(id);
    },
    [token],
  );
  return [me, update];
}

// ---- Router: plain URLs, no library ----

const listeners = new Set<() => void>();
window.addEventListener("popstate", () => smoothly(() => listeners.forEach((l) => l())));

export function navigate(path: string) {
  if (path === location.pathname + location.search) return;
  smoothly(() => {
    history.pushState(null, "", path);
    listeners.forEach((l) => l());
    window.scrollTo(0, 0);
  });
}

/**
 * Animates a page change: the old page fades into the new one, and a dish photo that is on
 * both pages glides from one spot to the other. Phones without this feature just switch pages.
 */
function smoothly(change: () => void) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) return change();
  document.startViewTransition(() => flushSync(change));
}

export function usePath(): string {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => location.pathname,
  );
}

// ---- Live data: loads, refreshes every few seconds and when the page comes back into view ----

export function useLive<T>(load: () => Promise<T>, intervalMs = 10000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load");
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), intervalMs);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, intervalMs]);

  return { data, error, refresh };
}
