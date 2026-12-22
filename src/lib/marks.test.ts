import { describe, expect, it } from "vitest";
import { seedProducts } from "../../server/seed";
import { marksFor } from "./marks";

describe("marks", () => {
  it("points only at what the description says", () => {
    const bag = { images: ["/seed/bolsa-carteiro.jpg"], description: "Couro com pátina de verdade, fivelas de latão funcionando. Arranhões no flap." };
    // buckles that work and a patina are not flaws
    expect(marksFor(bag).map((m) => m.text)).toEqual(["arranhões no flap"]);
    expect(marksFor({ ...bag, description: "Couro novo." })).toEqual([]);
    expect(marksFor({ images: ["/api/image?pathname=images/abc.jpg"], description: "arranhões no flap" })).toEqual([]);
  });
  it("finds a flaw in the demo catalog for each piece that has a place drawn", () => {
    const found = seedProducts().filter((p) => marksFor(p).length).map((p) => p.images[0]);
    expect(found).toHaveLength(5);
  });
});
