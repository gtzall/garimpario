// A garment on a hanger, as physics. Pure numbers: no three.js, no DOM.
//
// The hanger is a rigid body with three freedoms: it slides on the rail, swings
// from its hook and twists around it. The cloth is a grid of points. Those on
// the shoulders move with the hanger; the others are pulled towards the shape
// the garment has when it hangs still, weakly at the hem and firmly near the
// shoulders, and are held together by threads that resist stretching.
import { clamp } from "@/lib/clock";

export const COLS = 13;
export const ROWS = 17;

export interface Cloth {
  /** rest position of each point: x from the hook, y down from the hook, px */
  rest: Float32Array;
  pos: Float32Array;
  vel: Float32Array;
  /** 1 moves with the hanger, 0 is the free hem */
  hold: Float32Array;
  threads: Uint16Array;
  lengths: Float32Array;
}

/**
 * width and height in px of the whole block; the hook is at (hookX, hookY) in
 * 0..1 of it; shoulders(u) gives how far down (0..1) the hanger holds the cloth.
 */
export function newCloth(width: number, height: number, hookX: number, hookY: number, shoulders: (u: number) => number): Cloth {
  const n = COLS * ROWS;
  const rest = new Float32Array(n * 3);
  const hold = new Float32Array(n);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const u = c / (COLS - 1);
      const v = r / (ROWS - 1);
      rest[i * 3] = (u - hookX) * width;
      rest[i * 3 + 1] = (v - hookY) * height;
      const below = v - shoulders(u);
      hold[i] = below <= 0 ? 1 : Math.max(0, 1 - below * 2.4) ** 2 * 0.8;
    }
  const pairs: number[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (c + 1 < COLS) pairs.push(i, i + 1);
      if (r + 1 < ROWS) pairs.push(i, i + COLS);
      if (c + 1 < COLS && r + 1 < ROWS) pairs.push(i, i + COLS + 1, i + 1, i + COLS);
    }
  const threads = new Uint16Array(pairs);
  const lengths = new Float32Array(pairs.length / 2);
  for (let k = 0; k < lengths.length; k++) {
    const a = threads[k * 2] * 3;
    const b = threads[k * 2 + 1] * 3;
    lengths[k] = Math.hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1]);
  }
  return { rest, pos: rest.slice(), vel: new Float32Array(n * 3), hold, threads, lengths };
}

export interface Hanger {
  /** slide along the rail away from home, px */
  x: number;
  vx: number;
  /** swing, radians, positive moves the hem to the right */
  swing: number;
  vSwing: number;
  twist: number;
  vTwist: number;
}
export const newHanger = (): Hanger => ({ x: 0, vx: 0, swing: 0, vSwing: 0, twist: 0, vTwist: 0 });

/**
 * One step of the hanger. `pull` is an acceleration along the rail. The hook
 * sticks until the pull beats the friction, then slides and slows down.
 */
export function stepHanger(h: Hanger, home: number, pull: number, length: number, dt: number) {
  const before = h.vx;
  const want = pull - (h.x - home) * 5;
  const friction = 130;
  if (Math.abs(h.vx) < 4 && Math.abs(want) < friction) h.vx = 0;
  else {
    h.vx += want * dt;
    const brake = (friction + Math.abs(h.vx) * 1.4) * dt;
    h.vx = Math.abs(h.vx) <= brake ? 0 : h.vx - Math.sign(h.vx) * brake;
  }
  h.vx = clamp(h.vx, -2600, 2600);
  h.x += h.vx * dt;
  // the body stays behind when the hook moves
  h.vSwing -= ((h.vx - before) / length) * 0.7;
  h.vSwing += (-Math.sin(h.swing) * 34 - h.vSwing * 2.3) * dt;
  h.vSwing = clamp(h.vSwing, -4.5, 4.5);
  h.swing = clamp(h.swing + h.vSwing * dt, -0.8, 0.8);
  h.vTwist += (-h.twist * 24 - h.vTwist * 2) * dt;
  h.vTwist = clamp(h.vTwist, -6, 6);
  h.twist = clamp(h.twist + h.vTwist * dt, -0.95, 0.95);
}

/** Neighbours cannot pass through each other: the one that is hit takes part of the speed. */
export function pushApart(hangers: Hanger[], homes: number[], gap: number, min: number, max: number) {
  const at = hangers.map((h, i) => homes[i] + h.x);
  const order = at.map((_, i) => i).sort((a, b) => at[a] - at[b]);
  const knock = (i: number, v: number) => {
    // a real hit turns them, leaning on each other does not
    if (Math.abs(v - hangers[i].vx) > 120) hangers[i].vTwist += clamp((v - hangers[i].vx) * 0.003, -1.4, 1.4);
    hangers[i].vx = v;
  };
  for (let pass = 0; pass < 4; pass++)
    for (let k = 0; k + 1 < order.length; k++) {
      const a = order[k];
      const b = order[k + 1];
      const over = gap - (homes[b] + hangers[b].x - homes[a] - hangers[a].x);
      if (over <= 0) continue;
      hangers[a].x -= over / 2;
      hangers[b].x += over / 2;
      const va = hangers[a].vx;
      const vb = hangers[b].vx;
      if (va > vb) {
        knock(a, va * 0.35 + vb * 0.65);
        knock(b, vb * 0.35 + va * 0.65);
      }
    }
  hangers.forEach((h, i) => {
    const there = homes[i] + h.x;
    if (there >= min && there <= max) return;
    h.x = clamp(there, min, max) - homes[i];
    h.vx *= -0.3;
  });
}

