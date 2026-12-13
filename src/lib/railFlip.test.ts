import { describe, expect, it } from "vitest";
import { hang, landed, retarget, stepSlide } from "./railFlip";

const seen = (s: ReturnType<typeof hang>) => [s.homeX + s.x.x, s.homeY + s.y.x];
const run = (s: ReturnType<typeof hang>, seconds: number, dt = 1 / 60) => {
  let t = 0;
  while (t < seconds && stepSlide(s, dt)) t += dt;
  return t;
};

describe("filtering the rail", () => {
  it("starts where the piece is seen and ends in its place", () => {
    const s = hang(0, 0);
    retarget(s, 600, 320);
    expect(seen(s)).toEqual([0, 0]);
    expect(run(s, 4)).toBeLessThan(2.2);
    expect(seen(s)).toEqual([600, 320]);
  });

  it("lets the text back in just before it hangs still, never on the way", () => {
    const s = hang(0, 0);
    expect(landed(s)).toBe(true);
    retarget(s, 700, 320);
    expect(landed(s)).toBe(false);
    run(s, 0.25);
    expect(landed(s)).toBe(false);
    let t = 0;
    while (!landed(s) && t < 3) t += run(s, 1 / 60) || 1 / 60;
    expect(t).toBeLessThan(1.2);
    expect(Math.abs(s.x.x)).toBeLessThan(5);
  });

  it("bends when a new filter comes in half way: no jump, no lost speed", () => {
    const s = hang(0, 0);
    retarget(s, 900, 0);
    run(s, 0.3);
    const [x, y] = seen(s);
    const speed = s.x.v;
    expect(speed).toBeGreaterThan(200);
    retarget(s, 100, 320);
    expect(seen(s)[0]).toBeCloseTo(x);
    expect(seen(s)[1]).toBeCloseTo(y);
    expect(s.x.v).toBe(speed);
    expect(s.wait).toBe(0);
  });

  it("never queues: ten quick filters take no longer than one", () => {
    const s = hang(0, 0);
    for (let i = 1; i <= 10; i++) {
      retarget(s, (i * 377) % 900, (i % 3) * 320);
      run(s, 0.05);
    }
    expect(run(s, 5)).toBeLessThan(2.4);
    expect(seen(s)).toEqual([(10 * 377) % 900, 320]);
  });

  it("stays calm on a slow device", () => {
    const s = hang(0, 0);
    retarget(s, 1400, 900);
    for (let i = 0; i < 90; i++) {
      stepSlide(s, 1 / 30);
      expect(Math.abs(s.swing.x)).toBeLessThan(20);
      expect(seen(s)[0]).toBeLessThan(1600);
    }
    expect(seen(s)).toEqual([1400, 900]);
  });
});
