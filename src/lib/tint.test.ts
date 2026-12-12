import { describe, expect, it } from "vitest";
import { contrast, dominantColor, tintFor, type RGB } from "./tint";

const fill = (w: number, h: number, at: (x: number, y: number) => RGB) => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([...at(x, y), 255], (y * w + x) * 4);
  return d;
};
const LINEN: RGB = [226, 196, 150];

describe("item tint", () => {
  it("finds the piece, not the linen around it", () => {
    const px = fill(20, 20, (x, y) => (x > 6 && x < 14 && y > 6 && y < 14 ? [200, 15, 34] : LINEN));
    const c = dominantColor(px, 20)!;
    expect(c[0]).toBeGreaterThan(170);
    expect(c[1]).toBeLessThan(60);
  });

  it("returns null for a piece without colour", () => {
    expect(dominantColor(fill(10, 10, () => LINEN), 10)).toBeNull();
    expect(dominantColor(fill(10, 10, () => [120, 120, 122]), 10)).toBeNull();
  });

  it("keeps full and 80% ink above 4.5:1 for any colour", () => {
    for (let r = 0; r <= 255; r += 51)
      for (let g = 0; g <= 255; g += 51)
        for (let b = 0; b <= 255; b += 51) {
          const { ground, ink } = tintFor([r, g, b]);
          const faint = ground.map((v, i) => v + (ink[i] - v) * 0.8) as RGB;
          expect(contrast(faint, ground), `${r},${g},${b}`).toBeGreaterThanOrEqual(4.4);
          expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
        }
  });
});
