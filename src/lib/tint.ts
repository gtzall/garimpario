// The page of a piece takes the colour of that piece. Text colour is chosen by
// measured WCAG contrast, never by guess.
export type RGB = [number, number, number];

const NIGHT: RGB = [38, 10, 28];
const PANEL: RGB = [246, 250, 252];
const MOONLIGHT: RGB = [189, 228, 244];

export function luminance([r, g, b]: RGB): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrast(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function toHsl([r, g, b]: RGB): RGB {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l];
  const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

const SECTORS = 24;

/**
 * Strongest colour in RGBA pixels: a hue histogram weighted by saturation and by
 * closeness to the centre, so the cloth under the piece does not win. Null when
 * the piece has no real colour of its own.
 */
export function dominantColor(data: Uint8ClampedArray, width: number): RGB | null {
  const height = data.length / 4 / width;
  const bins = Array.from({ length: SECTORS }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const px: RGB = [data[i], data[i + 1], data[i + 2]];
    const [h, s, l] = toHsl(px);
    const n = i / 4;
    const dx = ((n % width) / width - 0.5) * 2;
    const dy = (Math.floor(n / width) / height - 0.5) * 2;
    const near = Math.max(0.1, 1 - (dx * dx + dy * dy) / 1.6);
    total += near;
    if (s < 0.28 || l < 0.1 || l > 0.82) continue;
    // linen under warm light: pale yellow-orange; also unglazed clay, which would turn the page into kraft paper
    if (h > 22 && h < 50 && l > 0.35 && s < 0.75) continue;
    const bin = bins[Math.floor(h / (360 / SECTORS)) % SECTORS];
    const w = near * s;
    bin.w += w;
    bin.r += px[0] * w;
    bin.g += px[1] * w;
    bin.b += px[2] * w;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  if (!total || best.w / total < 0.04) return null;
  return [best.r, best.g, best.b].map((v) => Math.round(v / best.w)) as RGB;
}

const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;

/**
 * Ground and ink for a colour. The ground is nudged away from the ink until
 * 80% ink, the faintest text used in the pages, still reaches 4.5:1.
 */
export function tintFor(color: RGB | null): { ground: RGB; ink: RGB } {
  let ground = color ?? MOONLIGHT;
  const ink = contrast(ground, NIGHT) >= contrast(ground, PANEL) ? NIGHT : PANEL;
  const away = ink === NIGHT ? PANEL : NIGHT;
  for (let i = 0; i < 30 && contrast(mix(ground, ink, 0.8), ground) < 4.5; i++) ground = mix(ground, away, 0.06);
  return { ground, ink };
}
