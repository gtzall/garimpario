// A small cloth painter. A garment is a pile of parts; each part has an outline, folds laid by
// hand, a weave that runs over those folds, and paint mixed from five colours of one tube.
// The light always comes from the upper left. Everything is a function of the drawing, so a
// close-up is the same drawing painted nearer, not an enlarged picture.

export type XY = [number, number];
/** x, y, half width, height: a fold is a line that swells and dies. */
export type FoldPoint = [number, number, number, number];
export interface Fold {
  p: FoldPoint[];
  /** -1 crisp on the left of the line, 1 crisp on the right, 0 round */
  crisp?: number;
}
export type Weave = "twill" | "plain" | "pique" | "jersey" | "linen" | "denim";
export interface Paint {
  /** deep shadow, shadow, cloth, light, where the light bites */
  tube: [string, string, string, string, string];
  weave: Weave;
  thread: string;
  ink: string;
}
export interface PartSpec {
  d: string;
  /** degrees the cloth leans: a sleeve is cut along its own arm */
  grain?: number;
  /** how round the part stands at its edges */
  puff?: number;
  folds?: Fold[];
  /** lighter or darker than the light alone would make it */
  tone?: number;
  /** shadow it throws on what lies under it */
  drop?: number;
  /** extra tone at one place of the cloth, for fading and wear */
  wear?: (x: number, y: number) => number;
  /** how hard the pencil goes around it */
  outline?: number;
  /** free edges ripple with the folds */
  ripple?: number;
  /** wrinkle of the cloth itself */
  crumple?: number;
}
export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
  /** pixels per unit of the drawing */
  k: number;
}

// ---------- chance, always the same ----------
const hash = (x: number, y: number, s = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483629);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const noise = (x: number, y: number, s = 0) => {
  const i = Math.floor(x), j = Math.floor(y);
  const u = x - i, v = y - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return ((hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b) * 2 - 1;
};
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------- lines ----------
export function walk(d: string, step = 0.7): XY[] {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", d);
  const long = el.getTotalLength();
  const n = Math.max(2, Math.ceil(long / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = el.getPointAtLength((long * i) / n);
    return [p.x, p.y];
  });
}
/** A path with several separate lines, one by one. */
const strands = (d: string) => d.match(/M[^M]+/g) ?? [];

const spline = (p: FoldPoint[], per = 9): FoldPoint[] => {
  const out: FoldPoint[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let s = 0; s < per; s++) {
      const t = s / per;
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)) as FoldPoint);
    }
  }
  out.push(p[p.length - 1]);
  return out;
};

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

// ---------- the relief of one part, once, on a fixed grid ----------
const G = 4;
const GX = -16, GY = -40, GW = 272 * G, GH = 352 * G;
const at = (f: Float32Array, x: number, y: number) => {
  const u = clamp((x - GX) * G, 0, GW - 1.01), v = clamp((y - GY) * G, 0, GH - 1.01);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * GW + i;
  return (f[o] * (1 - a) + f[o + 1] * a) * (1 - b) + (f[o + GW] * (1 - a) + f[o + GW + 1] * a) * b;
};

function blur(f: Float32Array, r: number, [x0, y0, x1, y1]: number[]) {
  const t = new Float32Array(f.length);
  for (let n = 0; n < 2; n++) {
    for (let y = y0; y < y1; y++) {
      let s = 0;
      for (let x = x0 - r; x <= x0 + r; x++) s += f[y * GW + clamp(x, x0, x1 - 1)];
      for (let x = x0; x < x1; x++) {
        t[y * GW + x] = s / (2 * r + 1);
        s += f[y * GW + Math.min(x + r + 1, x1 - 1)] - f[y * GW + Math.max(x - r, x0)];
      }
    }
    for (let x = x0; x < x1; x++) {
      let s = 0;
      for (let y = y0 - r; y <= y0 + r; y++) s += t[clamp(y, y0, y1 - 1) * GW + x];
      for (let y = y0; y < y1; y++) {
        f[y * GW + x] = s / (2 * r + 1);
        s += t[Math.min(y + r + 1, y1 - 1) * GW + x] - t[Math.max(y - r, y0) * GW + x];
      }
    }
  }
}

interface Relief {
  edge: XY[];
  fold: Float32Array;
  light: Float32Array;
}

const shape = (pts: XY[]) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
};

