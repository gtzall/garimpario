// Filó, drawn by hand as curves: a paper doll with joints. Everything here is
// pure and returns SVG markup, so the site, the tests and the character sheet
// share one drawing. Units: about 220 x 420, the floor is at y 412.
// She is always drawn turned to the right; `flip` mirrors the body, never the
// head. Light comes from the upper left.

export const C = {
  skin: "#a4613a", skinD: "#7f4327", skinL: "#bb774a", hair: "#2b1310", hairL: "#55291d", ink: "#210c0c", white: "#f8fafa",
  teal: "#1f7f86", yellow: "#f3c648", yellowD: "#c9971d", red: "#b3261a", blue: "#bde4f4", night: "#260a1c", cream: "#f6efe2", creamD: "#d6c9b2",
  denim: "#5b7390", denimD: "#3d526e", denimL: "#8fa6bf", denimF: "#4d647f", stitch: "#d9a866",
  leather: "#8a4721", leatherD: "#5f2d12", shoe: "#3a1524", coat: "#33415c", coatD: "#222c43",
};

export type Pt = [number, number] | [number, number, 1];
const f = (v: number) => Math.round(v * 10) / 10;
let prefix = "f";
let uid = 0;
const nextId = () => `${prefix}${uid++}`;

/** Smooth curve through points (Catmull-Rom). A third value of 1 makes a corner. */
export function smooth(pts: Pt[], closed = true, k = 1 / 6): string {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const p = b[2] ? [b[0] + (c[0] - b[0]) / 3, b[1] + (c[1] - b[1]) / 3] : [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k];
    const q = c[2] ? [c[0] - (c[0] - b[0]) / 3, c[1] - (c[1] - b[1]) / 3] : [c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k];
    d += `C${f(p[0])} ${f(p[1])} ${f(q[0])} ${f(q[1])} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (closed ? "Z" : "");
}
const P = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const L = (d: string, stroke: string, w: number, extra = "", cap = "round") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round" ${extra}/>`;
const G = (t: string, inner: string) => `<g transform="${t}">${inner}</g>`;
const at = (x: number, y: number, r: number, inner: string, s = 1) => G(`translate(${f(x)} ${f(y)}) rotate(${f(r)})${s === 1 ? "" : ` scale(${s})`}`, inner);
const stitches = (d: string, c: string, w = 1.5) => L(d, c, w, 'stroke-dasharray="3.6 2.8"', "butt");

/** A flat shape with a shadow side (the same shape moved towards the light on a darker one), the weave of its cloth and what is sewn on it. */
function solid(d: string, base: string, shade: string, dx = -6, dy = -2, inside = "", weave = "") {
  const id = nextId();
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${P(d, shade)}${P(d, base, `stroke="${base}" stroke-width="2" transform="translate(${dx} ${dy})"`)}${weave ? P(d, `url(#filo-${weave})`) : ""}${inside}</g>`;
}
/** Cloth has a thin dark rim, so a sleeve reads in front of its own shirt. */
const cloth = (d: string, base: string, shade: string, dx: number, dy: number, inside = "", weave = "") => P(d, shade, `stroke="${shade}" stroke-width="2" stroke-linejoin="round"`) + solid(d, base, shade, dx, dy, inside, weave);
/** One confident fold: a blade, thick in the middle. */
function fold(x0: number, y0: number, x1: number, y1: number, bend: number, w: number, c: string, extra = "") {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, m = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / m, ny = (x1 - x0) / m;
  return P(`M${f(x0)} ${f(y0)}Q${f(mx + nx * bend)} ${f(my + ny * bend)} ${f(x1)} ${f(y1)}Q${f(mx + nx * (bend + w))} ${f(my + ny * (bend + w))} ${f(x0)} ${f(y0)}Z`, c, extra);
}

type XY = readonly number[];
/** Two bones with a rounded joint and a width at each end. */
function limb(a: XY, j: XY, b: XY, wa: number, wj: number, wb: number, flat = false, round = 13) {
  const un = (p: XY, q: XY) => { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / m, (q[1] - p[1]) / m, m]; };
  const u = un(a, j), v = un(j, b), r = Math.min(round, u[2] * 0.7, v[2] * 0.7);
  const A = [j[0] - u[0] * r, j[1] - u[1] * r], B = [j[0] + v[0] * r, j[1] + v[1] * r];
  const line = [[a[0], a[1], u[0], u[1], 0], [(a[0] + A[0]) / 2, (a[1] + A[1]) / 2, u[0], u[1], 0.25]];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4, s = 1 - t, dx = s * u[0] + t * v[0], dy = s * u[1] + t * v[1], m = Math.hypot(dx, dy) || 1;
    line.push([s * s * A[0] + 2 * s * t * j[0] + t * t * B[0], s * s * A[1] + 2 * s * t * j[1] + t * t * B[1], dx / m, dy / m, 0.42 + t * 0.16]);
  }
  line.push([(b[0] + B[0]) / 2, (b[1] + B[1]) / 2, v[0], v[1], 0.75], [b[0], b[1], v[0], v[1], 1]);
  const up: Pt[] = [], dn: Pt[] = [];
  for (const [px, py, dx, dy, t] of line) {
    const w = (t < 0.5 ? wa + (wj - wa) * t * 2 : wj + (wb - wj) * (t - 0.5) * 2) / 2;
    const end = flat && t === 1;
    up.push(end ? [px - dy * w, py + dx * w, 1] : [px - dy * w, py + dx * w]);
    dn.push(end ? [px + dy * w, py - dx * w, 1] : [px + dy * w, py - dx * w]);
  }
  const cap: Pt = [a[0] - u[0] * wa * 0.44, a[1] - u[1] * wa * 0.44];
  return { d: smooth([cap, ...up, ...dn.reverse()]), a: Math.atan2(v[1], v[0]) };
}

// ---------- hands: the wrist is at 0,0, fingers towards +y, thumb on +x ----------

const hand = (fingers: Pt[], thumb: Pt[] | null, line = "") => solid(smooth(fingers), C.skin, C.skinD, -2.2, -0.8) + (thumb ? P(smooth(thumb), C.skin) : "") + (line ? L(line, C.skinD, 1.6) : "");
export const HANDS = {
  relaxed: () => hand([[-6, -5], [-8, 4], [-8, 12], [-5.5, 20], [-1, 24.5], [3.5, 23], [6, 16], [7, 7], [6, -5]], [[4, 0], [9.5, 4.5], [12.5, 10.5], [11.5, 15.5], [8, 14], [5.5, 9]], "M5.8 8.500C6.2 11 6 13.5 5.2 16M-3.4 14.500C-3.4 17.5 -3 20 -2 22M.8 14.500C1 17.5 .9 20 .8 22"),
  grip: () => hand([[-6, -5], [-10, 1], [-11, 8], [-8, 13.5], [0, 15], [8, 13], [10.5, 6], [9, -1], [6, -5]], [[-7, -1], [-12.5, 2], [-13, 8], [-8, 10.5], [-1, 9.5], [1, 6], [-3, 4.5]], "M2.5 8.500C5 9 7.5 8.5 9.5 7.2M1.5 11.800C4 12 6.4 11.4 8.4 10.2M3 4.800C5.6 5 8 4.500 9.800 3.600"),
  palm: () => hand([[-6, -5], [-8.5, 4], [-8, 13], [-6, 22], [-1, 26], [4.5, 23.5], [7.5, 14], [7.5, 4], [6, -5]], [[5, -1], [11.5, 1.5], [17, 7], [17.5, 12], [13, 12], [7, 9]], "M-2.5 15V23.500M2.2 14.500V23"),
  point: () => hand([[-6, -5], [-9, 2], [-9, 9], [-4, 13], [3, 13], [7, 8], [7.5, 1], [6, -5]], [[2, 6], [2.5, 14], [2.5, 24], [5.5, 28], [9, 25], [9, 14], [8, 4]]) + P(smooth([[-6, 2], [-9, 8], [-4, 11.5], [3, 10], [3, 6.5], [-2, 5]]), C.skin) + L("M-5 11C-2 11.8 1 11.3 3.2 10", C.skinD, 1.6),
  pinch: () => hand([[-6, -5], [-9.5, 2], [-10, 9], [-5, 13.5], [2, 13], [6.5, 9], [7, 2], [6, -5]], [[-7, 1], [-13, 7], [-14, 15], [-10.5, 18.5], [-7.5, 13], [-4, 8]]) + P(smooth([[-8, 6], [-12, 13], [-9.5, 20.5], [-5, 20], [-3.5, 13], [-2, 7]]), C.skin) + L("M-3.6 9.500C-4.6 12.5 -4.8 15.5 -5.3 18.5", C.skinD, 1.6),
};
export type HandName = keyof typeof HANDS;

// ---------- the head ----------

type Curl = [number, number, number?];
const curly = (pts: Curl[]) => {
  const turn = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : 0;
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length], r = f(Math.hypot(b[0] - a[0], b[1] - a[1]) * (a[2] ?? 0.62));
    d += `A${r} ${r} 0 0 ${turn} ${b[0]} ${b[1]}`;
  }
  return d + "Z";
};

type MouthName = keyof typeof MOUTH;
interface Mood { lid: number; low: number; pupil: number; gaze: [number, number]; brow: [[number, number], [number, number]]; mouth: MouthName }
export type MoodName = "indiferente" | "curiosa" | "aprova" | "contente" | "implicante" | "assustada" | "triste" | "dormindo" | "concentrada";
/** lid and low: how far the lids come; brow: [rise, slant] left and right. */
export const MOODS: Record<MoodName, Mood> = {
  indiferente: { lid: 0.36, low: 0, pupil: 1, gaze: [0.85, 0.05], brow: [[0, 0], [5, -7]], mouth: "flat" },
  curiosa: { lid: 0.05, low: 0, pupil: 1.12, gaze: [0.3, -0.35], brow: [[6, -6], [9, -10]], mouth: "small" },
  aprova: { lid: 0.26, low: 0.2, pupil: 1.05, gaze: [0.55, 0], brow: [[-1, 4], [11, -13]], mouth: "smirk" },
  contente: { lid: 0.12, low: 0.4, pupil: 1.1, gaze: [0, 0.05], brow: [[5, -4], [5, -4]], mouth: "gap" },
  implicante: { lid: 0.44, low: 0.3, pupil: 0.88, gaze: [0.9, 0.1], brow: [[-6, 14], [2, -2]], mouth: "skew" },
  assustada: { lid: 0, low: 0, pupil: 0.5, gaze: [0, 0], brow: [[12, -8], [12, -8]], mouth: "o" },
  triste: { lid: 0.3, low: 0.08, pupil: 1.12, gaze: [-0.3, 0.6], brow: [[3, -20], [3, -20]], mouth: "down" },
  dormindo: { lid: 1, low: 0, pupil: 1, gaze: [0, 0], brow: [[0, -4], [0, -4]], mouth: "sleep" },
  concentrada: { lid: 0.34, low: 0.12, pupil: 0.95, gaze: [0.1, 0.75], brow: [[-5, 15], [-5, 15]], mouth: "tongue" },
};
const MOUTH = {
  flat: L("M-5 0C-2 .8 3 .6 6 -.4", C.ink, 2.6), small: L("M-3 0C-1 .8 2 .8 4 0", C.ink, 2.6),
  smirk: L("M-6 1C-2 2.600 4 1.500 8 -3M8 -3C9 -3.600 9.600 -4.600 9.600 -5.600", C.ink, 2.6),
  gap: P("M-9 -2.500C-4 -1 5 -1 10 -2.500C9.500 5 5 8 .5 8C-4.500 8 -8.500 4.500 -9 -2.500Z", C.ink) + P("M-7.500 -1.700C-3 -.6 4 -.6 8.500 -1.700L7.800 1.800C4 2.700 -3 2.700 -6.800 1.800Z", C.white) + L("M.5 -1V2.500", C.ink, 1.8) + P("M-3.500 6.200C-1.500 4.500 3 4.500 5 6C3 8.300 -1.500 8.300 -3.500 6.200Z", "#c4554a"),
  skew: L("M-6 -1.500C-3 1.500 2 -1.800 7 .8", C.ink, 2.6), o: P("M0 -4C3.500 -4 4.600 -1 4.500 2C4.300 5.500 2.500 7 0 7C-2.500 7 -4.300 5.500 -4.500 2C-4.600 -1 -3.500 -4 0 -4Z", C.ink),
  down: L("M-6 2.500C-3 -1.200 3 -1.200 6.500 2", C.ink, 2.6), sleep: L("M-3.500 0C-1.500 1.600 2 1.600 4 0", C.ink, 2.4),
  tongue: L("M-5 0C-2 .6 3 .6 6 0", C.ink, 2.6) + P("M1.500 .5C1.500 5 6.500 5 6.500 .3Z", "#c4554a"),
};

const CLOUD: Curl[] = [[-50, -40], [-63, -29, 0.56], [-72, -13, 0.6], [-71, 3, 0.7], [-80, 19, 0.56], [-76, 38, 0.6], [-66, 50, 0.56], [-49, 61, 0.58], [-36, 57, 0.8], [-14, 62, 0.6], [10, 58, 0.6], [30, 64, 0.58], [47, 56, 0.6], [62, 47, 0.58], [66, 30, 0.66], [74, 16, 0.56], [69, -2, 0.62], [71, -17, 0.6], [60, -31, 0.58], [50, -40]];
const CROWN: Curl[] = [[-46, -33], [-58, -44, 0.56], [-57, -62, 0.56], [-49, -71, 0.64], [-41, -88, 0.56], [-24, -92, 0.62], [-10, -105, 0.56], [10, -101, 0.56], [19, -94, 0.7], [37, -93, 0.56], [45, -80, 0.62], [60, -70, 0.56], [61, -51, 0.56], [52, -42, 0.66], [46, -31, 0.6], [0, -26]];
const SHINE = ["M-52 -50C-51 -62 -41 -68 -33 -63M-44 -55C-42 -60 -38 -61 -35 -59", "M-27 -70C-28 -82 -16 -90 -6 -83M-19 -72C-18 -78 -13 -81 -9 -79", "M8 -74C6 -87 20 -93 29 -84M15 -75C15 -81 20 -84 24 -81", "M38 -57C37 -68 48 -71 54 -62M44 -55C44 -60 47 -62 50 -59", "M-70 8C-72 -2 -63 -8 -56 -3M-64 8C-64 3 -61 1 -58 3", "M-73 32C-74 23 -66 17 -59 22M-66 33C-66 28 -63 27 -61 28", "M-55 49C-50 55 -42 55 -38 49M-51 43C-48 46 -45 46 -43 44", "M67 11C67 2 59 -3 53 2M61 12C61 8 58 6 56 8", "M66 34C61 42 53 42 50 36M60 31C58 35 55 35 53 33", "M40 53C34 57 28 55 26 50", "M-60 -22C-60 -29 -53 -32 -49 -28", "M63 -18C62 -25 56 -28 52 -24"];

/** The hair behind neck and shoulders: that, and not the shape, is what keeps it from being a beard. */
const hairBack = () => P(curly(CLOUD), C.hair) + P(curly(CROWN), C.hair) + SHINE.map((d) => L(d, C.hairL, 2.8)).join("") + L("M-46 -80C-56 -86 -64 -79 -60 -72C-56 -67 -50 -72 -54 -76", C.hair, 4.4) + L("M62 46C73 46 77 56 70 60C64 62 62 55 67 54", C.hair, 4.4);

const SKULL = smooth([[0, -44], [26, -38], [40, -16], [41, 6], [35, 25], [19, 39], [0, 43.5], [-19, 39], [-35, 25], [-41, 6], [-40, -16], [-26, -38]]);
const BAND = smooth([[-47, -14], [-40, -31], [-22, -41], [0, -44], [22, -41], [40, -31], [47, -14, 1], [41, -8], [34, -19], [19, -28], [0, -30.5], [-19, -28], [-34, -19], [-41, -8]]);

export interface Face { mood?: MoodName; gaze?: [number, number]; glasses?: boolean; /** 0 open to 1 shut, on top of the mood */ blink?: number }
function face({ mood = "indiferente", gaze, glasses = false, blink = 0 }: Face) {
  const m = MOODS[mood], id = nextId(), [gx, gy] = gaze ?? m.gaze, lid = Math.max(m.lid, blink);
  const ear = (s: number) => P(smooth([[s * 39, -2], [s * 47, -4], [s * 49, 6], [s * 44, 15], [s * 38, 12]]), C.skin) + L(`M${s * 42} 2C${s * 45} 3 ${s * 45} 8 ${s * 42} 10`, C.skinD, 1.8);
  let o = ear(1) + ear(-1) + P(SKULL, C.skin) + `<clipPath id="${id}s"><path d="${SKULL}"/></clipPath><g clip-path="url(#${id}s)">${P("M-44 -50C-30 -20 -36 20 -14 46L-50 50Z", C.skinD, 'opacity=".28"')}${P("M-50 -50H50V-19C20 -30 -20 -30 -50 -19Z", C.skinD, 'opacity=".5"')}</g>`;
  const eye = (s: number) => {
    const cx = s * 17.6, cy = 5, rx = 15, ry = 16.8, e = `${id}${s > 0 ? "r" : "l"}`;
    const shape = smooth([[cx - rx, cy + 1], [cx - rx * 0.72, cy - ry * 0.78], [cx, cy - ry], [cx + rx * 0.74, cy - ry * 0.76], [cx + rx, cy + 1], [cx + rx * 0.7, cy + ry * 0.78], [cx, cy + ry], [cx - rx * 0.7, cy + ry * 0.78]]);
    if (lid >= 0.99) return P(shape, C.skinL) + L(`M${cx - rx * 0.95} ${cy + 5}Q${cx} ${cy + 14} ${cx + rx * 0.95} ${cy + 5}`, C.ink, 3.4) + L(`M${cx + s * rx * 0.8} ${cy + 8}l${s * 4} 3.500M${cx + s * rx * 0.4} ${cy + 10.5}l${s * 2.4} 4`, C.ink, 2.2);
    const lidY = cy - ry + lid * ry * 2, lowY = cy + ry - m.low * ry * 0.95, px = cx + gx * rx * 0.5, py = cy + gy * ry * 0.42 + m.lid * 2;
    const half = rx * Math.sqrt(Math.max(0.08, 1 - Math.min(1, Math.max(-1, (lidY - cy) / ry)) ** 2)) + 0.8, wide = lid < 0.1;
    return `<clipPath id="${e}"><path d="${shape}"/></clipPath>${P(shape, C.white)}<g clip-path="url(#${e})"><g transform="translate(${f(px)} ${f(py)}) scale(${m.pupil})"><circle r="8.600" fill="${C.ink}"/><circle cx="-2.800" cy="-3.200" r="2.500" fill="${C.white}"/><circle cx="3" cy="3" r="1.100" fill="${C.white}" opacity=".7"/></g>`
      + P(`M${cx - 30} ${cy - 40}H${cx + 30}V${f(lidY)}Q${cx} ${f(lidY - 3.5 + lid * 2)} ${cx - 30} ${f(lidY)}Z`, C.skinL)
      + (m.low ? P(`M${cx - 30} ${cy + 40}H${cx + 30}V${f(lowY + 5)}Q${cx} ${f(lowY - 5)} ${cx - 30} ${f(lowY + 5)}Z`, C.skinL) + L(`M${cx - 18} ${f(lowY + 2.2)}Q${cx} ${f(lowY - 3)} ${cx + 18} ${f(lowY + 2.2)}`, C.skinD, 2) : "") + "</g>"
      + L(`M${f(cx - s * half)} ${f(lidY + (wide ? 5 : 0.5))}Q${cx} ${f(lidY - 3.5 + lid * 2)} ${f(cx + s * half)} ${f(lidY + (wide ? 4 : 0))}l${s * 4.5} -3.600`, C.ink, 3.6);
  };
  o += eye(1) + eye(-1);
  const brow = (s: number, [rise, slant]: [number, number]) => G(`translate(${s * 18.5} ${f(-18.5 - rise)}) rotate(${f(slant * s)}) scale(${s} 1)`, P("M-12.500 2.600C-12 -1.800 -7 -5.200 0 -5.400C7 -5.400 12.500 -2.500 15 2.500C10.500 .6 6 .4 1 1.200C-4 2 -8 4.600 -11 5.200C-12.200 5.300 -12.700 4 -12.500 2.600Z", C.ink));
  o += brow(-1, m.brow[0]) + brow(1, m.brow[1]);
  o += P("M-6.500 21.500C-7.500 17.500 -3 17.500 0 15C3 17.500 7.500 17.500 6.500 21.500C5 24 2 23 0 23.500C-2 23 -5 24 -6.500 21.500Z", C.skinD);
  for (const [x, y, q] of [[-29, 23, 1.5], [-24, 27, 1.2], [-31, 28.5, 1.1], [27, 24, 1.4], [31.5, 27, 1.1], [24, 28.5, 1.2]]) o += `<circle cx="${x}" cy="${y}" r="${q}" fill="${C.skinD}"/>`;
  o += G("translate(1 32.500)", MOUTH[m.mouth]);
  // temples, the scarf over them, its knot, and the curl that never stays
  o += P(curly([[-46, -26], [-52, -10], [-47, 6], [-38, 2], [-35, -12], [-32, -26]]), C.hair) + P(curly([[32, -26], [36, -12], [39, 3], [48, 5], [52, -10], [45, -26]]), C.hair);
  o += P(BAND, "url(#filo-floral)") + L(smooth([[-44, -20], [-32, -32], [-12, -38], [12, -38], [32, -32], [43, -22]], false), C.ink, 1.4, 'opacity=".28"');
  o += G("translate(-19 -41) rotate(-12)", P("M-2 2C-12 -4 -24 -10 -30 -24C-20 -26 -8 -18 0 -4Z", "url(#filo-floral)") + P("M2 0C4 -12 14 -24 27 -27C28 -16 18 -4 5 4Z", "url(#filo-floral)") + L("M-4 -1C-12 -6 -19 -12 -24 -19M5 -2C10 -9 16 -16 22 -21", C.ink, 1.5, 'opacity=".3"') + P(smooth([[-8, -3], [0, -8], [9, -4], [9, 5], [0, 9], [-8, 5]]), "url(#filo-floral)") + L("M-3 -4C0 -2 0 3 -2 6M4 -4C3 -1 4 3 6 5", C.ink, 1.5, 'opacity=".35"'));
  o += L("M-33 -20C-39 -15 -40 -5 -35 -2C-30 0 -29 -7 -34 -7", C.hair, 3.8);
  o += L("M-41 17a6 6.500 0 1 0 .1 0", C.yellow, 2.4) + L("M42 17a6 6.500 0 1 0 .1 0", C.yellow, 2.4);
  if (glasses) o += G("translate(0 -35) rotate(-3)", P("M-32 -8C-20 -13 -8 -12 -4 -8C-3 2 -8 12 -18 12C-28 12 -33 2 -32 -8Z", "#6b3413") + P("M32 -8C20 -13 8 -12 4 -8C3 2 8 12 18 12C28 12 33 2 32 -8Z", "#6b3413") + P("M-28 -6C-22 -9 -14 -9 -10 -8L-22 8C-27 4 -29 -1 -28 -6Z", "#c9803c", 'opacity=".6"') + L("M-32 -8C-20 -13 -8 -12 -4 -8C-3 2 -8 12 -18 12C-28 12 -33 2 -32 -8ZM32 -8C20 -13 8 -12 4 -8C3 2 8 12 18 12C28 12 33 2 32 -8ZM-5 -6Q0 -10 5 -6", C.yellow, 2.4));
  return o;
}

// ---------- clothes: pieces of this shop, worn oversized ----------

export type TopName = "henley" | "shirt" | "polo" | "tee" | "blouse";
interface Top { c: string; d: string; sleeve: "long" | "short" | "wide"; neck: "henley" | "shirt" | "polo" | "crew" | "vee"; weave: "knit" | "twill" | "pique" | "linen"; hem: number }
export const TOPS: Record<TopName, Top> = {
  henley: { c: "#1b9c64", d: "#0f744a", sleeve: "long", neck: "henley", weave: "knit", hem: 0 },
  shirt: { c: "#d8222b", d: "#a5131d", sleeve: "long", neck: "shirt", weave: "twill", hem: 6 },
  polo: { c: "#7a3569", d: "#582149", sleeve: "short", neck: "polo", weave: "pique", hem: -3 },
  tee: { c: "#f0811f", d: "#c25a0a", sleeve: "short", neck: "crew", weave: "knit", hem: -1 },
  blouse: { c: "#dba019", d: "#b07c0c", sleeve: "wide", neck: "vee", weave: "linen", hem: 1 },
};
/** Which photographed piece each drawing was made from. */
export const WEARS: Record<string, TopName | "jeans"> = { "camisa-verde": "henley", "camisa-vermelha": "shirt", "polo-roxa": "polo", "camiseta-laranja": "tee", "blusa-mostarda": "blouse", "calca-jeans": "jeans" };

const TAPE = (d: string) => L(d, C.ink, 9.5, 'opacity=".2" transform="translate(2.500 2)"', "butt") + L(d, C.yellow, 8.6, "", "butt") + L(d, C.ink, 3.6, 'stroke-dasharray="1.2 4.8" transform="translate(-2.3 0)"', "butt") + L(d, C.ink, 6.4, 'stroke-dasharray="1.4 28.6" stroke-dashoffset="-4.8" transform="translate(-1 0)"', "butt");

/** A chunky trainer pointing to +x, its sole 23 below the ankle. */
const shoe = (x: number, y: number, r: number, s: number, k: number) => G(`translate(${f(x)} ${f(y)}) rotate(${f(r)}) scale(${f(s * k * 100) / 100} ${k})`,
  solid(smooth([[-21, 14, 1], [-23, 2], [-19, -14], [-4, -17], [9, -12], [23, -3], [37, 0], [47, 6], [49, 14, 1]]), C.shoe, C.ink, -3, -3, stitches("M-18 -3C-8 -1 -1 5 5 13", "#7c4257", 1.2))
  + P(smooth([[30, 14, 1], [30, 3], [37, 0.5], [46, 5.5], [49, 14, 1]]), C.cream) + L("M30 3C28 7 28 11 29 14", C.ink, 1.8) + stitches("M33.500 3.500C32 7 32 10 32.500 13", C.creamD, 1.2)
  + L("M9 -10L16 -3M15 -7L22 0M21 -4L27 2", C.yellow, 2.8) + P("M-17 -4C-8 -2 -2 4 3 13H-5C-8 6 -12 1 -18 0Z", C.red)
  + solid(smooth([[-25, 12, 1], [50, 12, 1], [53, 18], [49, 23.5], [10, 24], [-22, 23.5], [-27, 18]]), C.cream, "#d3c7b2", 0, -4) + L("M-24 17.500H51", "#b7a98f", 1.6));

/** One trouser leg with its shoe. The hem belongs to the shin: it stacks, breaks over the shoe and drags at the heel. */
function leg(h: XY, k: XY, a: XY, s: number, foot: number, near: boolean) {
  const un = (p: XY, q: XY) => { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / m, (q[1] - p[1]) / m]; };
  const z = near ? 1.1 : 0.94;
  const u = un(h, k), v = un(k, a), n = [u[1], -u[0]], m = [v[1], -v[0]], t = un([0, 0], [u[0] + v[0], u[1] + v[1]]), q = [t[1], -t[0]];
  const put = (o: XY, right: number, down: number, N: number[], D: number[], c?: boolean): Pt => { const x = o[0] + N[0] * right * z + D[0] * down, y = o[1] + N[1] * right * z + D[1] * down; return c ? [x, y, 1] : [x, y]; };
  const H = (r: number, d: number, c?: boolean) => put(a, r, d, m, v, c);
  const right = [H(24, -46), H(30, -34), H(26, -24), H(s > 0 ? 29 : 34, -11), H(s > 0 ? 23 : 32, s > 0 ? 1 : 19, true)];
  const left = [H(s > 0 ? -32 : -23, s > 0 ? 19 : 1, true), H(s > 0 ? -34 : -29, -11), H(-26, -24), H(-30, -34), H(-24, -46)];
  const bottom = s > 0 ? [H(6, 8), H(-14, 19)] : [H(14, 19), H(-6, 8)];
  const d = smooth([put(h, 25, -6, n, u), put(h, 27, 22, n, u), put(k, 25, -14, q, t), put(k, 24, 8, q, t), ...right, ...bottom, ...left, put(k, -24, 8, q, t), put(k, -25, -14, q, t), put(h, -27, 22, n, u), put(h, -25, -6, n, u)]);
  const B = (p0: Pt, p1: Pt, bend: number, w: number) => fold(p0[0], p0[1], p1[0], p1[1], bend, w, C.denimD);
  const xy = (p: Pt) => `${f(p[0])} ${f(p[1])}`;
  const seam = smooth([put(h, -19, 0, n, u), put(k, -18, -10, q, t), put(k, -18, 10, q, t), H(-20, -40), H(-23, 6)], false);
  let inside = "";
  // worn pale over the thigh and the knee, as on the real pair
  if (near) inside += `<ellipse cx="${f(k[0] + 3)}" cy="${f(k[1] - 22)}" rx="11" ry="30" fill="${C.denimL}" opacity=".3" transform="rotate(${f((Math.atan2(-u[0], u[1]) * 180) / Math.PI)} ${f(k[0])} ${f(k[1])})"/>` + L(seam, C.denimD, 1.8) + stitches(seam, C.stitch, 1.2);
  // the knee is one fold; at the hem the cloth has nowhere to go
  inside += B(put(k, 24 * -s, -6, q, t), put(k, 12 * s, 9, q, t), 5 * s, 9 * s) + B(H(30, -33), H(-12, -23), 5, 8) + B(H(-32, -16), H(12, -7), -5, -8);
  // the turned hem: its edge, its stitching
  const hem = (up: number) => `M${xy(H(-32 * s, 19 - up))}Q${xy(H(0, 14 - up))} ${xy(H(24 * s, 1 - up))}`;
  inside += L(hem(1), C.denimL, 2.4, 'opacity=".8"') + stitches(hem(8), C.stitch, 1.3);
  return shoe(a[0], a[1], foot, s, near ? 1.06 : 0.93) + cloth(d, near ? C.denim : C.denimF, C.denimD, -7, -1, inside, "denim");
}

// ---------- what she holds ----------

export const hanger = (c = C.cream) => L("M0 0C0 -8 8 -9 8 -16C8 -24 -6 -25 -6 -15", c, 3.4) + L("M0 0L-34 17Q-38 21 -32 21H32Q38 21 34 17Z", c, 4.6);
/** A top of the shop, flat on its hanger or in the air. */
export function flatTop(name: TopName) {
  const T = TOPS[name], long = T.sleeve === "long";
  const body = smooth(long ? [[-13, 5, 1], [-30, 11], [-44, 34], [-58, 84, 1], [-42, 89, 1], [-31, 52, 1], [-31, 98, 1], [0, 102], [31, 98, 1], [31, 52, 1], [42, 89, 1], [58, 84, 1], [44, 34], [30, 11], [13, 5, 1], [0, 14]] : [[-13, 5, 1], [-30, 11], [-52, 34, 1], [-37, 48, 1], [-28, 40, 1], [-30, 96, 1], [0, 100], [30, 96, 1], [28, 40, 1], [37, 48, 1], [52, 34, 1], [30, 11], [13, 5, 1], [0, 14]]);
  const front = T.neck === "crew" ? "" : T.neck === "vee" ? L("M-12 6L0 32L12 6", T.d, 3) : L(T.neck === "shirt" ? "M0 18V98" : "M0 18V46", T.d, 2) + [26, 37, ...(T.neck === "shirt" ? [52, 67, 82] : [])].map((y) => `<circle cy="${y}" r="2.300" fill="${C.cream}"/>`).join("");
  return cloth(body, T.c, T.d, -6, -2, fold(-22, 52, -4, 84, 4, 7, T.d) + fold(21, 58, 8, 90, -4, -6, T.d) + stitches("M-29 91Q0 96 29 91", T.d, 1.4), T.weave) + L("M-13 5Q0 24 13 5", T.d, 3.4) + front;
}
const phone = () => solid(smooth([[-13, -27], [13, -27], [14.5, -24], [14.5, 24], [13, 27], [-13, 27], [-14.5, 24], [-14.5, -24]]), C.night, C.ink, -2, -1) + L("M-13.500 -24V24", "#6b3f58", 1.4) + `<circle cx="-7.500" cy="-19.500" r="3.600" fill="${C.blue}"/><circle cx="-7.500" cy="-19.500" r="1.600" fill="${C.night}"/>` + P("M4 -21h5v3h-5Z", C.yellow);
const stamp = () => solid(smooth([[-6, -30], [0, -36], [6, -30], [5, -10], [8, 0], [-8, 0], [-5, -10]]), "#a5602f", "#6c3714", -3, 0) + solid("M-19 -2H19L21 10H-21Z", C.night, C.ink, -3, 0) + P("M-20 10H20V14H-20Z", C.red);
const tote = (peek: string) => G("translate(-4 -40)", peek) + solid(smooth([[-33, -34, 1], [33, -34, 1], [39, 8], [37, 44, 1], [0, 48], [-37, 44, 1], [-39, 8]]), C.cream, C.creamD, -6, -2, fold(-34, 12, -8, 38, 4, 7, C.creamD) + stitches("M-32 -28H32", "#b9a98c", 1.4), "linen") + `<text y="12" text-anchor="middle" font-family="Caprasimo" font-size="11.500" fill="${C.night}">garimpário</text>`;
const peeking = (top: TopName) => P(smooth([[-22, 14], [-18, -10], [0, -17], [16, -8], [24, 14]]), TOPS[top].c, `stroke="${TOPS[top].d}" stroke-width="2"`) + L("M-8 -13Q0 -2 8 -12", TOPS[top].d, 2.6);
const folded = (top: TopName) => solid(smooth([[-25, -11, 1], [25, -11, 1], [27, 12, 1], [-27, 12, 1]]), TOPS[top].c, TOPS[top].d, -3, -3, "", TOPS[top].weave) + L("M-25 1Q0 4 25 1", TOPS[top].d, 2.2) + L("M-7 -11Q0 -3 7 -11", TOPS[top].d, 2.6);
const sock = () => solid(smooth([[-9, -26, 1], [9, -26, 1], [9, 0], [22, 9], [23, 20], [10, 24], [-6, 16], [-10, 4]]), C.yellow, C.yellowD, -3, -1, L("M-9 -20H9M-9 -15H9", C.teal, 2.4)) + P(smooth([[-8, 8], [-2, 16], [7, 18], [3, 9], [-2, 4]]), C.red) + stitches("M-8 8L-2 16L7 18L3 9L-2 4Z", C.cream, 1.3);
const needle = () => L("M0 0L18 -18", "#e8eef0", 2.6) + L("M18 -18C34 -30 10 -44 26 -56", C.red, 1.8);
export type Prop = "hanger" | "shirt" | "phone" | "stamp" | "tote" | "folded" | "sock" | "needle";
const prop = (p: Prop, top: TopName) => p === "hanger" ? G("translate(0 26)", hanger()) : p === "shirt" ? G("translate(0 25)", hanger() + flatTop(top) + L("M0 0L-13 6M0 0L13 6", C.cream, 4.6)) : p === "phone" ? phone() : p === "stamp" ? G("translate(0 24)", stamp()) : p === "tote" ? tote(peeking(top)) : p === "folded" ? folded(top) : p === "sock" ? sock() : needle();

// ---------- the figure ----------

/** shoulder, elbow, wrist; r turns the hand, hold is what is in it and how it is turned */
export interface Arm { p: [XY, XY, XY]; hand: HandName; r?: number; hold?: { what: Prop; top?: TopName; r: number; x?: number; y?: number }; /** in front of the body and the face */ front?: boolean }
export interface Leg { h?: XY; k: XY; a: XY; toe?: 1 | -1; r?: number }
export interface Pose {
  neck: XY;
  head: XY;
  tilt: number;
  /** hip: x, y and how far it leans */
  hip: XY;
  near: Arm;
  far: Arm;
  nearLeg: Leg;
  farLeg: Leg;
  face?: Face;
  sit?: boolean;
  flip?: boolean;
}
export interface Look { top: TopName; glasses?: boolean; satchel?: boolean; tape?: boolean }

const HEAD = 1.18;
const deg = (r: number) => (r * 180) / Math.PI;
const mix = (a: XY, b: XY, k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

function sleeveOf(T: Top, A: Arm, near: boolean) {
  const [s, e, w] = A.p, z = near ? 1.1 : 0.88, from: XY = [s[0] + (near ? 6 : -5), s[1] + 6];
  const end = T.sleeve === "long" ? mix(e, w, 0.8) : T.sleeve === "wide" ? mix(e, w, 0.36) : mix(s, e, 1.02);
  const l = T.sleeve === "long" ? limb(from, e, mix(e, w, 0.74), 29 * z, 41 * z, 31 * z, true, 16) : T.sleeve === "wide" ? limb(from, e, end, 29 * z, 37 * z, 36 * z, true, 14) : limb(from, mix(s, e, 0.5), end, 30 * z, 36 * z, 35 * z, true);
  return { ...l, end, z };
}

function arm(T: Top, A: Arm, near: boolean) {
  const [s, e, w] = A.p, { d, a, end, z } = sleeveOf(T, A, near), side = near ? -1 : 1;
  const skin = limb([s[0] - side * 6, s[1] + 9], e, w, 15 * z, 14 * z, 11.5 * z);
  const h = at(w[0], w[1], A.r ?? deg(skin.a) - 90, HANDS[A.hand](), 1.12 * z);
  const held = A.hold ? at(w[0] + (A.hold.x ?? 0), w[1] + (A.hold.y ?? 0), A.hold.r, prop(A.hold.what, A.hold.top ?? "tee")) : "";
  const u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], turn = deg(a) - 90;
  const across = (k: number, back: number): XY => [end[0] + n[0] * k * z - u[0] * back, end[1] + n[1] * k * z - u[1] * back];
  let inside = "";
  if (T.sleeve !== "short") inside += fold(e[0] + n[0] * 18 * side, e[1] + n[1] * 18 * side, e[0] - n[0] * 9 * side, e[1] - n[1] * 9 * side - 4, 4 * side, 6 * side, T.d) + fold(e[0] + n[0] * 16 * side - u[0] * 13, e[1] + n[1] * 16 * side - u[1] * 13, e[0] - n[0] * 2 * side - u[0] * 11, e[1] - n[1] * 2 * side - u[1] * 11, 3 * side, 4 * side, T.d);
  if (T.sleeve === "long") { const p = across(13, 16), q = across(-7, 18); inside += fold(p[0], p[1], q[0], q[1], 4, 4.5, T.d); }
  // the seam that sets the sleeve in, with its row of stitches
  const top = mix(s, e, 0.16);
  inside += stitches(`M${f(top[0] - 15 * z)} ${f(top[1] + 4)}Q${f(top[0])} ${f(top[1] + 12)} ${f(top[0] + 15 * z)} ${f(top[1])}`, T.d, 1.3);
  // the opening is a ring: its far wall is seen inside, behind the wrist
  const wide = (T.sleeve === "long" ? 12 : 17.5) * z;
  const ring = `<ellipse rx="${f(wide)}" ry="${f(T.sleeve === "long" ? 4.4 : 6.4)}" cy="${T.sleeve === "long" ? 3 : 0}" fill="${T.d}"/><ellipse rx="${f(wide - 2.6)}" ry="${f(T.sleeve === "long" ? 2.8 : 4.4)}" cy="${T.sleeve === "long" ? 3.4 : 0.6}" fill="${C.ink}" opacity=".45"/>`;
  const cuff = T.sleeve === "long" ? solid(smooth([[-wide, -11, 1], [0, -8], [wide, -11, 1], [wide + 0.6, 3, 1], [0, 6.4], [-wide - 0.6, 3, 1]]), T.c, T.d, -3, -1, T.weave === "knit" ? L("M-8 -9V6M-4 -8V7M0 -8V7M4 -8V7M8 -9V6", T.d, 1.4) : stitches(`M${-wide} -6Q0 -3 ${wide} -6M${-wide} 1Q0 4 ${wide} 1`, T.d, 1.2) + `<circle cx="5" cy="-1" r="2" fill="${C.cream}"/>`, T.weave) + L(`M${f(-wide)} -11Q0 -8 ${f(wide)} -11`, T.d, 2) : stitches(`M${f(-wide)} -6Q0 -1 ${f(wide)} -6`, T.d, 1.3) + L(`M${f(-wide)} 0Q0 6 ${f(wide)} 0`, T.d, 2.2);
  return at(end[0], end[1], turn, ring) + (A.hold?.what === "phone" || A.hold?.what === "stamp" ? "" : held) + solid(skin.d, C.skin, C.skinD, -3, -1) + (A.hold?.what === "phone" || A.hold?.what === "stamp" ? held : "") + h + cloth(d, T.c, T.d, -5, -2, inside, T.weave) + at(end[0], end[1], turn, cuff);
}

function torso(T: Top, p: Pose) {
  const [nx, ny] = p.neck, [hx, hy, ht = 0] = p.hip, H = hy + 3 + T.hem, [lx, ly] = p.near.p[0], [rx, ry] = p.far.p[0], mx = (nx + hx) / 2, vee = T.neck === "vee";
  const body = smooth([[nx - 18, ny + 4, 1], [(nx + lx) / 2 - 5, (ny + ly) / 2 - 3], [lx - 5, ly + 2], [lx - 10, ly + 20], [mx - 44, (ly + H) / 2 + 2], [hx - 47, H - 16 - ht], [hx - 43, H + 3 - ht, 1], [hx - 16, H + 11 - ht * 0.4], [hx + 14, H + 9 + ht * 0.4], [hx + 37, H - 3 + ht, 1], [hx + 43, H - 17 + ht], [mx + 41, (ry + H) / 2 + 4], [rx + 13, ry + 22], [rx + 7, ry + 3], [(nx + rx) / 2 + 4, (ny + ry) / 2 - 1], [nx + 16, ny + 5, 1], ...(vee ? ([[nx + 5, ny + 38, 1]] as Pt[]) : ([[nx + 11, ny + 14], [nx + 3, ny + 17], [nx - 9, ny + 13]] as Pt[]))]);
  // the middle of the front is past the middle of the drawing: she is turned
  const mid = (k: number): [number, number] => { const a = [nx + 5, ny + 17], b = [mx + 22, (ny + H) / 2], c = [hx + 15, H + 8], s = 1 - k; return [s * s * a[0] + 2 * s * k * b[0] + k * k * c[0], s * s * a[1] + 2 * s * k * b[1] + k * k * c[1]]; };
  const line = (from: number, to: number, dx = 0) => smooth([0, 0.25, 0.5, 0.75, 1].map((i) => { const q = mid(from + (to - from) * i); return [q[0] + dx, q[1]] as Pt; }), false);
  const btn = (k: number) => { const [x, y] = mid(k); return `<ellipse cx="${f(x + 0.8)}" cy="${f(y + 0.9)}" rx="2.700" ry="3" fill="${T.d}"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="2.700" ry="3" fill="${C.cream}"/><path d="M${f(x - 0.8)} ${f(y - 0.8)}l1.600 1.600" stroke="${T.d}" stroke-width=".8"/>`; };
  let inside = fold(mx - 38, (ly + H) / 2 + 2, mx - 4, H - 17, 5, 8, T.d) + fold(mx + 36, (ry + H) / 2 + 10, mx + 18, H - 8, -4, -6, T.d) + fold(lx + 9, ly + 24, lx + 30, ly + 35, 3, 5, T.d, 'opacity=".7"');
  // the hem is turned up and sewn twice
  const hem = (up: number) => `M${f(hx - 46)} ${f(H + 3 - up - ht)}Q${f(hx - 2)} ${f(H + 18 - up)} ${f(hx + 42)} ${f(H - 3 - up + ht)}`;
  inside += L(hem(0), T.d, 2.6) + stitches(hem(8), T.d, 1.4) + stitches(hem(11.5), T.d, 1.1);
  const small = T.neck === "henley" || T.neck === "polo";
  if (small) inside += P(`${line(0, 0.42, -5)}L${mid(0.42)[0] + 5} ${mid(0.42)[1]}L${f(mid(0)[0] + 5)} ${f(mid(0)[1])}Z`, T.d, 'opacity=".28"') + L(line(0, 0.42, -5), T.d, 1.6) + stitches(line(0, 0.42, 5), T.d, 1.2) + L(`M${f(mid(0.42)[0] - 6)} ${f(mid(0.42)[1])}h12`, T.d, 2.2);
  if (T.neck === "shirt") inside += L(line(0, 1, -6), T.d, 2) + stitches(line(0, 1, -2.5), T.d, 1.1) + stitches(line(0, 1, 7), T.d, 1.1) + at(mx + 24, ly + 22, 4, P("M-2 0H15V14L6.500 19L-2 14Z", T.d, 'opacity=".22"') + stitches("M-.500 4H13.500M0 1V13L6.500 17L13 13V1", T.d, 1.2) + L("M-2 0H15", T.d, 2)) + fold(hx - 34, H - 4, hx - 22, H + 14, 2, 3, T.d);
  if (vee) inside += stitches(line(0.2, 1), T.d, 1.2);
  const shade = P(`M${nx - 34} ${ny - 6}H${nx + 40}C${nx + 40} ${ny + 22} ${nx + 18} ${ny + 34} ${nx + 4} ${ny + 34}C${nx - 14} ${ny + 34} ${nx - 34} ${ny + 18} ${nx - 34} ${ny - 6}Z`, C.ink, 'opacity=".17"');
  const armShade = P(sleeveOf(T, p.near, true).d, C.ink, 'opacity=".2" transform="translate(8 6)"');
  let o = vee ? P(`M${nx - 20} ${ny + 2}L${nx + 5} ${ny + 46}L${nx + 18} ${ny + 2}Z`, C.skin) + P(`M${nx - 10} ${ny}C${nx - 2} ${ny + 18} ${nx + 12} ${ny + 16} ${nx + 18} ${ny + 2}Z`, C.skinD) : "";
  // the back of the collar, seen behind the neck
  const behind = P(`M${nx - 18} ${ny + 5}C${nx - 14} ${ny - 5} ${nx + 12} ${ny - 5} ${nx + 16} ${ny + 5}L${nx + 10} ${ny + 14}H${nx - 10}Z`, T.d);
  o += cloth(body, T.c, T.d, -7, -2, inside + shade + armShade, T.weave);
  if (T.neck === "henley" || T.neck === "crew") o += solid(smooth([[nx - 19, ny + 2, 1], [nx - 8, ny + 11.5], [nx + 3, ny + 14], [nx + 11, ny + 11], [nx + 17, ny + 2, 1], [nx + 17, ny + 10], [nx + 4, ny + 22], [nx - 18, ny + 11]]), T.c, T.d, -2, -2, L(`M${nx - 14} ${ny + 6}l-2 7M${nx - 9} ${ny + 9}l-2 8M${nx - 3} ${ny + 11}l-1 9M${nx + 3} ${ny + 12}v9M${nx + 8} ${ny + 11}l2 8M${nx + 13} ${ny + 7}l3 6`, T.d, 1.3)) + L(`M${nx - 18} ${ny + 11}Q${nx + 4} ${ny + 32} ${nx + 17} ${ny + 10}`, T.d, 1.8);
  if (T.neck === "shirt" || T.neck === "polo") {
    // two leaves with a thickness: the edge under each one is its own lining
    const leaf = (pts: Pt[], st: string) => P(smooth(pts), T.d, 'transform="translate(1.500 3)"') + solid(smooth(pts), T.c, T.d, -2, -1, stitches(st, T.d, 1.2), T.weave);
    o += leaf([[nx + 17, ny - 5, 1], [nx + 5, ny + 17, 1], [nx + 17, ny + 29, 1], [nx + 26, ny + 8, 1]], `M${nx + 8} ${ny + 16}L${nx + 16} ${ny + 25}L${nx + 23} ${ny + 8}`) + leaf([[nx - 18, ny - 6, 1], [nx + 4, ny + 17, 1], [nx - 12, ny + 33, 1], [nx - 31, ny + 8, 1]], `M${nx} ${ny + 17}L${nx - 12} ${ny + 29}L${nx - 27} ${ny + 8}`);
  }
  if (vee) o += L(`M${nx - 19} ${ny + 4}L${nx + 5} ${ny + 39}L${nx + 16} ${ny + 4}`, T.d, 3.2) + stitches(`M${nx - 24} ${ny + 7}L${nx + 4} ${ny + 47}L${nx + 21} ${ny + 8}`, T.d, 1.2);
  o += (T.neck === "shirt" ? [0.2, 0.4, 0.6, 0.8] : small ? [0.12, 0.24, 0.35] : []).map(btn).join("");
  return { behind, front: o };
}

/** The seat of the jeans: waistband, fly, the pockets with their rivets. */
function seat(p: Pose) {
  const [hx, hy, ht = 0] = p.hip;
  const d = smooth([[hx - 35, hy - 18 - ht, 1], [hx - 45, hy + 4 - ht], [hx - 46, hy + 18 - ht], [hx - 18, hy + 27], [hx + 10, hy + 28], [hx + 41, hy + 15 + ht], [hx + 41, hy + 3 + ht], [hx + 33, hy - 18 + ht, 1]]);
  const fly = `M${hx + 13} ${hy - 12}C${hx + 17} ${hy + 8} ${hx + 16} ${hy + 18} ${hx + 11} ${hy + 30}`;
  return cloth(d, C.denim, C.denim, 0, 0, "", "denim") + L(fly, C.denimD, 2.6) + stitches(`M${hx + 5} ${hy - 12}C${hx + 5} ${hy + 10} ${hx + 5} ${hy + 18} ${hx + 13} ${hy + 22}`, C.stitch, 1.3)
    + P(`M${hx - 33} ${hy + 2}Q${hx - 22} ${hy + 24} ${hx - 40} ${hy + 33}Z`, C.denimD, 'opacity=".35"') + L(`M${hx - 24} ${hy + 4}Q${hx - 25} ${hy + 24} ${hx - 43} ${hy + 31}`, C.denimD, 2.4) + stitches(`M${hx - 20} ${hy + 6}Q${hx - 21} ${hy + 27} ${hx - 42} ${hy + 36}`, C.stitch, 1.3) + `<circle cx="${hx - 40}" cy="${hy + 27}" r="1.900" fill="${C.stitch}"/>`
    + L(`M${hx + 27} ${hy + 6}Q${hx + 29} ${hy + 18} ${hx + 40} ${hy + 22}`, C.denimD, 2.2) + fold(hx + 14, hy + 31, hx + 34, hy + 17, -3, -5, C.denimD) + fold(hx + 6, hy + 32, hx - 14, hy + 20, 3, 5, C.denimD);
}

const satchel = (p: Pose) => {
  const [nx, ny] = p.neck, [hx, hy] = p.hip;
  const bag = solid(smooth([[-36, -22, 1], [36, -22, 1], [41, 6], [36, 30], [0, 34], [-36, 30], [-41, 6]]), C.leather, C.leatherD, -6, -2) + solid(smooth([[-37, -24, 1], [37, -24, 1], [38, 4], [20, 13], [0, 15], [-20, 13], [-38, 4]]), "#9c5429", C.leatherD, -5, -2, stitches("M-34 1C-20 9 20 9 34 1", C.stitch, 1.3)) + [-17, 17].map((k) => P(`M${k - 5} -8h10v26h-10Z`, C.leatherD) + P(`M${k - 6} 8h12v8h-12Z`, C.yellow)).join("");
  return L(`M${nx - 22} ${ny + 12}Q${(nx + hx) / 2 + 22} ${(ny + hy) / 2 - 6} ${hx + 42} ${hy + 4}`, C.leatherD, 7) + stitches(`M${nx - 22} ${ny + 12}Q${(nx + hx) / 2 + 22} ${(ny + hy) / 2 - 6} ${hx + 42} ${hy + 4}`, C.stitch, 1.2) + at(hx + 44, hy + 24, 5, bag);
};

/** The whole of her, from the hair at the back to the hand in front. */
export function figure(p: Pose, look: Look, extra: Face = {}): string {
  const T = TOPS[look.top], [nx, ny] = p.neck, [hx, hy, ht = 0] = p.hip;
  const L1 = (l: Leg, near: boolean) => leg(l.h ?? (near ? [hx - 19, hy + 7 - ht * 0.5] : [hx + 17, hy + 4 + ht * 0.5]), l.k, l.a, l.toe ?? 1, l.r ?? 0, near);
  const { behind, front } = torso(T, p);
  const headAt = G(`translate(${f(p.flip ? -p.head[0] : p.head[0])} ${f(p.head[1])}) rotate(${f(p.tilt)}) scale(${HEAD})`, "%");
  // the head is never mirrored: the knot of the scarf stays on its side
  const upright = (inner: string) => (p.flip ? G("scale(-1 1)", headAt.replace("%", inner)) : headAt.replace("%", inner));
  const hair = upright(hairBack());
  const bag = p.near.hold?.what === "tote" ? "" : look.satchel ? satchel(p) : "";
  const tape = look.tape === false ? "" : TAPE(`M${nx - 17} ${ny - 2}C${nx - 30} ${ny + 16} ${nx - 25} ${ny + 44} ${nx - 17} ${ny + 74}`) + TAPE(`M${nx + 14} ${ny - 2}C${nx + 27} ${ny + 10} ${nx + 27} ${ny + 28} ${nx + 30} ${ny + 46}`) + L(`M${nx - 22.5} ${ny + 76}L${nx - 12.5} ${ny + 73.500}M${nx + 25} ${ny + 47}L${nx + 35} ${ny + 45.500}`, "#dfe6e8", 4, "", "butt");
  const body = hair + (p.far.front ? "" : arm(T, p.far, false)) + L1(p.farLeg, false) + L1(p.nearLeg, true) + (p.sit ? "" : seat(p))
    + behind + P(smooth([[nx - 11, ny - 22], [nx + 12, ny - 22], [nx + 12, ny], [nx + 15, ny + 9], [nx + 3, ny + 19], [nx - 14, ny + 9], [nx - 12, ny]]), C.skin) + P(`M${nx - 13} ${ny - 22}H${nx + 13}V${ny - 2}Q${nx + 3} ${ny + 9} ${nx - 13} ${ny - 5}Z`, C.skinD)
    + front + tape + bag;
  const headFront = upright(face({ ...p.face, ...extra, glasses: look.glasses }));
  // a hand raised to the face is in front of it; every other arm stays below the chin
  const arms = [p.far.front ? arm(T, p.far, false) : "", arm(T, p.near, true)];
  return G(p.flip ? "translate(220 0) scale(-1 1)" : "", body + (p.near.front ? "" : arms[1]) + headFront + arms[0] + (p.near.front ? arms[1] : ""));
}

/** Head, neck and collar: for small sizes. Around 0,0. */
export function bust(look: Look, face_: Face = {}, tilt = -5): string {
  const T = TOPS[look.top];
  const yoke = smooth([[-19, 62, 1], [-40, 70], [-52, 84], [-30, 92], [0, 95], [30, 92], [50, 84], [38, 70], [17, 62, 1], [3, 75]]);
  const t = (inner: string) => G(`rotate(${tilt} 0 50) scale(${HEAD})`, inner);
  return t(hairBack()) + P("M-12 34H13V60L17 68L3 79L-15 68L-12 60Z", C.skin) + P("M-13 34H13V57Q3 68 -13 55Z", C.skinD) + cloth(yoke, T.c, T.d, -5, -2, "", T.weave) + t(face({ ...face_, glasses: look.glasses }));
}

/** The cloth patterns and the white die-cut edge. Once per page. */
export const DEFS = (() => {
  const flower = (x: number, y: number, c: string) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${f(x + Math.cos((a * Math.PI) / 180) * 2.3)}" cy="${f(y + Math.sin((a * Math.PI) / 180) * 2.3)}" r="1.600" fill="${c}"/>`).join("") + `<circle cx="${x}" cy="${y}" r="1.300" fill="${C.red}"/>`;
  const weave = (name: string, w: number, h: number, inner: string, turn = 0) => `<pattern id="filo-${name}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${turn ? ` patternTransform="rotate(${turn})"` : ""}>${inner}</pattern>`;
  const dark = (d: string, w: number, o: number) => `<path d="${d}" stroke="${C.ink}" stroke-width="${w}" opacity="${o}" fill="none"/>`;
  const light = (d: string, w: number, o: number) => `<path d="${d}" stroke="#fff" stroke-width="${w}" opacity="${o}" fill="none"/>`;
  return `<defs>${weave("floral", 17, 17, `<rect width="17" height="17" fill="${C.teal}"/>${flower(4.5, 4.5, C.cream)}${flower(13, 12.5, C.yellow)}`, 18)}`
    + weave("knit", 4, 4, dark("M0 0L2 2.200L4 0", 0.8, 0.16) + light("M0 2L2 4.200L4 2", 0.7, 0.12))
    + weave("twill", 4.2, 4.2, dark("M0 0V5", 1.1, 0.17) + light("M2 0V5", 0.8, 0.12), 38)
    + weave("denim", 3.6, 3.6, dark("M0 0V4", 0.9, 0.2) + light("M1.800 0V4", 0.8, 0.16), 32)
    + weave("pique", 4.4, 4.4, `<circle cx="1.100" cy="1.100" r=".9" fill="${C.ink}" opacity=".22"/><circle cx="3.300" cy="3.300" r=".9" fill="#fff" opacity=".13"/>`)
    + weave("linen", 5.2, 5.2, dark("M0 1H5.200M1.400 0V5.200", 0.8, 0.12) + light("M0 3.600H5.200M4 0V5.200", 0.8, 0.14))
    + `<filter id="filo-cut" x="-15%" y="-12%" width="130%" height="124%"><feMorphology in="SourceAlpha" operator="dilate" radius="3.800"/><feGaussianBlur stdDeviation=".9"/><feComponentTransfer result="e"><feFuncA type="linear" slope="6" intercept="-2.2"/></feComponentTransfer><feFlood flood-color="#f6fafc"/><feComposite in2="e" operator="in" result="w"/><feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
})();

/** Draws with ids of its own, the same ones every time, so one frame can be compared with the next. */
export function drawn(id: string, make: () => string): string {
  prefix = id;
  uid = 0;
  return make();
}
