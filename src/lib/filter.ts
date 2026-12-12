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
    const text = plain(`${p.title} ${p.brand} ${p.description}`);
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
