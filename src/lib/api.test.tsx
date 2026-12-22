import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { guestBag, mergeBag, useCart, useCartMutations } from "./api";

const piece = (id: string, status = "available") => ({ id, price: 1000, status });

it("fills a bag without an account and moves it into the account", async () => {
  let user: object | null = null;
  const sent: unknown[] = [];
  vi.stubGlobal("fetch", async (path: string, init: RequestInit = {}) => {
    if (init.body) sent.push([path, JSON.parse(String(init.body))]);
    const answer = path === "/api/me" ? { user, admin: false } : path === "/api/catalog" ? { products: [piece("a"), piece("b", "sold")], categories: [] } : { items: [{ product: piece("a"), available: true }], total: 1000 };
    return new Response(JSON.stringify(answer));
  });
  const qc = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => ({ cart: useCart(), ...useCartMutations() }), { wrapper });

  await act(() => result.current.add.mutateAsync("a"));
  await expect(act(() => result.current.add.mutateAsync("b"))).rejects.toThrow("sair da arara");
  await waitFor(() => expect(result.current.cart.data).toMatchObject({ total: 1000, items: [{ available: true }] }));
  expect(sent).toEqual([]);

  user = { id: "u" };
  await act(() => mergeBag(qc));
  expect(sent).toEqual([["/api/cart/merge", { productIds: ["a"] }]]);
  expect(guestBag.read()).toEqual([]);
});
