import type { Product, Vibe } from "@shared/types";

export type Want = "roupas" | "acessorios" | "livros" | "decoracao" | "tudo";
export type SizeAnswer = "P" | "M" | "G" | "GG" | "tanto";
export type Budget = 5000 | 10000 | 20000 | null;

export interface Answers {
  want?: Want;
  size?: SizeAnswer;
  budget?: Budget;
  vibe?: Vibe | "tanto";
}

/** Numeric sizes (calça 38, 40...) folded into letters so one question covers both. */
export function sizeBucket(size: string): SizeAnswer | null {
  const s = size.trim().toUpperCase();
  if (["PP", "P"].includes(s)) return "P";
  if (["M", "G", "GG"].includes(s)) return s as SizeAnswer;
  const n = Number(s);
  if (!Number.isFinite(n) || n === 0) return null;
  if (n <= 36) return "P";
  if (n <= 40) return "M";
  if (n <= 44) return "G";
  return "GG";
}

export interface Rack {
  items: Product[];
  relaxed: ("tamanho" | "orçamento" | "categoria")[];
}

/**
 * Builds the personal rack: hard filters on category, size and budget, vibe only reorders.
 * When nothing matches, filters are dropped one at a time and the caller says which.
 */
export function pickRack(products: Product[], a: Answers, limit = 8): Rack {
  const pool = products.filter((p) => p.status === "available");
  const byCat = (p: Product) => !a.want || a.want === "tudo" || p.categoryId === a.want;
  const bySize = (p: Product) => !a.size || a.size === "tanto" || a.want !== "roupas" || sizeBucket(p.size) === a.size;
  const byBudget = (p: Product) => !a.budget || p.price <= a.budget;
  const attempts: [Rack["relaxed"], ((p: Product) => boolean)[]][] = [
    [[], [byCat, bySize, byBudget]],
    [["tamanho"], [byCat, byBudget]],
    [["tamanho", "orçamento"], [byCat]],
    [["tamanho", "orçamento", "categoria"], []],
  ];
  const score = (p: Product) => (a.vibe && a.vibe !== "tanto" && p.vibe === a.vibe ? 2 : 0) + (p.featured ? 1 : 0);
  for (const [relaxed, filters] of attempts) {
    const items = pool.filter((p) => filters.every((f) => f(p)));
    if (items.length) {
      const sorted = [...items].sort((x, y) => score(y) - score(x) || x.price - y.price);
      return { items: sorted.slice(0, limit), relaxed };
    }
  }
  return { items: [], relaxed: [] };
}
