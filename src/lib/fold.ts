// A piece folded in three, like clothes going into a bag: it folds and flies to
// the bag, which swings and gets heavier, or it comes out, opens and is hung up.
// Everything here is an overlay. Nothing waits for it.
import { calm, clamp, spring, still, wake } from "./clock";
import { BAG } from "./moments";

interface Ghost {
  el: HTMLElement;
  flaps: HTMLElement[];
  width: number;
  height: number;
}

/** Three strips of the same drawing that fold over each other. */
function ghostOf(art: Element, box: { left: number; top: number; width: number; height: number }): Ghost {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.className = "pointer-events-none fixed left-0 top-0 z-[45] [perspective:900px]";
  Object.assign(el.style, { width: `${box.width}px`, height: `${box.height}px` });
  const strip = box.height / 3;
  const flaps = [0, 1, 2].map((i) => {
    const flap = document.createElement("div");
    Object.assign(flap.style, { position: "absolute", left: "0", top: `${i * strip}px`, width: "100%", height: `${strip + 0.5}px`, overflow: "hidden", transformOrigin: i === 0 ? "50% 100%" : "50% 0", zIndex: String([2, 1, 3][i]) });
    const copy = art.cloneNode(true) as HTMLElement;
    Object.assign(copy.style, { position: "absolute", left: "0", top: `${-i * strip}px`, width: `${box.width}px`, height: `${box.height}px`, opacity: "1", visibility: "visible" });
    flap.append(copy);
    el.append(flap);
    return flap;
  });
  document.body.append(el);
  return { el, flaps, width: box.width, height: box.height };
}

/** f is 0 open, 1 folded: the hem comes up first, then the shoulders come down. */
export const foldAngles = (f: number): [number, number] => [-172 * clamp((f - 0.42) / 0.58, 0, 1), 172 * clamp(f / 0.6, 0, 1)];

function pose(g: Ghost, f: number) {
  const [top, hem] = foldAngles(f);
  g.flaps[0].style.transform = `rotateX(${top.toFixed(1)}deg)`;
  g.flaps[2].style.transform = `rotateX(${hem.toFixed(1)}deg)`;
  g.flaps[0].style.filter = `brightness(${(1 + top / 420).toFixed(2)})`;
  g.flaps[2].style.filter = `brightness(${(1 - hem / 420).toFixed(2)})`;
}

// ---------- the bag ----------

let load = 0;
const bag = { swing: { x: 0, v: 0 }, sag: { x: 0, v: 0 } };
const landed = new Set<() => void>();
let inFlight = 0;

const bagStep = (dt: number) => {
  const el = document.querySelector<HTMLElement>("#sacola svg");
  if (!el) return false;
  spring(bag.swing, 0, 120, 4.2, dt);
  spring(bag.sag, Math.min(0.16, load * 0.035), 220, 12, dt);
  el.style.transform = `rotate(${bag.swing.x.toFixed(2)}deg) scale(${(1 + bag.sag.x * 0.45).toFixed(3)}, ${(1 + bag.sag.x).toFixed(3)})`;
  return !still(bag.swing, 0, 0.1, 1) || !still(bag.sag, Math.min(0.16, load * 0.035), 0.002, 0.02);
};

/** How many pieces it holds. The handle stays put and the bag hangs lower. */
export function weighBag(pieces: number) {
  load = pieces;
  if (calm()) return;
  wake(bagStep);
}

export function knockBag(push: number) {
  if (calm()) return;
  bag.swing.v += push;
  bag.sag.v += 2.4;
  wake(bagStep);
}

/** The count waits for a piece that is still in the air. Returns a way to stop listening. */
export function whenLanded(f: () => void): () => void {
  if (!inFlight) {
    f();
    return () => {};
  }
  landed.add(f);
  return () => void landed.delete(f);
}

/** What the thread of the moth is tied to, in client pixels, while it moves. */
export interface Tow {
  x: number;
  y: number;
  landed: boolean;
}

/** Folds the drawing `art` (seen in `box`) and drops it into the bag in the header. Returns the piece on its way, null when nothing flies. */
export function dropInBag(art: Element, box: DOMRect): Tow | null {
  const target = document.querySelector("#sacola")?.getBoundingClientRect();
  if (calm() || !target || !box.width) return null;
  const g = ghostOf(art, box);
  const tow: Tow = { x: box.left + box.width / 2, y: box.top + box.height / 2, landed: false };
  const x0 = box.left;
  const y0 = box.top;
  const x1 = target.left + target.width / 2 - box.width / 2;
  const y1 = target.top + target.height / 2 - box.height / 2;
  const fold = { x: 0, v: 0 };
  let t = 0;
  inFlight++;
  wake((dt) => {
    t += dt;
    spring(fold, 1, 130, 19, dt);
    pose(g, clamp(fold.x, 0, 1));
    // it waits for the first fold, then goes up and over into the bag
    const k = clamp((t * 1000 - BAG.fold) / BAG.flight, 0, 1);
    const e = k * k * (3 - 2 * k);
    const size = 1 - e * (1 - Math.min(0.2, 26 / box.width));
    const x = x0 + (x1 - x0) * e;
    const y = y0 + (y1 - y0) * e - Math.sin(e * Math.PI) * 90 + clamp((k - 0.93) / 0.07, 0, 1) * 10;
    g.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(Math.sin(e * Math.PI) * 14).toFixed(1)}deg) scale(${size.toFixed(3)})`;
    tow.x = x + box.width / 2;
    tow.y = y + box.height / 2;
    if (k < 1) return true;
    tow.landed = true;
    g.el.remove();
    inFlight--;
    knockBag(x1 >= x0 ? -190 : 190);
    for (const f of landed) f();
    landed.clear();
    return false;
  });
  return tow;
}

/** Out of the bag: opens where it lay and is pulled up to the rail. */
export function hangBackUp(art: Element, box: DOMRect) {
  if (calm() || !box.width) return;
  const g = ghostOf(art, box);
  const fold = { x: 1, v: 0 };
  const swing = { x: 0, v: 60 };
  const size = { x: 1, v: 0 };
  let t = 0;
  let y = box.top;
  let v = 0;
  wake((dt) => {
    t += dt;
    spring(fold, 0, 120, 15, dt);
    spring(size, 1.7, 90, 12, dt);
    spring(swing, 0, 70, 3, dt);
    pose(g, clamp(fold.x, 0, 1));
    if (t > 0.42) v -= 3400 * dt;
    y += v * dt;
    g.el.style.transformOrigin = "50% 0";
    g.el.style.transform = `translate3d(${box.left}px,${y.toFixed(1)}px,0) rotate(${swing.x.toFixed(2)}deg) scale(${size.x.toFixed(3)})`;
    if (y + box.height * 2 > 0) return true;
    g.el.remove();
    return false;
  });
}
