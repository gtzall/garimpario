// Filó, the girl who lives in the wardrobe. Everything here is pure: what she
// is doing (state machine), what she says, and where she may stand.
import type { Product } from "@shared/types";
import { flawsOf } from "./marks";
import { timeToRead } from "./moments";
import { WEARS, type TopName } from "@/filo/draw";

export type FiloName = "arrive" | "greet" | "perch" | "look" | "point" | "sleep" | "startled" | "carry" | "giveBack" | "stitch" | "mend" | "search" | "sad" | "lamp" | "receipt" | "dismissed";

export interface FiloState {
  name: FiloName;
  /** what is being said right now, null when quiet */
  line: string | null;
}

export type FiloEvent =
  | { type: "landed" } // she came up at her edge
  | { type: "settled" } // a short state ran its time
  | { type: "page"; line: string | null } // the route or its content changed
  | { type: "near" }
  | { type: "far" }
  | { type: "idle" }
  | { type: "wake" }
  | { type: "spook" }
  | { type: "point"; line: string }
  | { type: "added"; line: string }
  | { type: "removed"; line: string } // a piece left the bag
  | { type: "favorite"; line: string | null }
  | { type: "error"; line: string }
  | { type: "orderDone"; line: string }
  | { type: "lamp" } // somebody pulled the cord
  | { type: "noResults"; line: string }
  | { type: "results" }
  | { type: "dismiss" }
  | { type: "recall"; line: string };

/** States that end by themselves, in ms. A line always gets time to be read. */
export const TIMED: Partial<Record<FiloName, number>> = { greet: 6500, point: 5500, startled: 800, carry: 3200, giveBack: 2600, stitch: 1900, mend: 9000, search: 2600, lamp: 4200, receipt: 5200 };

export const timeOf = (s: FiloState) => {
  const ms = TIMED[s.name];
  return ms && s.line ? Math.max(ms, timeToRead(s.line)) : ms;
};

const go = (name: FiloName, line: string | null = null): FiloState => ({ name, line });

export function filoReducer(s: FiloState, e: FiloEvent): FiloState {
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
      // the lantern found nothing: now she is sorry about it
      if (s.name === "search") return go("sad", s.line);
      // the sock is mended and still nobody moves: she dozes off
      if (s.name === "mend") return go("sleep");
      return TIMED[s.name] ? go("perch") : s;
    case "near":
      if (s.name === "sleep") return go("startled");
      return s.name === "perch" ? go("look") : s;
    case "far":
      return s.name === "look" ? go("perch") : s;
    case "idle":
      return s.name === "perch" || s.name === "look" || s.name === "greet" ? go("mend") : s;
    case "wake":
      return s.name === "sleep" || s.name === "mend" ? go("perch") : s;
    case "spook":
      return s.name === "perch" || s.name === "look" || s.name === "sleep" ? go("startled") : s;
    case "point":
      return s.name === "perch" || s.name === "look" || s.name === "greet" ? go("point", e.line) : s;
    case "added":
      return go("carry", e.line);
    case "removed":
      return go("giveBack", e.line);
    case "favorite":
      return s.name === "carry" || s.name === "arrive" ? s : go("stitch", e.line);
    case "error":
      return go("startled", e.line);
    case "orderDone":
      return go("receipt", e.line);
    case "lamp":
      return go("lamp");
    case "noResults":
      // still the same empty search: no need to look again
      return s.name === "sad" ? go("sad", e.line) : go("search", e.line);
    case "results":
      return s.name === "sad" || s.name === "search" ? go("perch") : s;
  }
}

// ---------- remembered dismissal ----------

const KEY = "garimpario:filo-dispensada";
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

export const initialFilo = (store: Store): FiloState => go(wasDismissed(store) ? "dismissed" : "arrive");

// ---------- lines, at most 12 words, only facts the page already shows ----------

const BY_CONDITION: Record<Product["condition"], string> = {
  nova: "Nunca usada. Leia a descrição antes.",
  otima: "Ótimo estado. Leia a descrição antes.",
  boa: "Bom estado. Leia a descrição antes.",
  marcas: "Tem marcas de uso. Leia a descrição antes.",
};

/** The working name: the owner may still change it, so it lives here only. */
export const NAME = "Filó";

export const LINES = {
  home: `Sou a ${NAME}. Moro no armário e conheço cada peça.`,
  drawers: "Cada gaveta é uma categoria. A etiqueta diz quanto tem dentro.",
  recall: "Voltei. Estava atrás do casaco.",
  added: "Dobrei e pus na sacola.",
  removed: "Pendurei de volta na arara.",
  favorite: "Marquei. Fica guardada neste navegador.",
  error: "Opa. Deu um nó aqui, tenta de novo.",
  orderDone: "Nota tirada. Agora falta só o PIX.",
  cartEmpty: "Sacola vazia. Nem um botão.",
  cartFull: "Sacola não reserva. Quem fecha primeiro, leva.",
  favoritesEmpty: "Toque no coração de uma peça e ela aparece aqui.",
  login: "Pode digitar a senha. Eu fecho os olhos.",
  orderWaiting: "Falta o PIX. A peça espera guardada.",
  orderPaid: "PIX conferido. Agora é só embrulhar.",
  noResults: "Revirei tudo. Nada com esses filtros.",
};

/** She only repeats what the listing says: its state, or a flaw written in its description. */
export function productLine(p: Product): string {
  if (p.status === "sold") return "Essa já foi. Chegaram antes de nós duas.";
  if (p.status === "reserved") return "Alguém reservou. Se o PIX não cair, ela volta.";
  const [flaw] = flawsOf(p);
  // her label holds 12 words; a longer flaw is read on the page
  if (flaw && flaw.split(/\s+/).length <= 9) return `Está escrito: ${flaw[0].toLowerCase()}${flaw.slice(1).replace(/\.$/, "")}.`;
  return BY_CONDITION[p.condition];
}

export function noResultsLine(active: string[]): string {
  return active.length === 1 ? `Revirei tudo. Tenta sem ${active[0]}.` : LINES.noResults;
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

// ---------- what she can wear ----------

/** The drawing made from a photographed piece of the shop, or null when there is none. */
export function wornAs(images: string[]): TopName | "jeans" | null {
  const name = images[0]?.match(/^\/seed\/([a-z-]+)\.jpg$/)?.[1];
  return (name && WEARS[name]) || null;
}

/** Only tops change her drawing; jeans she already wears. */
export const topOf = (images: string[]): TopName | null => {
  const w = wornAs(images);
  return w && w !== "jeans" ? w : null;
};
