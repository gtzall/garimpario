// Paints a piece on a canvas, from the same data the SVG cutouts use, so the 3D
// pieces are the 2D ones and not a lookalike.
import { cutFor, type Balance, type ClothCut, type Cut, type ObjectCut } from "@/lib/cutouts";
import { BLOCK, COLLAR, COLLAR_BACK, DETAILS, DETAILS_BACK, HOOK, INSIDE, PHOTO, SWATCH, panelsOf } from "@/lib/garments";

export interface Art {
  canvas: HTMLCanvasElement;
  /** x, y, width, height of the canvas in drawing units */
  box: readonly [number, number, number, number];
  cut: Cut | null;
}

const EDGE = "rgb(246 250 252)";
const images = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = images.get(src);
  if (!p) {
    p = (async () => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    })();
    images.set(src, p);
    p.catch(() => images.delete(src));
  }
  return p;
}

function sheet(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return { canvas, g: canvas.getContext("2d", { willReadFrequently: false })! };
}

function whiteBalance(g: CanvasRenderingContext2D, gain: Balance) {
  const d = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
  for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) d.data[i + k] *= gain[k];
  g.putImageData(d, 0, 0);
}

function paintCloth(g: CanvasRenderingContext2D, cut: ClothCut, photo: HTMLImageElement, opts: Options) {
  const panels = panelsOf(cut, opts.back);
  const collar = (opts.back ? COLLAR_BACK : COLLAR)[cut.cut];
  const inside = opts.back ? undefined : INSIDE[cut.cut];
  g.lineJoin = g.lineCap = "round";
  if (opts.hook) {
    g.strokeStyle = EDGE;
    g.lineWidth = 4.5;
    g.stroke(new Path2D(HOOK));
  }
  if (opts.edge || opts.bleed) {
    g.strokeStyle = g.fillStyle = opts.bleed ? cut.base : EDGE;
    g.lineWidth = 11;
    for (const d of [...panels.map((p) => p.d), collar ?? ""]) {
      const path = new Path2D(d);
      g.fill(path);
      g.stroke(path);
    }
  }
  const cloth = sheet(g.canvas.width, g.canvas.height);
  cloth.g.setTransform(g.getTransform());
  for (const p of panels) {
    cloth.g.save();
    cloth.g.clip(new Path2D(p.d));
    cloth.g.fillStyle = cut.base;
    cloth.g.fillRect(-12, 0, 264, 300);
    cloth.g.translate(120, 60);
    cloth.g.rotate((p.turn * Math.PI) / 180);
    cloth.g.translate(p.at[0] - 120, p.at[1] - 60);
    cloth.g.drawImage(photo, 0, 0, ...SWATCH);
    cloth.g.restore();
  }
  if (inside) {
    const path = new Path2D(inside);
    g.fillStyle = cut.base;
    g.fill(path);
    g.fillStyle = "rgb(38 10 28 / .5)";
    g.fill(path);
  }
  g.save();
  g.resetTransform();
  g.drawImage(cloth.canvas, 0, 0);
  g.restore();
  g.lineWidth = 1.2;
  g.strokeStyle = "rgb(38 10 28 / .28)";
  for (const p of panels) g.stroke(new Path2D(p.d));
  if (collar) {
    const path = new Path2D(collar);
    g.fillStyle = cut.base;
    g.fill(path);
    g.strokeStyle = "rgb(38 10 28 / .4)";
    g.stroke(path);
  }
  const { lines, dots } = opts.back ? { lines: DETAILS_BACK[cut.cut], dots: [] } : DETAILS[cut.cut];
  g.lineCap = "butt";
  for (const l of lines) {
    g.globalAlpha = l.opacity ?? 1;
    g.strokeStyle = l.color === "thread" ? cut.thread : l.color;
    g.lineWidth = l.width;
    g.setLineDash(l.dash ? [3, 2.4] : []);
    g.stroke(new Path2D(l.d));
  }
  g.globalAlpha = 1;
  g.setLineDash([]);
  g.lineWidth = 0.8;
  for (const o of dots) {
    g.beginPath();
    g.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    g.fillStyle = o.fill;
    g.fill();
    if (o.line) {
      g.strokeStyle = o.line;
      g.stroke();
    }
  }
}

function paintObject(g: CanvasRenderingContext2D, cut: ObjectCut, photo: HTMLImageElement, opts: Options) {
  const shapes = cut.shapes.map((d) => new Path2D(d));
  const wires = (cut.wires ?? []).map(([d, w]) => [new Path2D(d), w] as const);
  const mirror = cut.mirrorTop ? new Path2D(cut.mirrorTop) : null;
  g.lineJoin = "round";
  g.lineCap = "butt";
  if (opts.edge) {
    g.fillStyle = g.strokeStyle = EDGE;
    g.lineWidth = 16;
    for (const p of mirror ? [...shapes, mirror] : shapes) {
      g.fill(p);
      g.stroke(p);
    }
    for (const [p, w] of wires) {
      g.lineWidth = w + 16;
      g.stroke(p);
    }
  }
  const piece = sheet(g.canvas.width, g.canvas.height);
  const c = piece.g;
  c.setTransform(g.getTransform());
  c.lineJoin = "round";
  for (const p of shapes) c.fill(p);
  for (const [p, w] of wires) {
    c.lineWidth = w;
    c.stroke(p);
  }
  c.globalCompositeOperation = "source-in";
  c.drawImage(photo, 0, 0, 1600, 900);
  if (mirror) {
    c.globalCompositeOperation = "source-over";
    c.save();
    c.clip(mirror);
    c.translate(0, 4);
    c.scale(1, -1);
    c.drawImage(photo, 0, 0, 1600, 900);
    c.restore();
  }
  if (cut.balance) whiteBalance(c, cut.balance);
  g.save();
  g.resetTransform();
  g.drawImage(piece.canvas, 0, 0);
  g.restore();
}

export interface Options {
  edge?: boolean;
  /** lets the cloth run past its outline, for a 3D shell that does its own cutting */
  bleed?: boolean;
  /** draw the metal hook of the hanger too */
  hook?: boolean;
  /** the other side of a garment: the same cloth, with no front opening */
  back?: boolean;
}

/** Null when there is nothing to show. A photo the admin uploaded has no cutout and becomes a print. */
export async function paintPiece(urls: string[], width: number, opts: Options = { edge: true }): Promise<Art | null> {
  const cut = cutFor(urls);
  if (!cut) {
    if (!urls[0]) return null;
    const img = await loadImage(urls[0]);
    const { canvas, g } = sheet(width, width * 1.25);
    g.fillStyle = EDGE;
    g.fillRect(0, 0, canvas.width, canvas.height);
    const m = width * 0.025;
    const w = canvas.width - m * 2;
    const h = canvas.height - m * 2;
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    g.beginPath();
    g.rect(m, m, w, h);
    g.clip();
    g.drawImage(img, m + (w - img.naturalWidth * s) / 2, m + (h - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    return { canvas, box: [0, 0, 400, 500], cut: null };
  }
  const photo = await loadImage(cut.kind === "cloth" ? cut.cloth : PHOTO);
  const box = cut.kind === "cloth" ? BLOCK : cut.box;
  const k = width / box[2];
  const { canvas, g } = sheet(width, box[3] * k);
  g.setTransform(k, 0, 0, k, -box[0] * k, -box[1] * k);
  if (cut.kind === "cloth") paintCloth(g, cut, photo, opts);
  else paintObject(g, cut, photo, opts);
  return { canvas, box, cut };
}
