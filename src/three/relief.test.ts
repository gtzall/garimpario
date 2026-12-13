import { describe, expect, it } from "vitest";
import { distances, heights } from "./relief";

const disc = (n: number) => Uint8Array.from({ length: n * n }, (_, i) => (Math.hypot((i % n) - n / 2, Math.floor(i / n) - n / 2) < n * 0.4 ? 1 : 0));

describe("relief", () => {
  it("measures how far each cell is from the outline", () => {
    const d = distances(Uint8Array.from([0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0]), 5, 5);
    expect(d[6]).toBe(1);
    expect(d[12]).toBe(2);
    expect(d[0]).toBe(0);
  });

  it.each(["cloth", "pillow", "round", "slab"] as const)("%s is flat outside the cutout, thick inside and never spiky", (kind) => {
    const n = 48;
    const solid = disc(n);
    const z = heights(solid, n, n, kind);
    solid.forEach((s, i) => !s && expect(z[i]).toBe(0));
    expect(z[(n / 2) * n + n / 2]).toBeGreaterThan(1);
    expect(Math.max(...z)).toBeLessThan(n / 2);
    expect(z.every(Number.isFinite)).toBe(true);
  });
});
