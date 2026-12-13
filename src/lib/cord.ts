// A ball chain that hangs, swings, stretches when it is pulled and snaps back.
export interface Cord {
  /** x, y per node, in drawing units, y down */
  now: Float32Array;
  before: Float32Array;
  link: number;
}

export const NODES = 10;

export function newCord(x: number, y: number, length: number): Cord {
  const now = new Float32Array(NODES * 2);
  const link = length / (NODES - 1);
  for (let i = 0; i < NODES; i++) now.set([x, y + i * link], i * 2);
  return { now, before: now.slice(), link };
}

const STEP = 1 / 120;

/** Moves the chain. `hand` is where the last bead is held, null when it is free. Returns the fastest bead, in units per second. */
export function stepCord(c: Cord, ax: number, ay: number, hand: { x: number; y: number } | null, dt: number): number {
  const { now, before, link } = c;
  const last = (NODES - 1) * 2;
  const steps = Math.max(1, Math.round(dt / STEP));
  for (let s = 0; s < steps; s++) {
    for (let i = 2; i < now.length; i++) {
      const v = (now[i] - before[i]) * 0.991;
      before[i] = now[i];
      now[i] += v + (i % 2 ? 1500 * STEP * STEP : 0);
    }
    for (let k = 0; k < 14; k++) {
      now[0] = ax;
      now[1] = ay;
      if (hand) {
        now[last] = hand.x;
        now[last + 1] = hand.y;
      }
      for (let i = 0; i < last; i += 2) {
        const dx = now[i + 2] - now[i];
        const dy = now[i + 3] - now[i + 1];
        const d = Math.hypot(dx, dy) || 1e-6;
        // it gives a little, which is what makes it snap
        const pull = ((d - link) / d) * 0.82;
        const a = i === 0 ? 0 : 1;
        const b = hand && i + 2 === last ? 0 : 1;
        const all = a + b || 1;
        now[i] += (dx * pull * a) / all;
        now[i + 1] += (dy * pull * a) / all;
        now[i + 2] -= (dx * pull * b) / all;
        now[i + 3] -= (dy * pull * b) / all;
      }
    }
  }
  let fast = 0;
  for (let i = 2; i < now.length; i++) fast = Math.max(fast, Math.abs(now[i] - before[i]) / STEP);
  return fast;
}

/** 1 at rest, more while it is stretched. */
export function stretch(c: Cord): number {
  const last = (NODES - 1) * 2;
  return Math.hypot(c.now[last] - c.now[0], c.now[last + 1] - c.now[1]) / (c.link * (NODES - 1));
}

/** A switch on a chain: one click per pull. It is ready again only when the chain has been let go. */
export function newSwitch() {
  let ready = true;
  return (length: number, held: boolean): boolean => {
    if (ready && length > 1.16) {
      ready = false;
      return true;
    }
    if (!held && length < 1.06) ready = true;
    return false;
  };
}
