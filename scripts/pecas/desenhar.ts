// Runs in the browser that scripts/pecas.mjs opens: draws a garment and hands the files back.
import { CUTS, type ClothCut } from "../../src/lib/cutouts";
import { BLOCK, HOOK, hang } from "../../src/lib/garments";
import { Sheet, type View } from "./pano";
import { GARMENTS } from "./roupas";

const whole = (k: number): View => ({ x: BLOCK[0], y: BLOCK[1], w: BLOCK[2], h: BLOCK[3], k });
const cloth = (name: string) => CUTS[name] as ClothCut;

function draw(name: string, side: "front" | "back", view: View) {
  const { cut } = cloth(name);
  const garment = GARMENTS[cut];
  const s = new Sheet(view, garment.paint, (x, y) => hang(cut, x, y), side === "back");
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

// ---------- the set: the shop's wall, its dark rail, and the window of the first screen ----------
/** 4:3, the frame the page of a piece gives a photo; the garment stays whole in it and in the small thumbnail. */
const WIDE = [1200, 900] as const;
/** The first picture stands: it is the one that is shared, and lib/tint.ts reads the colour of the page from it. */
const TALL = [900, 1125] as const;
let [W, H]: readonly [number, number] = WIDE;
const INK = "38 10 28";

/** The four panes of light the window throws, always from the upper left. */
function daylight(g: CanvasRenderingContext2D, color: string, soft: number) {
  g.save();
  g.filter = `blur(${soft}px)`;
  g.fillStyle = color;
  g.transform(1, 0, -0.34, 1, W / 2 - 140, 0);
  for (const x of [110, 390]) for (const y of [H * 0.133, H * 0.5]) g.fillRect(x, y, 260, H * 0.34);
  g.restore();
}
function wall(g: CanvasRenderingContext2D) {
  const lit = g.createLinearGradient(0, 0, W, H);
  lit.addColorStop(0, "#eee1cb");
  lit.addColorStop(1, "#dfcdb3");
  g.fillStyle = lit;
  g.fillRect(0, 0, W, H);
  daylight(g, "rgb(255 251 240 / .95)", 7);
  // lime wash: the marks of a wide brush
  g.save();
  g.filter = "blur(5px)";
  for (let i = 0; i < 260; i++) {
    const r = (n: number) => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
    g.fillStyle = r(1) > 0.5 ? "rgb(255 252 244 / .09)" : "rgb(150 112 78 / .035)";
    g.beginPath();
    g.ellipse(r(2) * W, r(3) * H, 60 + r(4) * 150, 6 + r(5) * 14, r(6) * 0.5 - 0.25, 0, 7);
    g.fill();
  }
  g.restore();
}
/** What hangs in front of the wall: its shadow, itself, and the window falling on it too. */
function hangUp(g: CanvasRenderingContext2D, thing: HTMLCanvasElement, far: number) {
  g.save();
  for (const [o, b, a] of [[1, 1.3, 0.2], [0.24, 0.34, 0.26]]) {
    // only the shadow: the thing itself stays outside the sheet
    g.shadowColor = `rgb(${INK} / ${a})`;
    g.shadowBlur = far * b;
    g.shadowOffsetX = far * o * 0.8 + 4000;
    g.shadowOffsetY = far * o;
    g.drawImage(thing, -4000, 0);
  }
  g.restore();
  const lit = sheet(W, H);
  lit.g.drawImage(thing, 0, 0);
  lit.g.globalCompositeOperation = "source-atop";
  lit.g.globalAlpha = 0.1;
  daylight(lit.g, "#fff3d6", 14);
  g.drawImage(lit.canvas, 0, 0);
}

/** The whole garment, on its hanger, on the rail. */
function print(name: string, art: HTMLCanvasElement, frame: typeof WIDE | typeof TALL) {
  [W, H] = frame;
  const k = (H * 0.915) / BLOCK[3];
  const left = (W - BLOCK[2] * k) / 2, top = H * 0.045;
  const { canvas, g } = sheet(W, H);
  wall(g);
  const rail = sheet(W, H);
  const y = top + (-28 - BLOCK[1]) * k, thick = 15 * k;
  const lacquer = rail.g.createLinearGradient(0, y, 0, y + thick);
  for (const [at, c] of [[0, "#4a1f3a"], [0.16, "#8a5674"], [0.3, "#3a1229"], [0.75, "#26091b"], [1, "#3d1a30"]] as const) lacquer.addColorStop(at, c);
  rail.g.fillStyle = lacquer;
  rail.g.fillRect(-60, y, W + 120, thick);
  hangUp(g, rail.canvas, 34);

  const thing = sheet(W, H);
  const t = thing.g;
  t.setTransform(k, 0, 0, k, left - BLOCK[0] * k, top - BLOCK[1] * k);
  const wire = (d: string) => {
    for (const [c, w, o] of [["#5b5560", 4.4, 0], ["#a9a6ae", 3, -0.25], ["#f4f4f6", 1, -0.8]] as const) {
      t.save();
      t.translate(o, o);
      t.strokeStyle = c;
      t.lineWidth = w;
      t.stroke(new Path2D(d));
      t.restore();
    }
  };
  const trousers = cloth(name).cut === "jeans";
  if (trousers) wire("M86 11C104 5 136 5 156 11");
  wire(HOOK);
  t.save();
  t.resetTransform();
  t.drawImage(art, left, top, BLOCK[2] * k, BLOCK[3] * k);
  t.restore();
  // trousers hang from two clips
  if (trousers)
    for (const x of [103, 139]) {
      const metal = t.createLinearGradient(x - 5, 0, x + 5, 0);
      for (const [at, c] of [[0, "#77717c"], [0.3, "#f1f1f4"], [0.6, "#b3b0b8"], [1, "#5b5560"]] as const) metal.addColorStop(at, c);
      t.fillStyle = metal;
      t.strokeStyle = "#3b3440";
      t.lineWidth = 0.7;
      const clip = new Path2D(`M${x - 3} 5H${x + 3}L${x + 5} 25C${x + 2} 27 ${x - 2} 27 ${x - 5} 25Z`);
      t.fill(clip);
      t.stroke(clip);
    }
  hangUp(g, thing.canvas, 40);
  return canvas;
}

/** The same wall and the same light, nearer. */
function closeUp(name: string) {
  const [x, y, h] = GARMENTS[cloth(name).cut].detail;
  [W, H] = WIDE;
  const w = (h * W) / H;
  const { canvas, g } = sheet(W, H);
  wall(g);
  hangUp(g, draw(name, "front", { x: x - w / 2, y: y - h / 2, w, h, k: W / w }), 90);
  return canvas;
}

/** Every file of one piece, as [file name, data url]. */
function files(name: string): [string, string][] {
  const front = draw(name, "front", whole(4));
  const back = draw(name, "back", whole(4));
  const webp = (c: HTMLCanvasElement, q: number) => c.toDataURL("image/webp", q);
  const jpg = (c: HTMLCanvasElement, q: number) => c.toDataURL("image/jpeg", q);
  // the photos are .jpg because that is what the shop accepts as a listing picture (server/app.ts)
  return [
    [`${name}-frente.webp`, webp(sized(front, 396), 0.56)],
    [`${name}-frente-g.webp`, webp(sized(front, 924), 0.56)],
    [`${name}-verso.webp`, webp(sized(back, 726), 0.7)],
    [`${name}.jpg`, jpg(print(name, front, TALL), 0.8)],
    [`${name}-costas.jpg`, jpg(print(name, back, WIDE), 0.8)],
    [`${name}-detalhe.jpg`, jpg(closeUp(name), 0.76)],
  ];
}

const send = (name: string, body: BodyInit) => fetch(`/__peca?nome=${name}`, { method: "POST", body });
const only = new URLSearchParams(location.search).get("so")?.split(",").filter(Boolean) ?? [];
try {
  for (const name of Object.keys(CUTS).filter((n) => CUTS[n].kind === "cloth" && (!only.length || only.includes(n))))
    for (const [file, url] of files(name)) await send(file, await (await fetch(url)).blob());
  if (!only.length || only.includes("mesa")) {
    // the still life the objects are cut from, lighter for the pages
    const photo = new Image();
    photo.src = "/public/seed/mesa.jpg";
    await photo.decode();
    const copy = sheet(photo.naturalWidth, photo.naturalHeight);
    copy.g.drawImage(photo, 0, 0);
    await send("mesa.webp", await (await fetch(copy.canvas.toDataURL("image/webp", 0.68))).blob());
  }
  await send("fim", "");
} catch (e) {
  await send("erro", String((e as Error).stack ?? e));
}
