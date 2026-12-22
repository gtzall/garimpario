import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { cartOf, type CartView, type Category, type Me, type Order, type Product, type Settings } from "@shared/types";
import { savedList } from "./savedList";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...rest,
    headers: json !== undefined ? { "content-type": "application/json", ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Algo deu errado. Tenta de novo.");
  return data as T;
}

export interface Catalog {
  products: Product[];
  categories: Category[];
}

const CATALOG = { queryKey: ["catalog"], queryFn: () => api<Catalog>("/catalog"), staleTime: 30_000 };
export const useCatalog = () => useQuery(CATALOG);
const ME = { queryKey: ["me"], queryFn: () => api<Me>("/me"), staleTime: 60_000 };
export const useMe = () => useQuery(ME);

// ---------- the bag: in this browser until there is an account, in the account after that ----------

export const guestBag = savedList("garimpario:sacola", 50);

export function useCart() {
  const me = useMe();
  const user = Boolean(me.data?.user);
  const catalog = useCatalog();
  const ids = guestBag.use();
  const account = useQuery({ queryKey: ["cart"], queryFn: () => api<CartView>("/cart"), enabled: user });
  const guest = useMemo(() => (ids.length ? catalog.data && cartOf(ids, catalog.data.products) : { items: [], total: 0 }), [ids, catalog.data]);
  if (user || me.isLoading) return { data: account.data, isLoading: me.isLoading || account.isLoading, isError: account.isError, refetch: account.refetch };
  return { data: guest, isLoading: !guest && catalog.isLoading, isError: !guest && catalog.isError, refetch: catalog.refetch };
}

let merging: Promise<void> | null = null;
/** Moves the bag of this browser into the account. When it fails nothing is lost: it is tried again on the next visit. */
export function mergeBag(qc: QueryClient): Promise<void> {
  const run = async () => {
    const productIds = guestBag.read();
    if (!productIds.length) return;
    const cart = await api<CartView>("/cart/merge", { method: "POST", json: { productIds } });
    guestBag.write(guestBag.read().filter((id) => !productIds.includes(id)));
    qc.setQueryData(["cart"], cart);
  };
  return (merging ??= run().finally(() => (merging = null)));
}

export function useMergedBag() {
  const qc = useQueryClient();
  const user = useMe().data?.user?.id;
  useEffect(() => {
    if (user) mergeBag(qc).catch(() => undefined);
  }, [user, qc]);
}

export function useCartMutations() {
  const qc = useQueryClient();
  const signedIn = async () => Boolean((await qc.fetchQuery(ME)).user);
  const add = async (productId: string) => {
    if (await signedIn()) return void qc.setQueryData(["cart"], await api<CartView>("/cart", { method: "POST", json: { productId } }));
    // the server has the last word at the checkout; this only spares a walk there
    const { products } = await qc.fetchQuery({ ...CATALOG, staleTime: 0 });
    if (products.find((p) => p.id === productId)?.status !== "available") throw new ApiError(409, "Essa peça acabou de sair da arara.");
    guestBag.write([...new Set([...guestBag.read(), productId])]);
  };
  const remove = async (productId: string) => {
    if (await signedIn()) qc.setQueryData(["cart"], await api<CartView>(`/cart/${encodeURIComponent(productId)}`, { method: "DELETE" }));
    else guestBag.write(guestBag.read().filter((id) => id !== productId));
  };
  return { add: useMutation({ mutationFn: add }), remove: useMutation({ mutationFn: remove }) };
}

export const useOrders = (enabled: boolean) => useQuery({ queryKey: ["orders"], queryFn: () => api<Order[]>("/orders"), enabled });
export const useOrder = (id: string) => useQuery({ queryKey: ["order", id], queryFn: () => api<Order>(`/orders/${encodeURIComponent(id)}`), retry: false,
  // the shop confirms the PIX by hand: look again now and then while it is awaited
  refetchInterval: (q) => ({ aguardando: 20_000, pago: 60_000 })[q.state.data?.status as string] ?? false });

export const useAdminOrders = () => useQuery({ queryKey: ["admin-orders"], queryFn: () => api<Order[]>("/admin/orders") });
export const useAdminSettings = () => useQuery({ queryKey: ["admin-settings"], queryFn: () => api<Settings>("/admin/settings") });
