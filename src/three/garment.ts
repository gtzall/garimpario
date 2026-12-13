// Sews a garment with a belly: every part of the pattern (body, sleeves, legs)
// becomes a tube with a front and a back, open at the hem, so it has an inside.
import { BufferAttribute, BufferGeometry } from "three";
import { clamp } from "@/lib/clock";
import type { ClothCut } from "@/lib/cutouts";
import { BLOCK, shellOf } from "@/lib/garments";

/** Left and right edge of a part on each row, and how far its hem hangs under the last row at x. */
export interface Outline {
  y: number[];
  left: number[];
  right: number[];
  hem: (x: number) => number;
}

export type Cloth = "body" | "sleeve" | "leg";

const COLUMNS = 30;

/** Half the thickness of a part on one row: flat at the shoulder seam, full at the belly, a little less at the hem. */
export function thickness(kind: Cloth, half: number, down: number): number {
  const full = kind === "body" ? Math.min(30, half * 0.46) : kind === "leg" ? Math.min(20, half * 0.66) : Math.min(14, half * 0.62);
  const rise = clamp(down / (kind === "body" ? 0.42 : 0.2), 0, 1);
  return full * (0.2 + 0.8 * Math.sin((rise * Math.PI) / 2)) * (1 - 0.14 * down * down);
}

/** Soft folds that start under the chest and open towards the hem. */
const fold = (kind: Cloth, x: number, down: number) => (kind === "sleeve" ? Math.sin(x * 0.2 + down * 9) * 0.9 : (Math.sin(x * 0.13 + 1) * 1.5 + Math.sin(x * 0.29 + down * 2.4) * 0.8) * down) * Math.min(1, down * 3);

/** z of the front at x on row i. */
export function frontAt(o: Outline, kind: Cloth, i: number, x: number): number {
  const half = Math.max(0.5, (o.right[i] - o.left[i]) / 2);
  const k = clamp((x - (o.left[i] + o.right[i]) / 2) / half, -1, 1);
  const down = i / (o.y.length - 1);
  const round = Math.sqrt(1 - k * k) ** 0.86;
  return (thickness(kind, half, down) + fold(kind, x, down)) * round;
}

/**
 * One face of a part. The cloth is laid around the curve by its length, so it
 * does not smear where the part turns away. `origin` is the hook, in drawing units.
 */
export function drape(o: Outline, kind: Cloth, dir: 1 | -1, origin: readonly [number, number], waist?: Outline): BufferGeometry {
  const rows = o.y.length;
  const pos = new Float32Array((rows + 1) * COLUMNS * 3);
  const uv = new Float32Array((rows + 1) * COLUMNS * 2);
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const i = Math.min(r, rows - 1);
    const mid = (o.left[i] + o.right[i]) / 2;
    const half = (o.right[i] - o.left[i]) / 2;
    const line: [number, number][] = [];
    for (let c = 0; c < COLUMNS; c++) {
      const x = mid - half * Math.cos((Math.PI * c) / (COLUMNS - 1));
      let z = frontAt(o, kind, i, x);
      if (waist) {
        // both legs share one waist and part at the crotch
        const open = clamp((o.y[i] - 70) / 60, 0, 1);
        z = z * open + frontAt(waist, "body", i, x) * (1 - open);
      }
      line.push([x, z]);
    }
    let length = 0;
    const along = line.map(([x, z], c) => (length += c ? Math.hypot(x - line[c - 1][0], z - line[c - 1][1]) : 0));
    line.forEach(([x, z], c) => {
      const v = r * COLUMNS + c;
      const y = r === rows ? Math.max(o.y[i] + 0.4, o.hem(x)) : o.y[i];
      pos.set([x - origin[0], origin[1] - y, z * dir], v * 3);
      const u = o.left[i] + (along[c] / (length || 1)) * half * 2;
      uv.set([(u - BLOCK[0]) / BLOCK[2], 1 - (y - BLOCK[1]) / BLOCK[3]], v * 2);
      if (r < rows && c < COLUMNS - 1) {
        const [a, b, d, e] = [v, v + 1, v + COLUMNS, v + COLUMNS + 1];
        index.push(...(dir === 1 ? [a, d, b, b, d, e] : [a, b, d, b, e, d]));
      }
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Reads the outline of a drawn part. */
function trace(d: string, rows: number): Outline {
  const k = 3;
  const [bx, by, bw, bh] = BLOCK;
  const canvas = document.createElement("canvas");
  canvas.width = bw * k;
  canvas.height = bh * k;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.setTransform(k, 0, 0, k, -bx * k, -by * k);
  g.fill(new Path2D(d));
  const { data, width, height } = g.getImageData(0, 0, canvas.width, canvas.height);
  const on = (x: number, y: number) => data[(y * width + x) * 4 + 3] > 127;
  const under = new Int32Array(width).fill(-1);
  const spans: ([number, number] | null)[] = [];
  for (let y = 0; y < height; y++) {
    let l = -1;
    let r = -1;
    for (let x = 0; x < width; x++)
      if (on(x, y)) {
        if (l < 0) l = x;
        r = x;
        under[x] = y;
      }
    spans.push(l < 0 ? null : [l, r]);
  }
  const top = spans.findIndex(Boolean);
  const widest = Math.max(...spans.slice(top + (height - top) / 3).map((s) => (s ? s[1] - s[0] : 0)));
  let last = spans.length - 1;
  while (last > top && !(spans[last] && spans[last]![1] - spans[last]![0] > widest * 0.82)) last--;
  const o: Outline = { y: [], left: [], right: [], hem: (x) => under[clamp(Math.round((x - bx) * k), 0, width - 1)] / k + by };
  for (let i = 0; i < rows; i++) {
    const y = Math.round(top + ((last - top) * i) / (rows - 1));
    const [l, r] = spans[y]!;
    o.y.push(y / k + by);
    o.left.push(l / k + bx);
    o.right.push((r + 1) / k + bx);
  }
  return o;
}

export interface Part {
  kind: Cloth;
  /** -1 left, 0 middle, 1 right, as drawn */
  side: -1 | 0 | 1;
  front: BufferGeometry;
  back: BufferGeometry;
}

const ROWS = 56;

export function sew(cut: ClothCut, origin: readonly [number, number]): { parts: Part[]; depth: (x: number, y: number) => number } {
  const { body, sleeves, legs } = shellOf(cut);
  const whole = trace(body, ROWS);
  const part = (d: string, kind: Cloth, side: Part["side"], waist?: Outline): Part => {
    const o = kind === "body" ? whole : trace(d, ROWS);
    return { kind, side, front: drape(o, kind, 1, origin, waist), back: drape(o, kind, -1, origin, waist) };
  };
  const parts = legs ? legs.map((d, i) => part(d, "leg", i ? 1 : -1, whole)) : [...(sleeves ?? []).map((d, i) => part(d, "sleeve", i ? 1 : -1)), part(body, "body", 0)];
  return {
    parts,
    depth(x, y) {
      const i = clamp(Math.round(((y - whole.y[0]) / (whole.y[ROWS - 1] - whole.y[0])) * (ROWS - 1)), 0, ROWS - 1);
      return frontAt(whole, "body", i, x);
    },
  };
}
