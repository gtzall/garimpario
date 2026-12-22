export type Condition = "nova" | "otima" | "boa" | "marcas";
export type Vibe = "setentinha" | "classico" | "rua" | "delicado";
/** reserved: inside an order still waiting for its PIX; it comes back by itself when the order expires */
export type ProductStatus = "available" | "reserved" | "sold";

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  /** what the shop found wrong, one per entry; older listings only have it inside the description */
  flaws?: string[];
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

export type OrderStatus = "aguardando" | "pago" | "enviado" | "cancelado" | "expirado";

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
  /** the pieces are held until this moment, unless the PIX is confirmed first */
  expiresAt: string;
  /** when it changed, oldest first; orders from before this was kept have none */
  moves?: { to: OrderStatus; at: string }[];
  /** the code of the parcel, when the shop has one */
  tracking?: string;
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
  expirado: "Expirado",
};

/** How long an unpaid order holds its pieces. */
export const HOLD_HOURS = 2;
export const MAX_OPEN_ORDERS = 2;
export const MAX_HELD_PIECES = 4;

/** Admin moves that make sense from each order status. */
export const ORDER_MOVES: Record<OrderStatus, OrderStatus[]> = {
  aguardando: ["pago", "cancelado"],
  pago: ["enviado", "cancelado"],
  enviado: [],
  cancelado: ["aguardando"],
  expirado: ["pago", "aguardando", "cancelado"],
};

/** Sum of available items only. Prices always come from the catalog passed in. */
export function cartTotal(items: { product: Product; available: boolean }[]): number {
  return items.reduce((sum, i) => (i.available ? sum + i.product.price : sum), 0);
}

/** The bag as it reads right now: pieces the shop deleted drop out, and only what is available counts. */
export function cartOf(ids: string[], products: Product[]): CartView {
  const items = ids.flatMap((id) => products.find((p) => p.id === id) ?? []).map((product) => ({ product, available: product.status === "available" }));
  return { items, total: cartTotal(items) };
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
