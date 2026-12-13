import { describe, expect, it } from "vitest";
import { VESSELS, seenFrom, turnVessel, wall } from "./lathe";

describe("vessels on the lathe", () => {
  it.each(Object.entries(VESSELS))("%s lies on its photo when it is not turned", (_, v) => {
    const { sin, cos, high } = seenFrom(v);
    const g = turnVessel(v, () => null).outside;
    const pos = g.getAttribute("position");
    let [left, right, low] = [0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
      left = Math.min(left, pos.getX(i));
      right = Math.max(right, pos.getX(i));
      low = Math.max(low, (high / 2 - pos.getY(i)) * cos + pos.getZ(i) * sin);
    }
    expect(right).toBeCloseTo(v.rim.rx, 0);
    expect(left).toBeCloseTo(-v.rim.rx, 0);
    // the front of the foot is where the outline of the photo ends
    expect(v.rim.y + low).toBeCloseTo(v.foot.y + v.foot.rx * sin, 0);
  });

  it("reads the wall from the outline and never gets wider than the rim", () => {
    const v = VESSELS["xicara-azul"];
    expect(Math.max(...wall(v, () => 400))).toBe(v.rim.rx);
    expect(wall(v, () => 80)[7]).toBe(80);
  });
});
