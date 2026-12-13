import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CartView, Category, Me, Order, Product, Settings } from "@shared/types";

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

export const useCatalog = () => useQuery({ queryKey: ["catalog"], queryFn: () => api<Catalog>("/catalog"), staleTime: 30_000 });
export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/me"), staleTime: 60_000 });

export function useCart(enabled: boolean) {
  return useQuery({ queryKey: ["cart"], queryFn: () => api<CartView>("/cart"), enabled });
}

export function useCartMutations() {
  const qc = useQueryClient();
  const onSuccess = (cart: CartView) => qc.setQueryData(["cart"], cart);
  return {
    add: useMutation({ mutationFn: (productId: string) => api<CartView>("/cart", { method: "POST", json: { productId } }), onSuccess }),
    remove: useMutation({ mutationFn: (productId: string) => api<CartView>(`/cart/${encodeURIComponent(productId)}`, { method: "DELETE" }), onSuccess }),
  };
}

export const useOrders = (enabled: boolean) => useQuery({ queryKey: ["orders"], queryFn: () => api<Order[]>("/orders"), enabled });
export const useOrder = (id: string) => useQuery({ queryKey: ["order", id], queryFn: () => api<Order>(`/orders/${encodeURIComponent(id)}`), retry: false,
  // the shop confirms the PIX by hand: look again now and then while it is awaited
  refetchInterval: (q) => (q.state.data?.status === "aguardando" ? 20_000 : false) });

export const useAdminOrders = () => useQuery({ queryKey: ["admin-orders"], queryFn: () => api<Order[]>("/admin/orders") });
export const useAdminSettings = () => useQuery({ queryKey: ["admin-settings"], queryFn: () => api<Settings>("/admin/settings") });
