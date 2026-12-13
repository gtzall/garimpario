// Traça's skeleton: one pose per state, and the path she flies. Pure numbers,
// drawn by components/TracaFigure.tsx. Units are those of her 100x100 drawing.
import type { TracaName } from "./traca";

export interface Pose {
  /** fore and hind wings: angle (up is positive) and how open they are */
  fore: number;
  foreOpen: number;
  hind: number;
  hindOpen: number;
  /** body: lean, lift, and squash (1 is none, less is flatter) */
  lean: number;
  lift: number;
  squash: number;
  headX: number;
  headY: number;
  headTilt: number;
  /** antennae angle, up is positive */
  ant: number;
  lid: number;
  pupil: number;
  mouth: "flat" | "sad" | "o" | "smile";
  /** hands, in drawing units */
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  /** hanging upside down from a hanger, 0 or 1 */
  hang: number;
  prop: "" | "lantern" | "needle" | "receipt" | "thread";
  /** how she gets into this pose */
  stiffness: number;
  damping: number;
}

export const REST: Pose = {
  fore: 0, foreOpen: 1, hind: 0, hindOpen: 1, lean: 0, lift: 0, squash: 1,
  headX: 0, headY: 0, headTilt: 0, ant: 0, lid: 0.36, pupil: 1, mouth: "flat",
  lx: 44, ly: 66, rx: 56, ry: 66, hang: 0, prop: "", stiffness: 130, damping: 15,
};

export const POSES: Record<TracaName, Pose> = {
  perch: REST,
  arrive: { ...REST, fore: 16, hind: 8, ant: -16, lid: 0.1, lx: 40, ly: 74, rx: 60, ry: 74, stiffness: 190, damping: 17 },
  greet: { ...REST, fore: 9, hind: 4, lean: -5, ant: 10, lid: 0.16, mouth: "smile", rx: 79, ry: 30, stiffness: 170, damping: 13 },
  look: { ...REST, fore: 4, hind: -3, headY: -2.5, ant: 13, lid: 0.04, pupil: 1.18, stiffness: 240, damping: 20 },
  // points to her own right; the figure is mirrored towards the open side of the page
  point: { ...REST, fore: 3, foreOpen: 0.9, hind: 10, lean: 13, headTilt: -7, ant: 4, lid: 0.12, mouth: "smile", rx: 92, ry: 52, lx: 36, ly: 62, stiffness: 210, damping: 14 },
  sleep: { ...REST, fore: -58, foreOpen: 0.62, hind: -40, hindOpen: 0.6, lift: 4, squash: 1.05, headY: 3, headTilt: 5, ant: -38, lid: 1, lx: 46, ly: 60, rx: 54, ry: 60, hang: 1, stiffness: 42, damping: 9 },
  startled: { ...REST, fore: 30, foreOpen: 1.12, hind: 20, hindOpen: 1.12, lift: -9, squash: 1.14, headY: -4, ant: 30, lid: 0, pupil: 0.55, mouth: "o", lx: 30, ly: 40, rx: 70, ry: 40, stiffness: 560, damping: 20 },
  carry: { ...REST, fore: 18, hind: 8, lean: 4, ant: -12, lid: 0.12, mouth: "smile", lx: 46, ly: 88, rx: 54, ry: 88, prop: "thread", stiffness: 190, damping: 16 },
  giveBack: { ...REST, fore: 12, foreOpen: 0.94, hind: 14, lean: -7, headTilt: 8, ant: -6, lid: 0.42, lx: 22, ly: 50, rx: 78, ry: 50, stiffness: 120, damping: 12 },
  stitch: { ...REST, fore: -10, foreOpen: 0.86, hind: -12, lean: 5, headX: 3, headY: 5, headTilt: 9, ant: 6, lid: 0.5, pupil: 0.85, lx: 44, ly: 72, rx: 68, ry: 62, prop: "needle", stiffness: 200, damping: 16 },
  search: { ...REST, fore: -14, foreOpen: 0.8, hind: -8, lean: 15, headX: 4, headY: 3, ant: 18, lid: 0.2, pupil: 1.2, rx: 90, ry: 58, lx: 40, ly: 64, prop: "lantern", stiffness: 110, damping: 13 },
  sad: { ...REST, fore: -27, foreOpen: 0.84, hind: -22, hindOpen: 0.84, lift: 3, squash: 0.93, headY: 5, headTilt: -8, ant: -34, lid: 0.55, mouth: "sad", lx: 43, ly: 76, rx: 57, ry: 76, stiffness: 60, damping: 11 },
  lamp: { ...REST, fore: 22, foreOpen: 1.06, hind: 12, lift: -2, headY: -6, ant: 24, lid: 0, pupil: 0.5, mouth: "o", lx: 34, ly: 22, rx: 66, ry: 22, stiffness: 180, damping: 11 },
  receipt: { ...REST, fore: 8, hind: -4, lean: -3, headY: 3, headTilt: 4, ant: 12, lid: 0.22, mouth: "smile", lx: 26, ly: 54, rx: 74, ry: 54, prop: "receipt", stiffness: 150, damping: 14 },
  dismissed: { ...REST, fore: 14, hind: 6, lean: -8, ant: -20, lid: 0.5, mouth: "flat", lx: 38, ly: 70, rx: 62, ry: 70, stiffness: 190, damping: 17 },
};