/** Moves the cloth one step after its hanger. Returns the fastest point speed, px per second. */
export function stepCloth(c: Cloth, h: Hanger, dt: number): number {
  const { rest, pos, vel, hold, threads, lengths } = c;
  const sin = Math.sin(h.swing);
  const cos = Math.cos(h.swing);
  const tc = Math.cos(h.twist);
  const ts = Math.sin(h.twist);
  const n = hold.length;
  const drag = Math.exp(-2.1 * dt);
  for (let i = 0; i < n; i++) {
    const k = i * 3;
    // where this point would be if the garment were a board on the hanger
    const bx = rest[k] * tc;
    const tx = bx * cos + rest[k + 1] * sin;
    const ty = -bx * sin + rest[k + 1] * cos;
    const tz = rest[k] * ts;
    const g = hold[i];
    if (g === 1) {
      vel[k] = (tx - pos[k]) / dt;
      vel[k + 1] = (ty - pos[k + 1]) / dt;
      vel[k + 2] = (tz - pos[k + 2]) / dt;
      pos[k] = tx;
      pos[k + 1] = ty;
      pos[k + 2] = tz;
      continue;
    }
    const pull = 46 + g * 420;
    const damp = drag * (1 - Math.min(0.5, g * 12 * dt));
    vel[k] = (vel[k] + (tx - pos[k]) * pull * dt) * damp;
    vel[k + 1] = (vel[k + 1] + (ty - pos[k + 1]) * pull * 1.6 * dt) * damp;
    vel[k + 2] = (vel[k + 2] + (tz - pos[k + 2]) * pull * 0.7 * dt) * damp;
  }
  const px = scratch(n * 3);
  px.set(pos);
  for (let i = 0; i < n; i++) {
    if (hold[i] === 1) continue;
    const k = i * 3;
    for (let a = 0; a < 3; a++) pos[k + a] += clamp(vel[k + a], -2400, 2400) * dt;
  }
  // threads do not stretch
  for (let pass = 0; pass < 3; pass++)
    for (let t = 0; t < lengths.length; t++) {
      const ia = threads[t * 2];
      const ib = threads[t * 2 + 1];
      const a = ia * 3;
      const b = ib * 3;
      const dx = pos[b] - pos[a];
      const dy = pos[b + 1] - pos[a + 1];
      const dz = pos[b + 2] - pos[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      // the upper end hangs from something, so the lower one gives way more
      const wa = hold[ia] === 1 ? 0 : ib - ia > 1 ? 0.3 : 1;
      const wb = hold[ib] === 1 ? 0 : 1;
      if (!wa && !wb) continue;
      // pulling is stiff, folding is easy
      const off = ((d - lengths[t]) / d) * (d > lengths[t] ? 0.9 : 0.4) / (wa + wb);
      pos[a] += dx * off * wa;
      pos[a + 1] += dy * off * wa;
      pos[a + 2] += dz * off * wa;
      pos[b] -= dx * off * wb;
      pos[b + 1] -= dy * off * wb;
      pos[b + 2] -= dz * off * wb;
    }
  let fastest = 0;
  for (let i = 0; i < n; i++) {
    if (hold[i] === 1) continue;
    const k = i * 3;
    for (let a = 0; a < 3; a++) vel[k + a] = (pos[k + a] - px[k + a]) / dt;
    fastest = Math.max(fastest, Math.abs(vel[k]) + Math.abs(vel[k + 1]) + Math.abs(vel[k + 2]));
  }
  return fastest;
}

let shared = new Float32Array(0);
const scratch = (size: number) => (shared.length === size ? shared : (shared = new Float32Array(size)));

/** A hand, or the air it moves, passing at (x, y) from the hook with a speed in px per second. */
export function brush(c: Cloth, x: number, y: number, vx: number, vy: number, radius: number) {
  const { pos, vel, hold } = c;
  for (let i = 0; i < hold.length; i++) {
    const k = i * 3;
    const d = Math.hypot(pos[k] - x, pos[k + 1] - y) / radius;
    if (d >= 1) continue;
    const w = (1 - d * d) * (1 - hold[i]);
    vel[k] += vx * 0.16 * w;
    vel[k + 1] += vy * 0.1 * w;
    vel[k + 2] -= Math.min(900, Math.abs(vx) + Math.abs(vy)) * 0.14 * w;
  }
}
