import type { Product } from "@shared/types";

/** A flaw, in the words of the description, and the place on the cutout it talks about, in percent. nx and ny place the note. */
export interface Mark {
  text: string;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

const MARKS: Record<string, Mark[]> = {
  "bolsa-carteiro": [
    { text: "arranhões no flap", x: 48, y: 25, nx: 43, ny: -7 },
  ],
  "camisa-vermelha": [{ text: "fio puxado", x: 62, y: 84, nx: 78, ny: 94 }],
  "camiseta-laranja": [{ text: "marca de uso na barra", x: 40, y: 83, nx: 60, ny: 96 }],
  relogio: [{ text: "pulseira tem dobra de uso", x: 78, y: 30, nx: 30, ny: -2 }],
  "tigela-creme-funda": [{ text: "lasquinha na borda", x: 17, y: 25, nx: 2, ny: 0 }],
};

/** Only what the description of this very piece says. Nothing is pointed at that the shop did not write down. */
export function marksFor(p: Pick<Product, "images" | "description">): Mark[] {
  const name = p.images[0]?.match(/^\/seed\/([a-z-]+)\.jpg$/)?.[1] ?? "";
  const said = p.description.toLowerCase();
  return (MARKS[name] ?? []).filter((m) => said.includes(m.text));
}

/** Every flaw the shop wrote down: its own list, or the ones read in the description of an older listing. */
export const flawsOf = (p: Pick<Product, "images" | "description" | "flaws">): string[] => (p.flaws?.length ? p.flaws : marksFor(p).map((m) => m.text));
