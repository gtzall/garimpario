import { describe, expect, it } from "vitest";
import { drape, frontAt, thickness, type Outline } from "./garment";

const shirt: Outline = { y: [], left: [], right: [], hem: () => 282 };
for (let i = 0; i < 40; i++) {
  shirt.y.push(20 + i * 6.5);
  shirt.left.push(58);
  shirt.right.push(182);
}

describe("a garment with a belly", () => {
  it("is flat at the shoulders, thick at the belly and stays open at the hem", () => {
    expect(thickness("body", 62, 0)).toBeLessThan(8);
    expect(thickness("body", 62, 0.5)).toBeGreaterThan(24);
    expect(thickness("body", 62, 1)).toBeGreaterThan(20);
  });

  it("front and back meet at the sides", () => {
    for (const i of [0, 20, 39]) {
      expect(frontAt(shirt, "body", i, 58)).toBeCloseTo(0);
      expect(frontAt(shirt, "body", i, 182)).toBeCloseTo(0);
    }
  });

  it("lays the cloth evenly around the curve, so it does not smear at the edge", () => {
    const g = drape(shirt, "body", 1, [121, -31]);
    const pos = g.getAttribute("position");
    const uv = g.getAttribute("uv");
    const steps: number[] = [];
    for (let c = 1; c < 30; c++) {
      const [a, b] = [20 * 30 + c - 1, 20 * 30 + c];
      steps.push((uv.getX(b) - uv.getX(a)) / Math.hypot(pos.getX(b) - pos.getX(a), pos.getZ(b) - pos.getZ(a)));
    }
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.05);
    expect([...pos.array].every(Number.isFinite)).toBe(true);
  });
});
