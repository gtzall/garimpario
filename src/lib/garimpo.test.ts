import { describe, expect, it } from "vitest";
import type { Product } from "@shared/types";
import { pickRack, sizeBucket } from "./garimpo";

const make = (o: Partial<Product>): Product => ({
  id: Math.random().toString(36), title: "x", description: "", price: 5000, originalPrice: null, condition: "boa", size: "M",
  brand: "", categoryId: "roupas", vibe: null, images: [], featured: false, status: "available", createdAt: "", ...o,
});

describe("garimpo rack", () => {
  const shirt = make({ id: "shirt", size: "M", price: 4000, vibe: "rua" });
  const jeans = make({ id: "jeans", size: "40", price: 9000, vibe: "setentinha" });
  const bag = make({ id: "bag", categoryId: "acessorios", size: "Único", price: 19000 });
  const sold = make({ id: "sold", status: "sold", price: 1000 });

  it("filters by category, size bucket and budget and skips sold pieces", () => {
    const rack = pickRack([shirt, jeans, bag, sold], { want: "roupas", size: "M", budget: 10000 });
    expect(rack.items.map((p) => p.id).sort()).toEqual(["jeans", "shirt"]);
    expect(rack.relaxed).toEqual([]);
  });

  it("puts the chosen vibe first", () => {
    expect(pickRack([shirt, jeans], { want: "roupas", vibe: "setentinha" }).items[0].id).toBe("jeans");
  });

  it("relaxes filters and reports what was dropped", () => {
    const rack = pickRack([shirt, jeans, bag], { want: "acessorios", budget: 5000 });
    expect(rack.items.map((p) => p.id)).toEqual(["bag"]);
    expect(rack.relaxed).toContain("orçamento");
  });

  it("maps numeric sizes", () => {
    expect(sizeBucket("38")).toBe("M");
    expect(sizeBucket("44")).toBe("G");
    expect(sizeBucket("Único")).toBeNull();
  });
});
