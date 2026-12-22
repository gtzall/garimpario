import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dropRealBrands, seedProducts } from "./seed";

describe("pictures of the test pieces", () => {
  it("are all in the repository", () => {
    for (const p of seedProducts()) for (const src of p.images) expect(existsSync(`public${src}`), src).toBe(true);
  });

  it("replace the still life in stores filled before the garments were drawn, and leave the owner's own order alone", () => {
    const [shirt] = seedProducts();
    const old = { ...shirt, images: [shirt.images[0], "/seed/mesa.jpg"] };
    const chosen = { ...shirt, images: [shirt.images[1], shirt.images[0]] };
    dropRealBrands([old, chosen]);
    expect(old.images).toEqual(shirt.images);
    expect(chosen.images).toEqual([shirt.images[1], shirt.images[0]]);
  });
});
