// Runs in the browser that scripts/pecas.mjs opens: draws a garment and hands the files back.
import { CUTS, type ClothCut } from "../../src/lib/cutouts";
import { BLOCK, HOOK, silhouette } from "../../src/lib/garments";
import { Sheet, type View } from "./pano";
import { GARMENTS } from "./roupas";

const PAGE = "#eef5f8";
const EDGE = "#f6fafc";
const whole = (k: number): View => ({ x: BLOCK[0], y: BLOCK[1], w: BLOCK[2], h: BLOCK[3], k });
const cloth = (name: string) => CUTS[name] as ClothCut;

function draw(name: string, side: "front" | "back", view: View) {
  const garment = GARMENTS[cloth(name).cut];
  const s = new Sheet(view, garment.paint, side === "back");
  garment[side](s);
  return s.canvas;
}

function sheet(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.lineJoin = g.lineCap = "round";
  return { canvas, g };
}
function sized(from: HTMLCanvasElement, w: number) {
  // halves first: one long jump would skip threads and leave stripes
  let c = from;
  while (c.width > w * 2) {
    const s = sheet(Math.round(c.width / 2), Math.round(c.height / 2));
    s.g.drawImage(c, 0, 0, s.canvas.width, s.canvas.height);
    c = s.canvas;
  }
  const s = sheet(w, Math.round((w * BLOCK[3]) / BLOCK[2]));
  s.g.drawImage(c, 0, 0, s.canvas.width, s.canvas.height);
  return s.canvas;
}

/** The garment as a sticker on the shop's paper, 4:5. */
function print(name: string, art: HTMLCanvasElement, back: boolean) {
  const [W, H] = [900, 1125];
  const k = (H * 0.93) / BLOCK[3];
  const left = (W - BLOCK[2] * k) / 2, top = H * 0.035;
  const rim = sheet(W, H);
  rim.g.setTransform(k, 0, 0, k, left - BLOCK[0] * k, top - BLOCK[1] * k);
  if (back) rim.g.transform(-1, 0, 0, 1, 240, 0);
  rim.g.strokeStyle = rim.g.fillStyle = EDGE;
  rim.g.lineWidth = 4.5;
  rim.g.stroke(new Path2D(HOOK));
  rim.g.lineWidth = 11;
  for (const d of silhouette(cloth(name))) {
    rim.g.fill(new Path2D(d));
    rim.g.stroke(new Path2D(d));
  }
  const { canvas, g } = sheet(W, H);
  g.fillStyle = PAGE;
  g.fillRect(0, 0, W, H);
  g.shadowColor = "rgb(38 10 28 / .3)";
  g.shadowBlur = 22;
  g.shadowOffsetY = 12;
  g.drawImage(rim.canvas, 0, 0);
  g.shadowColor = "transparent";
  g.drawImage(art, left, top, BLOCK[2] * k, BLOCK[3] * k);
  return canvas;
}

function closeUp(name: string) {
  const [x, y, w] = GARMENTS[cloth(name).cut].detail;
  const h = w * 1.25;
  const near = draw(name, "front", { x: x - w / 2, y: y - h / 2, w, h, k: 900 / w });
  const { canvas, g } = sheet(near.width, near.height);
  g.fillStyle = PAGE;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.shadowColor = "rgb(38 10 28 / .45)";
  g.shadowBlur = 40;
  g.shadowOffsetX = 10;
  g.shadowOffsetY = 18;
  g.drawImage(near, 0, 0);
  return canvas;
}

/** Every file of one piece, as [file name, data url]. */
function files(name: string): [string, string][] {
  const front = draw(name, "front", whole(4));
  const back = draw(name, "back", whole(4));
  const webp = (c: HTMLCanvasElement, q: number) => c.toDataURL("image/webp", q);
  return [
    [`${name}-frente.webp`, webp(sized(front, 396), 0.72)],
    [`${name}-frente-g.webp`, webp(sized(front, 924), 0.7)],
    [`${name}-verso.webp`, webp(sized(back, 726), 0.7)],
    [`${name}-detalhe.webp`, webp(closeUp(name), 0.74)],
    [`${name}-costas.webp`, webp(print(name, back, true), 0.76)],
    [`${name}.jpg`, print(name, front, false).toDataURL("image/jpeg", 0.8)],
  ];
}

const send = (name: string, body: BodyInit) => fetch(`/__peca?nome=${name}`, { method: "POST", body });
const only = new URLSearchParams(location.search).get("so")?.split(",").filter(Boolean) ?? [];
try {
  for (const name of Object.keys(CUTS).filter((n) => CUTS[n].kind === "cloth" && (!only.length || only.includes(n))))
    for (const [file, url] of files(name)) await send(file, await (await fetch(url)).blob());
  await send("fim", "");
} catch (e) {
  await send("erro", String((e as Error).stack ?? e));
}