// ---------- flight ----------

export interface Flight {
  x0: number;
  y0: number;
  /** speed at both ends, px per second */
  vx0: number;
  vy0: number;
  x1: number;
  y1: number;
  vx1: number;
  vy1: number;
  seconds: number;
  /** side-to-side flutter, px */
  flutter: number;
}

/**
 * A moth never flies straight: she leaves upwards, wanders off the line and
 * drops onto the landing edge from above. The speed she already has is kept,
 * so a new target in mid air bends the path instead of restarting it.
 */
export function planFlight(x0: number, y0: number, vx0: number, vy0: number, x1: number, y1: number, pace = 1): Flight {
  const far = Math.hypot(x1 - x0, y1 - y0);
  const seconds = Math.max(0.5, Math.min(1.5, 0.45 + far / 950)) / pace;
  const standing = Math.hypot(vx0, vy0) < 60;
  const boost = Math.min(900, 260 + far * 0.9);
  return {
    x0, y0, x1, y1,
    vx0: standing ? -Math.sign(x1 - x0) * far * 0.35 : vx0,
    vy0: standing ? -boost : vy0,
    vx1: (x1 - x0) * 0.25,
    vy1: Math.min(520, 160 + far * 0.5),
    seconds,
    flutter: Math.min(16, far / 28),
  };
}

/** Position at t in 0..1 along a cubic Hermite curve, with the flutter fading out at both ends. */
export function flyAt(f: Flight, t: number): { x: number; y: number } {
  const t2 = t * t;
  const t3 = t2 * t;
  const a = 2 * t3 - 3 * t2 + 1;
  const b = (t3 - 2 * t2 + t) * f.seconds;
  const c = -2 * t3 + 3 * t2;
  const d = (t3 - t2) * f.seconds;
  const wander = Math.sin(t * Math.PI) ** 2 * f.flutter;
  return {
    x: a * f.x0 + b * f.vx0 + c * f.x1 + d * f.vx1 + wander * Math.sin(t * f.seconds * 17),
    y: a * f.y0 + b * f.vy0 + c * f.y1 + d * f.vy1 + wander * 0.6 * Math.cos(t * f.seconds * 23),
  };
}

/** Beats per second and reach of the wings: hard at take-off, a glide in the middle, a flare to brake. */
export function wingbeat(t: number): { hz: number; reach: number } {
  if (t < 0.3) return { hz: 14 - t * 14, reach: 1 };
  if (t < 0.72) return { hz: 8.5, reach: 0.42 + 0.3 * Math.abs(t - 0.5) };
  return { hz: 11, reach: 0.9 };
}

/** Seconds until the next blink. Now and then a quick second one follows. */
export const nextBlink = (rand: () => number) => (rand() < 0.18 ? 0.22 : 1.7 + rand() * rand() * 6);