function relief(s: PartSpec, flip: boolean, seed: number): Relief {
  const fx = (x: number) => (flip ? 240 - x : x);
  let edge = walk(s.d).map(([x, y]): XY => [fx(x), y]);
  const xs = edge.map((p) => p[0]), ys = edge.map((p) => p[1]);
  const pad = 5;
  const box = [
    clamp(Math.floor((Math.min(...xs) - pad - GX) * G), 0, GW), clamp(Math.floor((Math.min(...ys) - pad - GY) * G), 0, GH),
    clamp(Math.ceil((Math.max(...xs) + pad - GX) * G), 0, GW), clamp(Math.ceil((Math.max(...ys) + pad - GY) * G), 0, GH),
  ];
  const [x0, y0, x1, y1] = box;
  const fold = new Float32Array(GW * GH);
  for (const f of s.folds ?? []) {
    const line = spline(f.p).map(([x, y, w, a]): FoldPoint => [fx(x) + noise(y * 0.09, x * 0.09, seed) * 0.9, y + noise(x * 0.09, y * 0.09, seed + 5) * 0.9, w, a]);
    const crisp = (f.crisp ?? 0) * (flip ? -1 : 1);
    const reach = Math.max(...f.p.map((p) => p[2])) * 3;
    const lx = line.map((p) => p[0]), ly = line.map((p) => p[1]);
    const bx0 = Math.max(x0, ((Math.min(...lx) - reach - GX) * G) | 0), bx1 = Math.min(x1, ((Math.max(...lx) + reach - GX) * G) | 0);
    const by0 = Math.max(y0, ((Math.min(...ly) - reach - GY) * G) | 0), by1 = Math.min(y1, ((Math.max(...ly) + reach - GY) * G) | 0);
    for (let j = by0; j < by1; j++)
      for (let i = bx0; i < bx1; i++) {
        const x = i / G + GX, y = j / G + GY;
        let best = 1e9, sd = 0, w = 1, a = 0, along = 0;
        for (let k = 0; k + 1 < line.length; k++) {
          const p = line[k], q = line[k + 1];
          const dx = q[0] - p[0], dy = q[1] - p[1];
          const t = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1));
          const ex = x - p[0] - dx * t, ey = y - p[1] - dy * t, d = ex * ex + ey * ey;
          if (d < best) {
            best = d;
            sd = dx * ey - dy * ex < 0 ? 1 : -1;
            w = p[2] + (q[2] - p[2]) * t;
            a = p[3] + (q[3] - p[3]) * t;
            along = (k + t) / (line.length - 1);
          }
        }
        // one flank falls quickly, the other eases out, as cloth does over an edge
        const u = (Math.sqrt(best) / w) * (1 + crisp * sd * 0.55);
        fold[j * GW + i] += a * Math.exp(-u * u) * smooth(0, 0.1, along) * smooth(0, 0.1, 1 - along);
      }
  }
  // the cloth is never perfectly calm
  const cr = s.crumple ?? 0.25;
  for (let j = y0; j < y1; j++)
    for (let i = x0; i < x1; i++) {
      const x = i / G + GX, y = j / G + GY;
      const wx = x + noise(x * 0.05, y * 0.05, seed + 1) * 7, wy = y + noise(x * 0.05, y * 0.05, seed + 2) * 7;
      fold[j * GW + i] += cr * (noise(wx * 0.11, wy * 0.045, seed + 3) * 1.5 + (0.5 - Math.abs(noise(wx * 0.12, wy * 0.09, seed + 4))) * 1.1);
    }
  blur(fold, 2, box);

  // free edges follow the folds that reach them, and nobody cuts a perfect line
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2, high = Math.max(...ys) - Math.min(...ys);
  edge = edge.map(([x, y], i) => {
    const low = smooth(0.32, 0.5, (y - cy) / high) * (s.ripple ?? 0);
    return [x + noise(i * 0.06, seed, 7) * 0.45, y + noise(i * 0.06, seed, 8) * 0.4 + at(fold, x, y - 1.5) * low];
  });

  // how far inside the part: rounds its sides
  const c = document.createElement("canvas");
  c.width = GW;
  c.height = GH;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.setTransform(G, 0, 0, G, -GX * G, -GY * G);
  g.fill(shape(edge));
  const px = g.getImageData(0, 0, GW, GH).data;
  const near = new Float32Array(GW * GH);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) near[y * GW + x] = px[(y * GW + x) * 4 + 3] / 255;
  const puff = s.puff ?? 5;
  blur(near, Math.max(2, Math.round(puff * G * 0.5)), box);
  const h = new Float32Array(GW * GH);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const o = y * GW + x, k = clamp((near[o] - 0.5) * 2);
      h[o] = fold[o] + puff * 0.55 * Math.sqrt(1 - (1 - k) * (1 - k));
    }
  const open = h.slice();
  blur(open, 9, box);
  // light: slope against the lamp, hollows, and the shadow a fold throws on its neighbour
  const light = new Float32Array(GW * GH);
  const L = [-0.52, -0.5, 0.69];
  for (let y = y0 + 1; y < y1 - 1; y++)
    for (let x = x0 + 1; x < x1 - 1; x++) {
      const o = y * GW + x;
      const gx = ((h[o + 1] - h[o - 1]) * G) / 2, gy = ((h[o + GW] - h[o - GW]) * G) / 2;
      const lit = (-gx * L[0] - gy * L[1] + L[2]) / Math.hypot(gx, gy, 1);
      let cast = 0;
      for (let t = 2; t < 26; t += 3) {
        const sx = x - Math.round(t * 0.72), sy = y - Math.round(t * 0.69);
        if (sx < x0 || sy < y0) break;
        cast = Math.max(cast, h[sy * GW + sx] - h[o] - (t / G) * 0.62);
      }
      light[o] = 0.5 + (lit - 0.69) * 0.92 + clamp((h[o] - open[o]) * 0.16, -0.2, 0.1) - clamp(cast * 0.24, 0, 0.26);
    }
  return { edge, fold, light };
}

