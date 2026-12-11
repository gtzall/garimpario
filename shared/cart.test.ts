import { describe, expect, it } from "vitest";
import { cartTotal, type Product } from "./types";

const p = (price: number) => ({ price }) as Product;

describe("cartTotal", () => {
  it("sums only pieces that are still available", () => {
    expect(cartTotal([{ product: p(5000), available: true }, { product: p(2500), available: false }, { product: p(1990), available: true }])).toBe(6990);
    expect(cartTotal([])).toBe(0);
  });
});
