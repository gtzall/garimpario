import { describe, expect, it } from "vitest";
import type { Product } from "@shared/types";
import { ceilingsFor, filterProducts, sizeBucket, spell, type Filters } from "./filter";

const make = (o: Partial<Product>): Product => ({
  id: "x", title: "x", description: "", price: 5000, originalPrice: null, condition: "boa", size: "M",
  brand: "", categoryId: "roupas", vibe: null, images: [], featured: false, status: "available", createdAt: "", ...o,
});
const none: Filters = { category: "", size: "", condition: "", max: 0, query: "", sort: "novas", showSold: false };
const shirt = make({ id: "shirt", title: "Camisa verde", price: 4000, createdAt: "2026-01-02" });
const jeans = make({ id: "jeans", title: "Calça jeans", size: "40", price: 9000, condition: "marcas", createdAt: "2026-01-03" });
const glasses = make({ id: "glasses", title: "Óculos aviador com armação dourada", categoryId: "acessorios", size: "Único", price: 9500, createdAt: "2026-01-01" });
const sold = make({ id: "sold", title: "Camisa azul", status: "sold", price: 1000, createdAt: "2026-01-09" });
const all = [shirt, jeans, glasses, sold];
const ids = (f: Partial<Filters>) => filterProducts(all, { ...none, ...f }).map((p) => p.id);

describe("catalog filter", () => {
  it("hides sold pieces, then sinks them to the end when asked for", () => {
    expect(ids({})).toEqual(["jeans", "shirt", "glasses"]);
    expect(ids({ showSold: true })).toEqual(["jeans", "shirt", "glasses", "sold"]);
  });
  it("combines category, size, condition and price", () => {
    expect(ids({ category: "roupas", size: "M" })).toEqual(["jeans", "shirt"]);
    expect(ids({ size: "M", condition: "marcas" })).toEqual(["jeans"]);
    expect(ids({ max: 50 })).toEqual(["shirt"]);
  });
  it("searches without accents and in any word order", () => {
    expect(ids({ query: "dourada oculos" })).toEqual(["glasses"]);
    expect(ids({ query: "calca" })).toEqual(["jeans"]);
    expect(ids({ query: "casaco" })).toEqual([]);
  });
  it("forgives typing errors, but only in words no listing has", () => {
    expect(spell("camiza", all)).toBe("camisa");
    expect(spell("ocluos dorada", all)).toBe("oculos dourada");
    expect(spell("camisas", all)).toBe("camisa");
    expect(spell("Camis azul", all)).toBe("Camis azul");
    expect(spell("casaco", all)).toBe("casaco");
    expect(spell("jean", all)).toBe("jean");
  });
  it("finds a category by its name", () => {
    expect(ids({ query: "acessorios" })).toEqual(["glasses"]);
  });
  it("offers only price limits that change something", () => {
    expect(ceilingsFor([shirt, jeans, glasses], 0)).toEqual([50]);
    expect(ceilingsFor([shirt, jeans, glasses], 70)).toEqual([50, 70]);
    expect(ceilingsFor([], 0)).toEqual([]);
  });
  it("sorts by price", () => {
    expect(ids({ sort: "barato" })).toEqual(["shirt", "jeans", "glasses"]);
    expect(ids({ sort: "caro" })[0]).toBe("glasses");
  });
  it("maps numeric sizes", () => {
    expect(sizeBucket("38")).toBe("M");
    expect(sizeBucket("44")).toBe("G");
    expect(sizeBucket("Único")).toBeNull();
  });
});
