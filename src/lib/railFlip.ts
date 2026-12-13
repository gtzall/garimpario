// Filtering moves hangers: pieces slide along the rails to their new place,
// new ones come in from the end of the rail and the others are pulled off it.
import { useLayoutEffect, useRef, type RefObject } from "react";
import { calm, clamp, rest, spring, still, wake, type Spring } from "./clock";

/** One piece on the rail. x and y are how far it still is from its place. */
export interface Slide {
  homeX: number;
  homeY: number;
  x: Spring;
  y: Spring;
  swing: Spring;
  /** seconds before it starts to move: the far ones leave a little later */
  wait: number;
}

const zero = (): Spring => ({ x: 0, v: 0 });
export const hang = (homeX: number, homeY: number): Slide => ({ homeX, homeY, x: zero(), y: zero(), swing: zero(), wait: 0 });

/**
 * Gives a piece a new place. It stays where it is seen right now and keeps its
 * speed, so a second filter during the first bends the movement: nothing waits
 * for an animation to end and nothing is queued.
 */
export function retarget(s: Slide, homeX: number, homeY: number) {
  const dx = s.homeX - homeX;
  const dy = s.homeY - homeY;
  if (!dx && !dy) return;
  const resting = still(s.x, 0, 0.5, 5) && still(s.y, 0, 0.5, 5);
  s.x.x += dx;
  s.y.x += dy;
  s.homeX = homeX;
  s.homeY = homeY;
  s.wait = resting ? Math.min(0.14, Math.hypot(dx, dy) / 6000) : 0;
}

/** Close enough to its place for its name and price to come back. */
export const landed = (s: Slide) => s.wait <= 0 && Math.abs(s.x.x) < 5 && Math.abs(s.y.x) < 5 && Math.abs(s.x.v) < 60 && Math.abs(s.y.v) < 60;

/** Returns true while it still moves. */
export function stepSlide(s: Slide, dt: number): boolean {
  if (s.wait > 0) {
    s.wait -= dt;
    return true;
  }
  spring(s.x, 0, 95, 15, dt);
  spring(s.y, 0, 150, 20, dt);
  // hangs from its hook, so it trails behind the way it goes
  spring(s.swing, clamp(s.x.v * 0.006, -13, 13), 80, 7, dt);
  if (still(s.x, 0, 0.2, 2) && still(s.y, 0, 0.2, 2) && still(s.swing, 0, 0.05, 0.5)) {
    s.x = zero();
    s.y = zero();
    s.swing = zero();
    return false;
  }
  return true;
}

interface Leaving {
  el: HTMLElement;
  y: Spring;
  turn: number;
  life: number;
}

/**
 * `list` holds li elements with data-key; the first child of each one moves, so
 * the li keeps its true place and can be measured at any time.
 */
