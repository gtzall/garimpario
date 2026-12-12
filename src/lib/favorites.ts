import { useSyncExternalStore } from "react";

// Favourites live in this browser only, so they work before anyone has an account.
const KEY = "garimpario:favoritas";
const listeners = new Set<() => void>();
let cache: string[] | null = null;

export function parseFavorites(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0, 200) : [];
  } catch {
    return [];
  }
}

function read(): string[] {
  if (cache) return cache;
  try {
    cache = parseFavorites(localStorage.getItem(KEY));
  } catch {
    cache = [];
  }
  return cache;
}

export function toggleFavorite(id: string) {
  const now = read();
  cache = now.includes(id) ? now.filter((x) => x !== id) : [id, ...now];
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // storage blocked: favourites last until the tab closes
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    l();
  };
  listeners.add(l);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export const useFavorites = () => useSyncExternalStore(subscribe, read);
