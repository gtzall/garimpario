import type { Order, Product } from "@shared/types";
import type { PoseName } from "@/filo/poses";
import type { TopName } from "@/filo/draw";
import { flawsOf } from "./marks";
import { savedList } from "./savedList";

/** Things done on this device that no order tells about, and which stickers were already seen glued. */
const kept = savedList("garimpario:figurinhas", 100);
export const useKept = kept.use;
export const keep = (...what: string[]) => {
  const now = kept.read();
  if (what.some((w) => !now.includes(w))) kept.write([...new Set([...now, ...what])]);
};

export interface Sticker {
  id: string;
  title: string;
  /** what earns it, said the same way before and after */
  rule: string;
  /** when it was earned, true when nobody wrote the day down, null while it is not */
  since: string | true | null;
  pose: PoseName | "walk";
  top: TopName;
}

export interface Facts {
  createdOrders: Order[];
  products: Product[];
  favorites: string[];
  kept: string[];
}

/** The page of the notebook. Every sticker comes from something that really happened, read from the orders or from this device. No points, no deadline. */
export function stickersFor({ createdOrders, products, favorites, kept }: Facts): Sticker[] {
  // oldest first, so the day on a sticker is the first time
  const orders = [...createdOrders].reverse();
  const when = (to: "pago" | "enviado") => {
    const o = orders.find((o) => o.status === to || (to === "pago" && o.status === "enviado"));
    return o ? (o.moves?.find((m) => m.to === to)?.at ?? true) : null;
  };
  const known = new Map(products.map((p) => [p.id, p]));
  const flawed = orders.find((o) => ["pago", "enviado"].includes(o.status) && o.items.some((i) => known.has(i.productId) && flawsOf(known.get(i.productId)!).length));
  return [
    { id: "casa", title: "Da casa", rule: "Abrir uma conta.", since: true, pose: "greet", top: "henley" },
    { id: "coracao", title: "De olho", rule: "Favoritar uma peça neste aparelho.", since: favorites.length || kept.includes("coracao") ? true : null, pose: "point", top: "polo" },
    { id: "sacola", title: "Dobrada", rule: "Fechar uma sacola.", since: orders[0]?.createdAt ?? null, pose: "carry", top: "tee" },
    { id: "pix", title: "Carimbou", rule: "Ter um PIX conferido pela loja.", since: when("pago"), pose: "stampUp", top: "blouse" },
    { id: "defeito", title: "Assim mesmo", rule: "Levar uma peça com defeito anotado.", since: flawed ? (flawed.moves?.find((m) => m.to === "pago")?.at ?? true) : null, pose: "stitch", top: "shirt" },
    { id: "luz", title: "No escuro", rule: "Apagar a luz da loja neste aparelho.", since: kept.includes("luz") ? true : null, pose: "sleep", top: "henley" },
    { id: "caminho", title: "A caminho", rule: "Ter um pedido enviado.", since: when("enviado"), pose: "walk", top: "tee" },
  ];
}

/** Each piece that was paid for is a sticker too, once. */
export const boughtPieces = (orders: Order[]) => orders.filter((o) => ["pago", "enviado"].includes(o.status)).flatMap((o) => o.items.map((i) => ({ ...i, orderId: o.id })));
