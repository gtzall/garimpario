import type { Product } from "@shared/types";

export const SIZES = ["P", "M", "G", "GG"] as const;
export type Size = (typeof SIZES)[number];

/** Numeric sizes (calça 38, 40...) folded into letters so one filter covers both. */
export function sizeBucket(size: string): Size | null {
  const s = size.trim().toUpperCase();
  if (["PP", "P"].includes(s)) return "P";
  if (["M", "G", "GG"].includes(s)) return s as Size;
  const n = Number(s);
  if (!Number.isFinite(n) || n === 0) return null;
  if (n <= 36) return "P";
  if (n <= 40) return "M";
  if (n <= 44) return "G";
  return "GG";
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const wordsOf = (s: string) => plain(s).split(/[^a-z0-9]+/).filter(Boolean);
const textOf = (p: Product) => plain(`${p.title} ${p.brand} ${p.description} ${p.categoryId}`);

/** How many letters are wrong, missing, extra or swapped with the next one. */
function slips(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** A word that is in no listing becomes the closest one that is: "camiza" reads as "camisa". Words that match are left alone. */
export function spell(query: string, products: Product[]): string {
  const texts = products.map(textOf);
  const known = new Set(texts.flatMap(wordsOf));
  return query
    .split(/\s+/)
    .map((typed) => {
      const w = plain(typed);
      if (w.length < 4 || texts.some((t) => t.includes(w))) return typed;
      const allowed = w.length < 7 ? 1 : 2;
      let best = typed;
      let least = allowed + 1;
      for (const k of known) {
        if (Math.abs(k.length - w.length) >= least) continue;
        const n = slips(w, k);
        if (n < least) [best, least] = [k, n];
      }
      return best;
    })
    .join(" ");
}

export interface Filters {
  category: string;
  size: string;
  condition: string;
  /** reais, 0 means any price */
  max: number;
  query: string;
  sort: string;
  showSold: boolean;
}

export function filterProducts(products: Product[], f: Filters): Product[] {
  // every word has to match somewhere, accents ignored: "oculos dourada" finds "Óculos ... dourada"
  const words = plain(f.query).split(/\s+/).filter(Boolean);
  const items = products.filter((p) => {
    const text = textOf(p);
    return (
      (!f.category || p.categoryId === f.category) &&
      (!f.size || sizeBucket(p.size) === f.size) &&
      (!f.condition || p.condition === f.condition) &&
      (!f.max || p.price <= f.max * 100) &&
      (f.showSold || p.status === "available") &&
      words.every((w) => text.includes(w))
    );
  });
  const by: Record<string, (a: Product, b: Product) => number> = {
    barato: (a, b) => a.price - b.price,
    caro: (a, b) => b.price - a.price,
  };
  const order = by[f.sort] ?? ((a, b) => b.createdAt.localeCompare(a.createdAt));
  // sold pieces always sink to the end
  return items.sort((a, b) => Number(a.status === "sold") - Number(b.status === "sold") || order(a, b));
}

const CEILINGS = [50, 100, 150, 200, 300, 500];

/** Price limits worth offering: each one leaves something out, and something in. The one in use is always there. */
export function ceilingsFor(products: Product[], inUse: number): number[] {
  const under = (max: number) => products.filter((p) => p.price <= max * 100).length;
  const useful = CEILINGS.filter((max) => under(max) > 0 && under(max) < products.length).slice(0, 4);
  return [...new Set([...useful, ...(inUse ? [inUse] : [])])].sort((a, b) => a - b);
}