// ---------- threads ----------
/** What the weave adds to the light at one place of the cloth, in units of the drawing. */
function threads(kind: Weave, u: number, v: number, near: number): number {
  const tri = (t: number) => 1 - Math.abs((((t % 1) + 1) % 1) * 2 - 1) * 2;
  if (kind === "twill" || kind === "denim") {
    const p = kind === "denim" ? 1.5 : 1.35;
    const rib = tri((u + v * 0.52 + noise(u * 0.3, v * 0.3, 3) * 0.22) / p);
    const cut = tri(v / 0.62 + Math.floor((u + v * 0.52) / p) * 0.5);
    const slub = noise(u * 1.9, v * 0.09, 4);
    return rib * 0.6 + cut * 0.28 * near + slub * (kind === "denim" ? 0.75 : 0.22) + (hash(Math.floor(u * 2.6), Math.floor(v * 2.6), 6) - 0.5) * (kind === "denim" ? 0.5 : 0.2);
  }
  if (kind === "pique") {
    // small honeycomb cells, every other row shifted
    const s = 1.9, row = Math.floor(v / (s * 0.8));
    const a = ((((u / s + (row & 1) * 0.5) % 1) + 1) % 1) - 0.5, b = v / (s * 0.8) - row - 0.5;
    return (Math.hypot(a, b * 0.9) * 3.4 - 1.15) * (0.85 + noise(u, v, 5) * 0.3) + (a + b) * 0.7;
  }
  if (kind === "jersey") {
    // knitted columns of small v's
    const c = Math.abs((((u / 1.65) % 1) + 1) % 1 - 0.5) * 2;
    return tri(v / 1.25 + c * 0.62) * 0.55 + (0.55 - c) * 0.65 + noise(u * 0.7, v * 0.16, 9) * 0.35;
  }
  if (kind === "linen") {
    const s = 0.92;
    const du = u + noise(u * 0.2, v * 0.05, 11) * 0.5, dv = v + noise(u * 0.05, v * 0.2, 12) * 0.5;
    const i = Math.floor(du / s), j = Math.floor(dv / s);
    // thick and thin yarns, each one along its whole length, with a pinhole of light where four of them meet
    const warp = hash(i, 0, 13) - 0.5 + noise(i * 3.1, v * 0.09, 14) * 0.6, weft = hash(0, j, 15) - 0.5 + noise(u * 0.08, j * 3.1, 16) * 0.8;
    const over = (i + j) & 1;
    const a = tri(du / s), b = tri(dv / s);
    return (over ? a * 0.75 + b * 0.25 : b * 0.75 + a * 0.25) * 0.62 + (over ? warp : weft) * 0.62 - (a < -0.55 && b < -0.55 ? 0.75 : 0);
  }
  const s = 1.15, i = Math.floor(u / s), j = Math.floor(v / s), over = (i + j) & 1;
  return (over ? tri(u / s) : tri(v / s)) * 0.42 + noise(i * 1.7, v * 0.12, 17) * 0.35 + noise(u * 0.1, j * 1.7, 18) * 0.45;
}
const BITE: Record<Weave, number> = { twill: 0.05, denim: 0.1, pique: 0.075, jersey: 0.062, linen: 0.095, plain: 0.052 };

