export type Condition = "nova" | "otima" | "boa" | "marcas";
export type Vibe = "setentinha" | "classico" | "rua" | "delicado";
export type ProductStatus = "available" | "sold";

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  price: number; // BRL cents
  originalPrice: number | null; // BRL cents, what it cost new (estimate)
  condition: Condition;
  size: string;
  brand: string;
  categoryId: string;
  vibe: Vibe | null;
  images: string[];
  featured: boolean;
  status: ProductStatus;
  createdAt: string;
  test?: boolean;
}

export type OrderStatus = "aguardando" | "pago" | "enviado" | "cancelado";

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  image: string | null;
}

export interface Order {
  id: string;
  code: string;
  userId: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  shipping: { name: string; phone: string; address: string };
  pix: { payload: string; key: string } | null;
  createdAt: string;
}

export interface CartView {
  items: { product: Product; available: boolean }[];
  total: number;
}

export interface Settings {
  pixKey: string;
  pixName: string;
  pixCity: string;
}

export interface Me {
  user: { id: string; name: string; email: string } | null;
  admin: boolean;
}

export const CONDITION_LABEL: Record<Condition, string> = {
  nova: "Nunca usada",
  otima: "Ótimo estado",
  boa: "Bom estado",
  marcas: "Com marcas de uso",
};

export const VIBE_LABEL: Record<Vibe, string> = {
  setentinha: "Anos 70",
  classico: "Clássico",
  rua: "Rua",
  delicado: "Delicado",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  aguardando: "Aguardando PIX",
  pago: "Pago",
  enviado: "Enviado",
  cancelado: "Cancelado",
};

/** Sum of available items only. Prices always come from the catalog passed in. */
export function cartTotal(items: { product: Product; available: boolean }[]): number {
  return items.reduce((sum, i) => (i.available ? sum + i.product.price : sum), 0);
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
