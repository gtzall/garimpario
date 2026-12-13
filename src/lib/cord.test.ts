import { describe, expect, it } from "vitest";
import { NODES, newCord, newSwitch, stepCord, stretch } from "./cord";

const run = (c: ReturnType<typeof newCord>, hand: { x: number; y: number } | null, seconds: number, dt = 1 / 60) => {
  let fast = 0;
  for (let t = 0; t < seconds; t += dt) fast = stepCord(c, 0, 0, hand, dt);
  return fast;
};

describe("the cord of the lamp", () => {
  it("hangs still under its own weight", () => {
    const c = newCord(0, 0, 70);
    expect(run(c, null, 4)).toBeLessThan(2);
    expect(stretch(c)).toBeGreaterThan(0.97);
    expect(stretch(c)).toBeLessThan(1.05);
  });

  it("stretches in the hand and comes back when it is let go", () => {
    const c = newCord(0, 0, 70);
    run(c, { x: 0, y: 95 }, 0.3);
    expect(stretch(c)).toBeGreaterThan(1.3);
    run(c, null, 6);
    expect(stretch(c)).toBeLessThan(1.05);
    expect(c.now[(NODES - 1) * 2]).toBeCloseTo(0, 0);
  });

  it("survives wild pulling on a slow device", () => {
    const c = newCord(0, 0, 70);
    for (let i = 0; i < 200; i++) stepCord(c, Math.sin(i) * 20, 0, i % 3 ? { x: Math.sin(i * 7) * 120, y: Math.cos(i * 5) * 120 } : null, 1 / 30);
    expect([...c.now].every((v) => Number.isFinite(v) && Math.abs(v) < 600)).toBe(true);
  });

  it("clicks once per pull", () => {
    const click = newSwitch();
    const pull = [1, 1.2, 1.4, 1, 1.3].map((v) => click(v, true));
    expect(pull).toEqual([false, true, false, false, false]);
    expect([1.1, 1, 1].map((v) => click(v, false))).toEqual([false, false, false]);
    expect(click(1.3, true)).toBe(true);
  });
});