// ---------- the sheet ----------
export interface LineOptions {
  color?: string;
  width?: number;
  alpha?: number;
}

export class Sheet {
  canvas = document.createElement("canvas");
  g: CanvasRenderingContext2D;
  private top: Relief | null = null;
  private count = 0;

  constructor(public view: View, public paint: Paint, public flip = false) {
    this.canvas.width = Math.round(view.w * view.k);
    this.canvas.height = Math.round(view.h * view.k);
    this.g = this.canvas.getContext("2d")!;
    this.g.setTransform(view.k, 0, 0, view.k, -view.x * view.k, -view.y * view.k);
    this.g.lineJoin = this.g.lineCap = "round";
  }

  /** Where a point of the pattern really is once the cloth has folded. */
  private lay([x, y]: XY): XY {
    const px = this.flip ? 240 - x : x;
    const f = this.top ? at(this.top.fold, px, y) : 0;
    return [px - f * 0.12, y - f * 0.42];
  }
  private laid = (d: string, step = 0.7) => walk(d, step).map((p) => this.lay(p));

  part(s: PartSpec) {
    const seed = ++this.count * 17;
    const r = relief(s, this.flip, seed);
    const { g, view, paint } = this;
    const out = shape(r.edge);
    const drop = s.drop ?? 1;
    if (drop) {
      // only on cloth that is already there: the page behind stays clean
      g.save();
      g.globalCompositeOperation = "source-atop";
      for (const [o, b, a] of [[0.9, 1.4, 0.4], [2.2, 4.5, 0.32]]) {
        g.shadowColor = paint.ink;
        g.shadowBlur = b * view.k * drop;
        g.shadowOffsetX = (o * 0.8 * drop + 4000) * view.k;
        g.shadowOffsetY = o * drop * view.k;
        g.globalAlpha = a;
        g.translate(-4000, 0);
        g.fill(out);
        g.translate(4000, 0);
      }
      g.restore();
    }
    const c = document.createElement("canvas");
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const p = c.getContext("2d", { willReadFrequently: true })!;
    p.setTransform(g.getTransform());
    p.fill(out);
    const img = p.getImageData(0, 0, c.width, c.height);
    const px = img.data;
    const tube = paint.tube.map(rgb);
    const stops = [0.08, 0.31, 0.52, 0.72, 0.95];
    const turn = (((this.flip ? -1 : 1) * (s.grain ?? 0)) * Math.PI) / 180;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    // from afar the threads are a hint, up close they are the subject
    const nearness = clamp((view.k - 5) / 6);
    const bite = BITE[paint.weave] * (1 + nearness * 1.1);
    for (let j = 0; j < c.height; j++)
      for (let i = 0; i < c.width; i++) {
        const o = (j * c.width + i) * 4;
        if (!px[o + 3]) continue;
        const x = (i + 0.5) / view.k + view.x, y = (j + 0.5) / view.k + view.y;
        const f = at(r.fold, x, y);
        let t = at(r.light, x, y) + (s.tone ?? 0);
        // the threads climb over the fold with the cloth
        const qx = x + f * 0.55, qy = y + f * 1.15;
        const u = qx * cos + qy * sin, v = -qx * sin + qy * cos;
        // a brush leaves steps: the light is laid in a few passes whose borders wander
        const grain = noise(x * 0.55, y * 0.55, seed) * 0.5 + noise(x * 1.7, y * 1.7, seed + 9) * 0.3;
        const steps = 7;
        const q = (Math.floor(t * steps + grain * 0.55) + 0.5) / steps;
        t = t * 0.66 + q * 0.34 + noise(x * 0.022, y * 0.03, seed + 3) * 0.022;
        const worn = s.wear ? s.wear(this.flip ? 240 - x : x, y) : 0;
        t += worn;
        t += threads(paint.weave, u, v, nearness) * bite * (0.55 + 0.75 * clamp(t * 1.4)) * (1 + worn * 1.4);
        let n = 0;
        while (n < 3 && t > stops[n + 1]) n++;
        const m = clamp((t - stops[n]) / (stops[n + 1] - stops[n]));
        for (let k = 0; k < 3; k++) px[o + k] = tube[n][k] + (tube[n + 1][k] - tube[n][k]) * m;
      }
    p.putImageData(img, 0, 0);
    g.save();
    g.resetTransform();
    g.drawImage(c, 0, 0);
    g.restore();
    this.top = r;
    if (s.outline !== 0) this.contour(r.edge, s.outline ?? 1, seed);
  }

