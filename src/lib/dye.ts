// The colour of the page is dye, not paint: it soaks outwards from the piece
// that gives it, faster along the threads than across them, with a darker rim
// where it is still wet. It is drawn under the page, on the bare ground.
import { calm, rest, wake } from "./clock";

type RGB = readonly [number, number, number];

const RAYS = 120;
let canvas: HTMLCanvasElement | null = null;
let step: ((dt: number) => boolean) | null = null;

/** How far each ray runs ahead of the others, 0.8 to about 1.25, the same for the same seed. */
export function soak(seed: number): number[] {
  return Array.from({ length: RAYS }, (_, i) => {
    const a = (i / RAYS) * Math.PI * 2;
    const threads = 0.07 * Math.cos(4 * a);
    const fingers = Math.sin(a * 23 + seed * 3) * Math.sin(a * 9 + seed) * 0.05 + Math.sin(a * 41 + seed * 7) * 0.025;
    return 1 + threads + fingers + 0.06 * Math.sin(a * 3 + seed);
  });
}

function bed(color: string | null) {
  if (color) document.documentElement.style.setProperty("--bed", color);
  else document.documentElement.style.removeProperty("--bed");
}

const painted = () => getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)?.slice(0, 3).join(" ") ?? "244 112 31";

function finish() {
  if (step) rest(step);
  step = null;
  canvas?.remove();
  canvas = null;
  bed(null);
}

/**
 * `change` switches the page variables at once; the old ground stays on the bed
 * until the dye has covered it. A new colour during the spread starts on top.
 */
export function dye(to: RGB, from: { x: number; y: number }, change: () => void) {
  if (calm()) {
    finish();
    return change();
  }
  const old = painted();
  const last = canvas;
  if (step) rest(step);
  if (!last) bed(old);
  change();
  canvas = document.createElement("canvas");
  canvas.className = "pointer-events-none fixed inset-0 -z-10 h-full w-full";
  canvas.setAttribute("aria-hidden", "true");
  // soft edges need no more than half the pixels
  const k = 0.5;
  canvas.width = Math.ceil(innerWidth * k);
  canvas.height = Math.ceil(innerHeight * k);
  const g = canvas.getContext("2d")!;
  if (last) g.drawImage(last, 0, 0, canvas.width, canvas.height);
  document.body.prepend(canvas);
  last?.remove();

  const x = from.x * k;
  const y = from.y * k;
  const reach = Math.hypot(Math.max(x, canvas.width - x), Math.max(y, canvas.height - y)) * 1.3;
  const rays = soak(to[0] + to[1]);
  const wet = to.map((v) => Math.round(v * 0.78));
  let t = 0;
  const mine = (dt: number) => {
    t = Math.min(1, t + dt / 1.05);
    const r = reach * (1 - (1 - t) ** 2.6);
    const shape = (scale: number) => {
      const at = (i: number) => {
        const a = ((i % RAYS) / RAYS) * Math.PI * 2;
        // the edge gets more uneven the further it has to travel
        const d = r * scale * (1 + (rays[i % RAYS] - 1) * (0.5 + t));
        return [x + Math.cos(a) * d, y + Math.sin(a) * d] as const;
      };
      const p = new Path2D();
      for (let i = 0; i <= RAYS; i++) {
        const [a, b] = [at(i), at(i + 1)];
        p.quadraticCurveTo(...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
      return p;
    };
    const halo = shape(1.035);
    g.fillStyle = `rgb(${wet.join(" ")} / .34)`;
    g.fill(halo);
    g.fillStyle = `rgb(${wet.join(" ")})`;
    g.fill(shape(1.008));
    g.fillStyle = `rgb(${to.join(" ")})`;
    g.fill(shape(0.985));
    if (t < 1) return true;
    finish();
    return false;
  };
  step = mine;
  wake(mine);
}
