// The one animation clock of the site. Everything that moves by physics steps
// here, in one requestAnimationFrame. A step returns true while it still has
// something to move; when nothing does, the clock stops. Hidden tabs get no
// frames from the browser, so they cost nothing.
export type Step = (dt: number, now: number) => boolean;

const awake = new Set<Step>();
let frame = 0;
let ticking = false;
let before = 0;

function tick(now: number) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - before) / 1000));
  before = now;
  frame = 0;
  ticking = true;
  try {
    for (const step of [...awake]) if (awake.has(step) && !step(dt, now)) awake.delete(step);
  } finally {
    ticking = false;
    if (awake.size) frame = requestAnimationFrame(tick);
  }
}

export function wake(step: Step) {
  awake.add(step);
  if (frame || ticking) return;
  before = performance.now();
  frame = requestAnimationFrame(tick);
}

export const rest = (step: Step) => void awake.delete(step);

// ---------- springs ----------

export interface Spring {
  x: number;
  v: number;
}

/** One damped step towards `to`. Keeps its speed when `to` changes, so it can be interrupted at any time. */
export function spring(s: Spring, to: number, stiffness: number, damping: number, dt: number) {
  s.v += ((to - s.x) * stiffness - s.v * damping) * dt;
  s.x += s.v * dt;
}

export const still = (s: Spring, to: number, near = 0.05, slow = 0.4) => Math.abs(s.x - to) < near && Math.abs(s.v) < slow;

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