  /** The pencil goes over the edge, pressing and lifting. */
  private contour(e: XY[], strength: number, seed: number) {
    this.ribbon(e, (i) => Math.max(0, 0.42 + (0.62 + noise(i * 0.045, seed, 21) * 0.6) * 0.72), this.paint.ink, 0.62 * strength);
  }

  stroke(d: string, { color = this.paint.ink, width = 0.8, alpha = 0.6 }: LineOptions = {}) {
    for (const one of strands(d)) this.trail(this.laid(one), color, width, alpha);
  }

  private trail(p: XY[], color: string, width: number, alpha: number) {
    const ends = (i: number) => Math.min(1, (Math.min(i, p.length - 1 - i) + 1) / 7);
    this.ribbon(p, (i) => width * (0.35 + 0.65 * ends(i)) * (1 + noise(i * 0.07, p[0][1], 32) * 0.35), color, alpha);
  }

  /** One line of the pencil as a shape, so it never darkens where it crosses itself. */
  private ribbon(p: XY[], width: (i: number) => number, color: string, alpha: number) {
    const { g } = this;
    const sides: [XY[], XY[]] = [[], []];
    p.forEach(([x, y], i) => {
      const [a, b] = [p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = width(i) / 2;
      const nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w;
      sides[0].push([x + nx, y + ny]);
      sides[1].push([x - nx, y - ny]);
    });
    g.save();
    g.globalAlpha = clamp(alpha);
    g.fillStyle = color;
    g.fill(shape([...sides[0], ...sides[1].reverse()]));
    g.restore();
  }

  /** Two cloths sewn together: a groove, a lit lip beside it, and small puckers across it. */
  seam(d: string, { pucker = 1, width = 1 }: { pucker?: number; width?: number } = {}) {
    const p = this.laid(d);
    this.trail(p.map(([x, y]) => [x + 0.85, y + 0.75]), this.paint.tube[3], 0.9 * width, 0.4);
    this.trail(p, this.paint.ink, 1.05 * width, 0.72);
    const { g } = this;
    g.save();
    g.globalCompositeOperation = "source-atop";
    for (let i = 4; i < p.length - 4; i += 4 + Math.floor(hash(i, p.length) * 5)) {
      const [a, b] = [p[i - 2], p[i + 2]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      const r = (hash(i, 3) > 0.5 ? 1 : -1) * (1 + hash(i, 4) * 1.8) * pucker;
      g.globalAlpha = 0.2;
      g.strokeStyle = this.paint.ink;
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(p[i][0], p[i][1]);
      g.lineTo(p[i][0] + nx * r + 0.4, p[i][1] + ny * r);
      g.stroke();
    }
    g.restore();
  }

  /** Thread by thread: every stitch sinks at both ends and none is quite as long as the last. */
  stitch(d: string, { len = 2.1, gap = 1.05, width = 0.62, color = this.paint.thread, alpha = 0.92 }: { len?: number; gap?: number; width?: number; color?: string; alpha?: number } = {}) {
    const { g } = this;
    g.save();
    for (const one of strands(d)) {
      const p = this.laid(one, 0.25);
      let i = 1;
      for (let n = 0; i < p.length - 3; n++) {
        const b = Math.min(p.length - 1, i + Math.max(3, Math.round((len * (0.84 + hash(n, p.length, 41) * 0.34)) / 0.25)));
        const off = (hash(n, p.length, 42) - 0.5) * 0.3;
        const [ax, ay] = p[i], [bx, by] = p[b];
        const line = (x: number, y: number, color: string, w: number, a: number) => {
          g.globalAlpha = a;
          g.strokeStyle = color;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(ax + x, ay + y + off);
          g.lineTo(bx + x, by + y + off);
          g.stroke();
        };
        line(0.2, 0.35, this.paint.ink, width * 1.55, 0.42);
        line(0, 0, color, width, alpha * (0.86 + hash(n, 1, 43) * 0.14));
        if (this.view.k > 8) {
          // near enough to see that the thread is twisted
          g.globalAlpha = 0.3;
          g.strokeStyle = this.paint.ink;
          g.lineWidth = width * 0.16;
          const dx = (bx - ax) / len, dy = (by - ay) / len, r = width * 0.4;
          for (let t = 0.2; t < 0.95; t += 0.2) {
            const x = ax + (bx - ax) * t, y = ay + off + (by - ay) * t;
            g.beginPath();
            g.moveTo(x - dy * r - dx * 0.12, y + dx * r - dy * 0.12);
            g.lineTo(x + dy * r + dx * 0.12, y - dx * r + dy * 0.12);
            g.stroke();
          }
        }
        i = b + Math.max(2, Math.round((gap * (0.8 + hash(n, 2, 44) * 0.4)) / 0.25));
      }
    }
    g.restore();
  }

  /** Knitted ribs between two lines that run side by side. */
  ribs(a: string, b: string, n: number) {
    const p = walk(a, 0.2), q = walk(b, 0.2);
    const { g } = this;
    g.save();
    for (let i = 1; i < n; i++) {
      const t = (i + (hash(i, n, 51) - 0.5) * 0.25) / n;
      const [px, py] = this.lay(p[Math.round(t * (p.length - 1))]), [qx, qy] = this.lay(q[Math.round(t * (q.length - 1))]);
      // stops short of both edges, so no rib pokes out of the cloth
      const ax = px + (qx - px) * 0.05, ay = py + (qy - py) * 0.05, bx = qx - (qx - px) * 0.05, by = qy - (qy - py) * 0.05;
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      for (const [o, color, w, alpha] of [[0, this.paint.ink, 0.62, 0.4], [nx + ny < 0 ? 0.75 : -0.75, this.paint.tube[3], 0.5, 0.42]] as const) {
        g.globalAlpha = alpha * (0.8 + hash(i, 7, 52) * 0.35);
        g.strokeStyle = color;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(ax + nx * o, ay + ny * o);
        g.lineTo(bx + nx * o, by + ny * o);
        g.stroke();
      }
    }
    g.restore();
  }

  button(x: number, y: number, r: number, { fill = "#f3ecdf", rim = "#cbbfae", shade = "#8d7f74", turn = 0, thread = this.paint.thread, holes = 4 }: { fill?: string; rim?: string; shade?: string; turn?: number; thread?: string; holes?: number } = {}) {
    const { g } = this;
    g.save();
    g.translate(...this.lay([x, y]));
    const disc = (rx: number, color: string | CanvasGradient, a = 1, dx = 0, dy = 0) => {
      g.globalAlpha = a;
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(dx, dy, rx, rx * 0.97, turn, 0, 7);
      g.fill();
    };
    disc(r * 1.12, this.paint.ink, 0.28, r * 0.3, r * 0.42);
    disc(r * 1.05, this.paint.ink, 0.5, r * 0.13, r * 0.2);
    disc(r, shade);
    const lit = g.createLinearGradient(-r, -r, r, r);
    lit.addColorStop(0, "#ffffff");
    lit.addColorStop(0.42, fill);
    lit.addColorStop(1, rim);
    disc(r * 0.95, lit);
    g.globalAlpha = 0.5;
    g.strokeStyle = shade;
    g.lineWidth = r * 0.12;
    g.beginPath();
    g.arc(0, 0, r * 0.66, 0.1, 4.4);
    g.stroke();
    g.globalAlpha = 0.75;
    g.strokeStyle = "#ffffff";
    g.beginPath();
    g.arc(0, 0, r * 0.7, 0.2, 1.9);
    g.stroke();
    g.rotate(turn);
    const h = r * 0.24;
    const spots: XY[] = !holes ? [] : holes === 4 ? [[-h, -h], [h, -h], [h, h], [-h, h]] : [[-h * 1.2, 0], [h * 1.2, 0]];
    g.globalAlpha = 0.9;
    g.fillStyle = this.paint.ink;
    for (const [a, b] of spots) {
      g.beginPath();
      g.arc(a, b, r * 0.12, 0, 7);
      g.fill();
    }
    g.strokeStyle = thread;
    g.lineWidth = r * 0.15;
    for (let i = 0; i < spots.length / 2; i++) {
      g.beginPath();
      g.moveTo(...spots[i]);
      g.lineTo(...spots[holes === 4 ? i + 2 : 1]);
      g.stroke();
    }
    g.restore();
  }

  /** The slit the button goes through, worked over with thread. */
  slit(x: number, y: number, len: number, turn = 0) {
    const { g } = this;
    g.save();
    g.translate(...this.lay([x, y]));
    g.rotate(turn);
    g.globalAlpha = 0.85;
    for (const [color, w] of [[this.paint.tube[1], 1.5], [this.paint.ink, 0.42]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(-len / 2, 0);
      g.lineTo(len / 2, 0);
      g.stroke();
    }
    g.restore();
  }
}
