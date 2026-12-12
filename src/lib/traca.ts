// Traça, the clothes moth that lives in the wardrobe. Everything here is pure:
// what she is doing (state machine), what she says, and where she may land.
import type { Product } from "@shared/types";

export type TracaName = "arrive" | "greet" | "perch" | "look" | "point" | "sleep" | "startled" | "carry" | "sad" | "dismissed";

export interface TracaState {
  name: TracaName;
  /** what is being said right now, null when quiet */
  line: string | null;
}

export type TracaEvent =
  | { type: "landed" } // flight finished
  | { type: "settled" } // a short state ran its time
  | { type: "page"; line: string | null } // the route or its content changed
  | { type: "near" }
  | { type: "far" }
  | { type: "idle" }
  | { type: "wake" }
  | { type: "spook" }
  | { type: "point"; line: string }
  | { type: "added"; line: string }
  | { type: "noResults"; line: string }
  | { type: "results" }
  | { type: "dismiss" }
  | { type: "recall"; line: string };

/** States that end by themselves, in ms. */
export const TIMED: Partial<Record<TracaName, number>> = { greet: 6500, point: 5500, startled: 700, carry: 3200 };

const go = (name: TracaName, line: string | null = null): TracaState => ({ name, line });

export function tracaReducer(s: TracaState, e: TracaEvent): TracaState {
  if (s.name === "dismissed") return e.type === "recall" ? go("arrive", e.line) : s;
  switch (e.type) {
    case "dismiss":
      return go("dismissed");
    case "recall":
      return go("arrive", e.line);
    case "page":
      return go("arrive", e.line);
    case "landed":
      return s.name === "arrive" ? go(s.line ? "greet" : "perch", s.line) : s;
    case "settled":
      return TIMED[s.name] ? go("perch") : s;
    case "near":
      if (s.name === "sleep") return go("startled");
      return s.name === "perch" ? go("look") : s;
    case "far":
      return s.name === "look" ? go("perch") : s;
    case "idle":
      return s.name === "perch" || s.name === "look" || s.name === "greet" ? go("sleep") : s;
    case "wake":
      return s.name === "sleep" ? go("perch") : s;
    case "spook":
      return s.name === "perch" || s.name === "look" || s.name === "sleep" ? go("startled") : s;
    case "point":
      return s.name === "perch" || s.name === "look" || s.name === "greet" ? go("point", e.line) : s;
    case "added":
      return go("carry", e.line);
    case "noResults":
      return go("sad", e.line);
    case "results":
      return s.name === "sad" ? go("perch") : s;
  }
}

// ---------- remembered dismissal ----------

const KEY = "garimpario:traca-dispensada";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function wasDismissed(store: Store): boolean {
  try {
    return store.getItem(KEY) === "1";
  } catch {
    return false; // storage blocked: she simply shows up again
  }
}

export function rememberDismissed(store: Store, dismissed: boolean) {
  try {
    if (dismissed) store.setItem(KEY, "1");
    else store.removeItem(KEY);
  } catch {
    // storage blocked: the choice lasts until the tab closes
  }
}

export const initialTraca = (store: Store): TracaState => go(wasDismissed(store) ? "dismissed" : "arrive");

// ---------- lines, at most 12 words, only facts the page already shows ----------

const BY_CONDITION: Record<Product["condition"], string> = {
  nova: "Nunca usada. Nem eu encostei.",
  otima: "Ótimo estado. Deu trabalho resistir.",
  boa: "Bom estado. Já vi coisa pior no meu prato.",
  marcas: "Tem marcas de uso. Não fui eu.",
};

export const LINES = {
  home: "Sou a Traça. Conheço cada peça daqui e não comi nenhuma.",
  drawers: "Cada gaveta é uma categoria. A etiqueta diz quanto tem dentro.",
  recall: "Voltei. Estava no bolso do casaco.",
  added: "Levei pra sacola. Inteirinha, pode conferir.",
  cartEmpty: "Sacola vazia. Nem um fiapo.",
  cartFull: "Sacola não reserva. Quem fecha primeiro, leva.",
  favoritesEmpty: "Toque no coração de uma peça e ela aparece aqui.",
  login: "Pode digitar a senha. Eu fecho os olhos.",
  orderWaiting: "Falta o PIX. Já tentei pagar com botão, não aceitam.",
  orderPaid: "PIX conferido. Agora é só embrulhar.",
  notFound: "Procurei até no forro. Não está aqui.",
  noResults: "Procurei até no forro. Nada com esses filtros.",
};

export function productLine(p: Product): string {
  if (p.status === "sold") return "Essa já foi. Chegaram antes de nós dois.";
  if (p.status === "reserved") return "Alguém reservou. Se o PIX não cair, ela volta.";
  if (p.categoryId === "livros") return "Livro não é comigo. Isso é com o cupim.";
  if (p.categoryId === "decoracao") return "Louça eu respeito. Não dá pra mastigar.";
  return BY_CONDITION[p.condition];
}

export function noResultsLine(active: string[]): string {
  return active.length === 1 ? `Procurei até no forro. Tenta sem ${active[0]}.` : LINES.noResults;
}

// ---------- landing ----------

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** First candidate that stays inside the frame and touches no product, price, text or control. */
export function freeSpot<T extends Box>(candidates: T[], obstacles: Box[], frame: Box): T | null {
  return (
    candidates.find(
      (c) => c.left >= frame.left && c.right <= frame.right && c.top >= frame.top && c.bottom <= frame.bottom && !obstacles.some((o) => overlaps(c, o)),
    ) ?? null
  );
}
