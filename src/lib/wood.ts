// Paints one leaf of the wardrobe: lacquered wood with grain, a frame and two sunk panels.
let seed = 1;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function grain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, light: string, dark: string, lying: boolean) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (lying) {
    g.translate(x, y + h);
    g.rotate(-Math.PI / 2);
    [w, h] = [h, w];
  } else g.translate(x, y);
  // the heart of the plank: long arches, and straight grain at its sides
  const heart = w * (0.35 + random() * 0.3);
  const top = h * (0.2 + random() * 0.5);
  for (let i = 0; i < w / 1.7; i++) {
    const at = i * 1.7;
    const near = Math.exp(-(((at - heart) / (w * 0.3)) ** 2));
    g.strokeStyle = random() < 0.5 ? light : dark;
    g.globalAlpha = 0.05 + random() * 0.17;
    g.lineWidth = 0.5 + random() * 1.5;
    g.beginPath();
    const sway = random() * 7;
    for (let k = 0; k <= 14; k++) {
      const yy = (k / 14) * h;
      const bulge = near * Math.exp(-(((yy - top) / (h * 0.24)) ** 2)) * (at < heart ? -1 : 1) * w * 0.12;
      g.lineTo(at + bulge + Math.sin(yy * 0.011 + sway) * 2.4, yy);
    }
    g.stroke();
  }
  g.restore();
}

/** `side` is where the hinges are. */
export function paintLeaf(canvas: HTMLCanvasElement, side: "left" | "right", inner: boolean) {
  const w = (canvas.width = 420);
  const h = (canvas.height = 620);
  seed = inner ? 91 : side === "left" ? 17 : 53;
  const g = canvas.getContext("2d");
  if (!g) return;
  const [base, light, dark, deep] = inner ? ["#e0641a", "#ff9a52", "#9c3c08", "#a8450d"] : ["#3b1029", "#8a4362", "#14030d", "#1c0613"];
  const f = 56;
  const plank = (x: number, y: number, pw: number, ph: number, lying = false) => {
    g.fillStyle = base;
    g.fillRect(x, y, pw, ph);
    grain(g, x, y, pw, ph, light, dark, lying);
  };
  plank(0, 0, w, f, true);
  plank(0, h - f, w, f, true);
  plank(0, h * 0.6, w, f * 0.9, true);
  plank(0, 0, f, h);
  plank(w - f, 0, f, h);
  const b = 13;
  const bevel = (points: [number, number][], color: string) => {
    g.fillStyle = color;
    g.beginPath();
    points.forEach((p) => g.lineTo(...p));
    g.fill();
  };
  for (const [y, ph] of [[f, h * 0.6 - f], [h * 0.6 + f * 0.9, h * 0.4 - f * 1.9]]) {
    const [x, pw] = [f, w - f * 2];
    plank(x, y, pw, ph);
    g.fillStyle = deep;
    g.globalAlpha = 0.45;
    g.fillRect(x, y, pw, ph);
    g.globalAlpha = 1;
    // light from above, so the upper edge of the frame throws a shadow
    bevel([[x, y], [x + pw, y], [x + pw - b, y + b], [x + b, y + b]], "rgb(0 0 0 / .5)");
    bevel([[x, y], [x + b, y + b], [x + b, y + ph - b], [x, y + ph]], "rgb(0 0 0 / .32)");
    bevel([[x + pw, y], [x + pw, y + ph], [x + pw - b, y + ph - b], [x + pw - b, y + b]], "rgb(255 220 190 / .13)");
    bevel([[x, y + ph], [x + b, y + ph - b], [x + pw - b, y + ph - b], [x + pw, y + ph]], "rgb(255 220 190 / .24)");
    g.strokeStyle = inner ? "#ffb27a" : "#f4701f";
    g.lineWidth = 2;
    g.globalAlpha = 0.75;
    g.strokeRect(x + b + 11, y + b + 11, pw - (b + 11) * 2, ph - (b + 11) * 2);
    g.globalAlpha = 1;
  }
  // joints of the frame, and the edge worn by the hands that open it
  g.fillStyle = "rgb(0 0 0 / .45)";
  g.fillRect(f - 0.6, 0, 1.2, h);
  g.fillRect(w - f - 0.6, 0, 1.2, h);
  const hold = side === "left" ? w - 8 : 8;
  const worn = g.createRadialGradient(hold, h * 0.5, 4, hold, h * 0.5, 90);
  worn.addColorStop(0, "rgb(255 206 170 / .24)");
  worn.addColorStop(1, "rgb(255 206 170 / 0)");
  g.fillStyle = worn;
  g.fillRect(0, h * 0.3, w, h * 0.4);
}
