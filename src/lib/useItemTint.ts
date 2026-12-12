import { useLayoutEffect } from "react";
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

/** Dresses the whole page in the colour of the piece on show, and undresses it on the way out. */
export function useItemTint(src: string | undefined) {
  useLayoutEffect(() => {
    if (!src) return;
    let on = true;
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content ?? "";
    colorOf(src)
      .then((color) => {
        if (!on) return;
        const { ground, ink } = tintFor(color);
        root.style.setProperty("--ground", ground.join(" "));
        root.style.setProperty("--ink", ink.join(" "));
        if (meta) meta.content = `rgb(${ground.join(",")})`;
      })
      .catch(() => undefined); // unreadable photo: the page keeps the house colour
    return () => {
      on = false;
      root.style.removeProperty("--ground");
      root.style.removeProperty("--ink");
      if (meta) meta.content = before;
    };
  }, [src]);
}
