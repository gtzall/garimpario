import { describe, expect, it } from "vitest";
import { POSES, flyAt, nextBlink, planFlight, wingbeat } from "./rig";
import { spring } from "./clock";

describe("poses", () => {
  it("gives every state a body of its own", () => {
    const seen = new Map<string, string>();
    for (const [name, pose] of Object.entries(POSES)) {
      const key = JSON.stringify(pose);
      expect(seen.get(key), name).toBeUndefined();
      seen.set(key, name);
    }
  });

  it("settles every pose transition without blowing up, even at 30 fps", () => {
    for (const [name, pose] of Object.entries(POSES)) {
      const s = { x: -80, v: 900 };
      for (let i = 0; i < 30 * 4; i++) spring(s, pose.fore, pose.stiffness, pose.damping, 1 / 30);
      expect(Math.abs(s.x - pose.fore), name).toBeLessThan(0.5);
    }
  });
});

describe("flight", () => {
  it("starts and lands exactly where asked", () => {
    const f = planFlight(10, 400, 0, 0, 900, 80);
    expect(flyAt(f, 0)).toEqual({ x: 10, y: 400 });
    expect(flyAt(f, 1).x).toBeCloseTo(900, 5);
    expect(flyAt(f, 1).y).toBeCloseTo(80, 5);
  });

  it("leaves upwards and lands from above", () => {
    const f = planFlight(0, 300, 0, 0, 600, 300);
    expect(flyAt(f, 0.08).y).toBeLessThan(300);
    expect(flyAt(f, 0.95).y).toBeLessThan(300);
  });

  it("bends instead of jumping when the target changes in mid air", () => {
    const a = planFlight(0, 300, 0, 0, 600, 300);
    const h = 0.001;
    const p = flyAt(a, 0.5);
    const q = flyAt(a, 0.5 + h);
    const vx = (q.x - p.x) / (h * a.seconds);
    const vy = (q.y - p.y) / (h * a.seconds);
    const b = planFlight(p.x, p.y, vx, vy, 100, 700);
    const r = flyAt(b, h);
    expect(flyAt(b, 0)).toEqual(p);
    expect((r.x - p.x) / (h * b.seconds)).toBeCloseTo(vx, -1.3);
    expect((r.y - p.y) / (h * b.seconds)).toBeCloseTo(vy, -1.3);
  });

  it("beats hard to leave the edge and glides in between", () => {
    expect(wingbeat(0).hz).toBeGreaterThan(wingbeat(0.5).hz);
    expect(wingbeat(0.5).reach).toBeLessThan(wingbeat(0.1).reach);
  });

  it("blinks at uneven times", () => {
    const times = [0.1, 0.5, 0.9, 0.3].map((v) => nextBlink(() => v));
    expect(new Set(times).size).toBe(4);
  });
});
