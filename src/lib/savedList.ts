import { useSyncExternalStore } from "react";

export function parseIds(raw: string | null, max: number): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0, max) : [];
  } catch {
    return [];
  }
}

/** A list of pieces kept in this browser only, so it works before anyone has an account. */
export function savedList(key: string, max: number) {
  const listeners = new Set<() => void>();
  let cache: string[] | null = null;

  const read = (): string[] => {
    if (cache) return cache;
    try {
      cache = parseIds(localStorage.getItem(key), max);
    } catch {
      cache = [];
    }
    return cache;
  };

  const write = (ids: string[]) => {
    cache = ids.slice(0, max);
    try {
      localStorage.setItem(key, JSON.stringify(cache));
    } catch {
      // storage blocked: the list lasts until the tab closes
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      cache = null;
      l();
    };
    listeners.add(l);
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };

  return { read, write, use: () => useSyncExternalStore(subscribe, read) };
}
