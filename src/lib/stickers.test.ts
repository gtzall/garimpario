import { expect, it } from "vitest";
import type { Order, Product } from "@shared/types";
import { boughtPieces, stickersFor } from "./stickers";

const none = { createdOrders: [], products: [], favorites: [], kept: [] };
const order = (o: Partial<Order>) => ({ id: "o", status: "aguardando", createdAt: "2026-01-02", items: [{ productId: "a", title: "A", price: 1, image: null }], ...o }) as Order;
const got = (f: Partial<Parameters<typeof stickersFor>[0]>) => stickersFor({ ...none, ...f }).filter((s) => s.since).map((s) => s.id);

it("glues only what really happened", () => {
  expect(got({})).toEqual(["casa"]);
  expect(got({ favorites: ["a"], kept: ["luz"] })).toEqual(["casa", "coracao", "luz"]);
  expect(got({ createdOrders: [order({})] })).toEqual(["casa", "sacola"]);
  expect(got({ createdOrders: [order({ status: "cancelado" })] })).not.toContain("pix");
});

it("a paid order with a flawed piece earns two, with the day the shop wrote down", () => {
  const facts = { ...none, createdOrders: [order({ status: "pago", moves: [{ to: "pago", at: "2026-01-03" }] })], products: [{ id: "a", images: [], description: "", flaws: ["Falta um botão"] } as unknown as Product] };
  expect(got(facts)).toEqual(["casa", "sacola", "pix", "defeito"]);
  expect(stickersFor(facts).find((s) => s.id === "pix")?.since).toBe("2026-01-03");
  expect(boughtPieces(facts.createdOrders)).toHaveLength(1);
  expect(boughtPieces([order({})])).toHaveLength(0);
});
