import { describe, expect, it } from "vitest";
import { brush, newCloth, newHanger, pushApart, stepCloth, stepHanger } from "./cloth";

const make = () => newCloth(200, 264, 0.5, 0.06, (u) => 0.16 + Math.abs(u - 0.5) * 0.3);
const worst = (a: Float32Array, b: Float32Array) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

describe("cloth", () => {
  it("hangs exactly in its drawn shape when nothing moves it", () => {
    const c = make();
    for (let i = 0; i < 120; i++) stepCloth(c, newHanger(), 1 / 60);
    expect(worst(c.pos, c.rest)).toBeLessThan(0.01);
  });

  it.each([1 / 144, 1 / 60, 1 / 30])("survives rough handling at a step of %f and comes back to rest", (dt) => {
    const c = make();
    const h = newHanger();
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let t = 0; t < 4; t += dt) {
      stepHanger(h, 0, rand() * 9000, 200, dt);
      brush(c, rand() * 100, 130 + rand() * 120, rand() * 4000, rand() * 4000, 90);
      stepCloth(c, h, dt);
      expect(worst(c.pos, c.rest)).toBeLessThan(600);
    }
    for (let t = 0; t < 14; t += dt) {
      stepHanger(h, 0, 0, 200, dt);
      stepCloth(c, h, dt);
    }
    expect(worst(c.pos, c.rest)).toBeLessThan(1);
  });

  it("threads keep the garment from stretching while it swings", () => {
    const c = make();
    const h = { ...newHanger(), vSwing: 5 };
    for (let i = 0; i < 90; i++) {
      stepHanger(h, 0, 0, 200, 1 / 60);
      stepCloth(c, h, 1 / 60);
      for (let t = 0; t < c.lengths.length; t++) {
        const a = c.threads[t * 2] * 3;
        const b = c.threads[t * 2 + 1] * 3;
        const d = Math.hypot(c.pos[a] - c.pos[b], c.pos[a + 1] - c.pos[b + 1], c.pos[a + 2] - c.pos[b + 2]);
        expect(d).toBeLessThan(c.lengths[t] * 1.3 + 1);
      }
    }
  });
});

describe("hangers on the rail", () => {
  it("stick until pulled hard enough, then slide and stop", () => {
    const h = newHanger();
    for (let i = 0; i < 30; i++) stepHanger(h, 0, 60, 200, 1 / 60);
    expect(h.x).toBe(0);
    h.vx = 500;
    for (let i = 0; i < 400; i++) stepHanger(h, h.x, 0, 200, 1 / 60);
    expect(h.vx).toBe(0);
    expect(h.x).toBeGreaterThan(50);
  });

  it("push each other and never pass", () => {
    const homes = [100, 200, 300];
    const hs = homes.map(newHanger);
    hs[0].vx = 1500;
    for (let i = 0; i < 200; i++) {
      hs.forEach((h) => stepHanger(h, h.x, 0, 200, 1 / 60));
      pushApart(hs, homes, 60, 50, 500);
      const at = hs.map((h, k) => homes[k] + h.x);
      expect(at[1] - at[0]).toBeGreaterThan(50);
      expect(at[2] - at[1]).toBeGreaterThan(50);
      expect(at[2]).toBeLessThanOrEqual(500);
    }
    expect(hs[1].x).toBeGreaterThan(0);
  });
});
