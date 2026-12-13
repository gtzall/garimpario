// The lamp at the bottom of the wardrobe lights the whole shop, on every page,
// and the shop remembers whether it was left on.
import { useSyncExternalStore } from "react";

const KEY = "garimpario:luz";
const listeners = new Set<() => void>();
let lit = true;

export const isLit = () => lit;

export function onLights(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function setLights(on: boolean) {
  lit = on;
  if (on) delete document.documentElement.dataset.light;
  else document.documentElement.dataset.light = "off";
  const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (bar) bar.content = on ? "#f4701f" : "#2e0e22";
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "apagada");
  } catch {
    // storage blocked: the light still works, it is only not remembered
  }
  for (const l of listeners) l();
}

/** Before the first render, so nobody who left it off is dazzled. */
export function restoreLights() {
  try {
    if (localStorage.getItem(KEY) === "apagada") setLights(false);
  } catch {
    // storage blocked: it starts lit
  }
}

export const useLights = () => useSyncExternalStore(onLights, isLit);
