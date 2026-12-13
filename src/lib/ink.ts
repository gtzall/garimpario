// A rubber stamp on a canvas: oval, two rings, words, and ink that did not
// reach everywhere. The same order always gets the same print.

export interface Print {
  /** degrees */
  angle: number;
  /** offset from the middle of its place, in px */
  x: number;
  y: number;
}

const hash = (text: string) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** No hand stamps twice the same way. */
export function printOf(code: string): Print {
  const h = hash(code);
  return { angle: -15 + (h % 100) / 10, x: ((h >> 7) % 17) - 8, y: ((h >> 12) % 13) - 6 };
}

const INK = "#a81f16";

export function paintStamp(canvas: HTMLCanvasElement, words: { big: string; small: string; code: string }, code: string) {
  const w = (canvas.width = 560);
  const h = (canvas.height = 340);
  const g = canvas.getContext("2d");
  if (!g) return;
  let seed = (hash(code) % 2147483646) + 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.strokeStyle = g.fillStyle = INK;
  g.translate(w / 2, h / 2);
  g.lineWidth = 11;
  g.beginPath();
  g.ellipse(0, 0, 252, 144, 0, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 3.5;
  g.beginPath();
  g.ellipse(0, 0, 232, 124, 0, 0, Math.PI * 2);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const fit = (text: string, font: (size: number) => string, size: number, width: number) => {
    g.font = font(size);
    const real = g.measureText(text).width;
    if (real > width) g.font = font((size * width) / real);
  };
  fit(words.big, (s) => `${s}px Caprasimo, Georgia, serif`, 122, 360);
  g.fillText(words.big, 0, 30);
  fit(words.small, (s) => `700 ${s}px "Courier Prime", "Courier New", monospace`, 30, 340);
  g.fillText(words.small, 0, 68);
  g.font = '700 27px "Courier Prime", "Courier New", monospace';
  g.fillText(words.code, 0, 98);

  // ---------- what the rubber did not print ----------
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-out";
  // the hand leaned to one side
  const lean = random() * Math.PI * 2;
  const weak = g.createLinearGradient(w / 2 - Math.cos(lean) * 280, h / 2 - Math.sin(lean) * 170, w / 2 + Math.cos(lean) * 280, h / 2 + Math.sin(lean) * 170);
  weak.addColorStop(0, "rgb(0 0 0 / .5)");
  weak.addColorStop(0.45, "rgb(0 0 0 / .08)");
  weak.addColorStop(1, "rgb(0 0 0 / 0)");
  g.fillStyle = weak;
  g.fillRect(0, 0, w, h);
  // paper fibres and dry spots
  for (let i = 0; i < 2100; i++) {
    g.globalAlpha = 0.25 + random() * 0.7;
    g.fillStyle = "#000";
    const r = random() ** 6 * 4.4 + 0.4;
    g.beginPath();
    g.ellipse(random() * w, random() * h, r * (1 + random() * 1.6), r, random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.16 + random() * 0.3;
    g.lineWidth = 0.8 + random() * 2;
    g.beginPath();
    const [x, y] = [random() * w, random() * h];
    g.moveTo(x, y);
    g.lineTo(x + (random() - 0.5) * 190, y + (random() - 0.5) * 24);
    g.stroke();
  }
  // ---------- and where it bled ----------
  g.globalCompositeOperation = "source-over";
  g.fillStyle = INK;
  for (let i = 0; i < 44; i++) {
    const a = random() * Math.PI * 2;
    const far = 1 + (random() - 0.35) * 0.14;
    g.globalAlpha = 0.3 + random() * 0.5;
    g.beginPath();
    g.arc(w / 2 + Math.cos(a) * 254 * far, h / 2 + Math.sin(a) * 146 * far, 0.7 + random() * 2.2, 0, Math.PI * 2);
    g.fill();
  }
}
