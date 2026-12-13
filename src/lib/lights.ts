// The lamp at the bottom of the wardrobe lights the whole shop, on every page,
// and the shop remembers whether it was left on.
import { useLayoutEffect, useSyncExternalStore } from "react";
import { rest, wake } from "./clock";

const KEY = "garimpario:luz";
const listeners = new Set<() => void>();
let lit = true;

export const isLit = () => lit;

export function onLights(l: () => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

const value = () => (lit ? "on" : "off");
const dim = (el: HTMLElement) => void (el.dataset.light = value());
/** Its own mark, because what the body passes on would reach every element at once. */
const ground = () => void (document.body.dataset.ground = value());
const regions = () => [...document.querySelectorAll<HTMLElement>("[data-lights]")];

/**
 * The colours of a whole page are too much for one frame of a phone, so the
 * light goes region by region, from the lamp outwards: the footer at once, then
 * the header, then each section, the nearest to the screen first. A section that
 * is done stops the change that reaches it from above.
 */
function* spread() {
  const all = regions();
  const main = all.find((el) => el.tagName === "MAIN");
  for (const el of all) if (el.tagName === "FOOTER") dim(el);
  yield;
  for (const el of all) if (el !== main && el.tagName !== "FOOTER") dim(el);
  ground();
  yield;
  if (!main) return;
  const far = (el: Element) => {
    const r = el.getBoundingClientRect();
    return Math.max(0, r.top - innerHeight, -r.bottom);
  };
  // a page is one wrapper with its sections inside; lists are split once more
  const parts = [...main.children].flatMap((page) => (page.childElementCount > 1 ? [...page.children] : [page])).flatMap((part) => (part.querySelectorAll("*").length > 260 && part.childElementCount > 1 ? [...part.children] : [part]));
  const sorted = parts.map((el) => [far(el), el as HTMLElement] as const).sort((a, b) => a[0] - b[0]);
  for (const [, el] of sorted) {
    dim(el);
    yield;
  }
  // the page as a whole, for whatever comes into it later, and parts that were marked another time
  dim(main);
  yield;
  for (const el of main.querySelectorAll<HTMLElement>("[data-light]"))
    if (el.dataset.light !== value()) {
      dim(el);
      yield;
    }
}

let running: Generator | null = null;
const step = () => {
  if (running?.next().done) running = null;
  return Boolean(running);
};

/** Everything at once: for the first paint and for what has just been mounted. */
export function applyLights() {
  rest(step);
  running = null;
  for (const el of regions()) dim(el);
  ground();
  for (const el of document.querySelectorAll<HTMLElement>("[data-light]")) if (el.dataset.light !== value()) dim(el);
}
export const useRegionLights = () => useLayoutEffect(applyLights, []);

export function setLights(on: boolean) {
  lit = on;
  running = spread();
  step();
  wake(step);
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
