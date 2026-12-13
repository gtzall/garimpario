// Gives a cutout the thickness its photo suggests. The height of each point
// comes only from the outline: how far it is from the edge, or how round the
// row it sits on is. No detail is added that the photo does not show.

export type Relief = "cloth" | "pillow" | "round" | "slab";

/** What each photographed object is like to hold. Garments are always cloth, anything else is a printed card. */
export const RELIEF: Record<string, Relief> = {
  "bolsa-carteiro": "pillow",
  "oculos-aviador": "slab",
  relogio: "pillow",
  "xicara-azul": "round",
  "tigela-creme": "round",
  "tigela-creme-funda": "round",
  "livro-capa-escura": "slab",
  "livro-capa-clara": "slab",
};

/** Distance to the nearest empty cell, in cells (two-pass chamfer). */
export function distances(solid: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const far = w + h;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) d[y * w + x] = solid[y * w + x] ? Math.min(far, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414) : 0;
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) if (solid[y * w + x]) d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414);
  return d;
}

/** Heights in cells, 0 on the outline. */
export function heights(solid: Uint8Array, w: number, h: number, kind: Relief): Float32Array {
  const d = distances(solid, w, h);
  const out = new Float32Array(w * h);
  const deepest = d.reduce((a, b) => Math.max(a, b), 0) || 1;
  const bulge = (v: number, reach: number) => Math.sqrt(1 - (1 - Math.min(1, v / reach)) ** 2);
  if (kind === "round") {
    const rows: ([number, number] | null)[] = Array.from({ length: h }, (_, y) => {
      const row = solid.subarray(y * w, (y + 1) * w);
      return row.includes(1) ? [row.indexOf(1), row.lastIndexOf(1)] : null;
    });
    for (let y = 0; y < h; y++) {
      const own = rows[y];
      if (!own) continue;
      // neighbouring rows are averaged, so the side is smooth instead of stepped
      const near = rows.slice(Math.max(0, y - 4), y + 5).filter((r): r is [number, number] => Boolean(r));
      const l = near.reduce((s, r) => s + r[0], 0) / near.length;
      const r = near.reduce((s, v) => s + v[1], 0) / near.length;
      const half = (r - l + 2) / 2;
      const mid = (l + r) / 2;
      for (let x = own[0]; x <= own[1]; x++) out[y * w + x] = Math.max(0, 1 - ((x - mid) / half) ** 2) ** 0.7 * half * 0.5;
    }
  } else {
    const [height, reach] = { cloth: [0.16, 0.75], pillow: [0.42, 0.8], slab: [0.16, 0.14] }[kind];
    for (let i = 0; i < out.length; i++) out[i] = d[i] ? bulge(d[i], Math.max(1.5, deepest * reach)) * deepest * height : 0;
  }
  return soften(out, solid, w, h, kind === "slab" ? 1 : 4);
}

function soften(v: Float32Array, solid: Uint8Array, w: number, h: number, passes: number): Float32Array {
  for (let p = 0; p < passes; p++) {
    const b = v.slice();
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (solid[i]) v[i] = (b[i] * 4 + b[i - 1] + b[i + 1] + b[i - w] + b[i + w]) / 8;
      }
  }
  return v;
}
