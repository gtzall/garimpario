import { useLayoutEffect } from "react";
import { dye } from "./dye";
import { isLit } from "./lights";
import { dominantColor, tintFor, type RGB } from "./tint";

const known = new Map<string, RGB | null>();

async function colorOf(src: string): Promise<RGB | null> {
  if (known.has(src)) return known.get(src)!;
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, 48, 48);
  const color = dominantColor(ctx.getImageData(0, 0, 48, 48).data, 48);
  known.set(src, color);
  return color;
}

const HOUSE: RGB = [244, 112, 31];

/** Dyes the whole page in the colour of the piece on show, from the piece outwards, and washes it out on the way out. */
export function useItemTint(src: string | undefined) {
  useLayoutEffect(() => {
    if (!src) return;
    let on = true;
    let dyed = false;
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content ?? "";
    colorOf(src)
      .then((color) => {
        if (!on) return;
        const { ground, ink } = tintFor(color);
        const r = document.querySelector("[data-dye]")?.getBoundingClientRect();
        dyed = true;
        const tint = () => {
          root.style.setProperty("--tint", ground.join(" "));
          root.style.setProperty("--tint-ink", ink.join(" "));
        };
        // in the dark no colour shows, so there is nothing to soak in
        if (isLit()) dye(ground, r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 }, tint);
        else tint();
        if (meta) meta.content = `rgb(${ground.join(",")})`;
      })
      .catch(() => undefined); // unreadable photo: the page keeps the house colour
    return () => {
      on = false;
      if (meta) meta.content = before;
      if (!dyed) return;
      const wash = () => {
        root.style.removeProperty("--tint");
        root.style.removeProperty("--tint-ink");
      };
      if (isLit()) dye(HOUSE, { x: innerWidth / 2, y: 0 }, wash);
      else wash();
    };
  }, [src]);
}