export function useRailFlip(list: RefObject<HTMLElement>, keys: string, pullOff = true) {
  const state = useRef({ slides: new Map<string, { el: HTMLElement; s: Slide }>(), leaving: [] as Leaving[] });

  useLayoutEffect(() => {
    const root = list.current;
    if (!root) return;
    const { slides } = state.current;
    const before = new Map(slides);
    slides.clear();
    // empty hangers are only a stand-in while loading: the first real pieces simply hang there
    const first = [...before.keys()].every((k) => k.startsWith("vazio-"));
    if (first) before.clear();
    const quiet = calm();
    const width = root.clientWidth;
    for (const li of root.querySelectorAll<HTMLElement>(":scope > li[data-key]")) {
      const key = li.dataset.key!;
      const el = li.firstElementChild as HTMLElement;
      const old = before.get(key);
      before.delete(key);
      if (old && !quiet) {
        retarget(old.s, li.offsetLeft, li.offsetTop);
        slides.set(key, { el, s: old.s });
        continue;
      }
      const s = hang(li.offsetLeft, li.offsetTop);
      if (!first && !quiet) {
        // pushed in from the nearer end of its rail
        s.x.x = li.offsetLeft > width / 2 ? width - li.offsetLeft + 80 : -li.offsetLeft - li.offsetWidth - 80;
        s.wait = 0.05;
      }
      slides.set(key, { el, s });
    }
    // what left is already out of the document; a copy of it is pulled up and away
    if (!quiet && !first && pullOff)
      for (const { el, s } of [...before.values()].slice(0, 10)) {
        const copy = el.cloneNode(true) as HTMLElement;
        copy.setAttribute("aria-hidden", "true");
        copy.inert = true;
        copy.classList.add("is-sliding");
        Object.assign(copy.style, { position: "absolute", left: `${s.homeX + s.x.x}px`, top: `${s.homeY + s.y.x}px`, width: `${state.current.slides.values().next().value?.el.offsetWidth ?? el.offsetWidth}px`, zIndex: "1", pointerEvents: "none" });
        root.append(copy);
        state.current.leaving.push({ el: copy, y: { x: 0, v: -120 }, turn: Math.random() < 0.5 ? -1 : 1, life: 0.45 });
      }
    // before the first frame, so no text is ever seen on the way
    for (const { el, s } of slides.values()) el.classList.toggle("is-sliding", !landed(s));
    wakeSlides(state.current);
  }, [list, keys, pullOff]);

  const bare = !keys;
  useLayoutEffect(() => {
    const here = state.current;
    const root = list.current;
    if (!root) return;
    // a new width changes every place at once: nothing should travel for that
    const ro = new ResizeObserver(() => {
      for (const { el, s } of here.slides.values()) {
        const li = el.parentElement;
        if (li && still(s.x, 0, 0.5, 5)) Object.assign(s, { homeX: li.offsetLeft, homeY: li.offsetTop });
      }
    });
    ro.observe(root);
    return () => {
      ro.disconnect();
      const step = steps.get(here);
      if (step) rest(step);
      for (const l of here.leaving) l.el.remove();
      here.leaving = [];
    };
  }, [list, bare]);
}

type Rail = { slides: Map<string, { el: HTMLElement; s: Slide }>; leaving: Leaving[] };
const steps = new WeakMap<Rail, (dt: number) => boolean>();

function wakeSlides(rail: Rail) {
  let step = steps.get(rail);
  if (!step) {
    step = (dt) => {
      let busy = false;
      for (const { el, s } of rail.slides.values()) {
        if (stepSlide(s, dt)) {
          busy = true;
          el.style.transform = `translate3d(${s.x.x.toFixed(2)}px,${s.y.x.toFixed(2)}px,0) rotate(${s.swing.x.toFixed(2)}deg)`;
          if (landed(s)) el.classList.remove("is-sliding");
        } else if (el.style.transform) {
          el.style.transform = "";
          el.classList.remove("is-sliding");
        }
      }
      for (const l of rail.leaving) {
        l.life -= dt;
        l.y.v -= 3600 * dt;
        l.y.x += l.y.v * dt;
        l.el.style.transform = `translate3d(0,${l.y.x.toFixed(1)}px,0) rotate(${((0.45 - l.life) * 26 * l.turn).toFixed(2)}deg)`;
        l.el.style.opacity = String(clamp(l.life * 6, 0, 1));
        if (l.life <= 0) l.el.remove();
        else busy = true;
      }
      rail.leaving = rail.leaving.filter((l) => l.life > 0);
      return busy;
    };
    steps.set(rail, step);
  }
  wake(step);
}

/**
 * Fewer results make the page shorter. The box keeps its height while the
 * pieces move, then gives the rest back slowly, so the footer never jumps in.
 */
export function useHeldHeight(box: RefObject<HTMLElement>, keys: string) {
  const last = useRef(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const natural = el.offsetHeight;
    const from = last.current;
    last.current = natural;
    if (calm() || from <= natural + 1) return;
    const run = el.animate([{ minHeight: `${from}px` }, { minHeight: `${from}px`, offset: 0.42, easing: "cubic-bezier(0.5, 0, 0.2, 1)" }, { minHeight: `${natural}px` }], 1150);
    return () => {
      // filtered again half way: go on from the height that is on screen
      if (run.playState === "running") last.current = el.offsetHeight;
      run.cancel();
    };
  }, [box, keys]);
}
