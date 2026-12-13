// Every demo piece was photographed on one table (public/seed/mesa.jpg, 1600x900).
// These outlines cut each object out of that single photo, and the garments are
// sewn from swatches of the cloth in it: nothing is shown that is not in the picture.

/** Red, green and blue gain. The photo has a warm cast that turns denim olive and white porcelain amber. */
export type Balance = [number, number, number];

export interface ObjectCut {
  kind: "object";
  /** x, y, width, height inside the photo, with room for the die-cut edge */
  box: [number, number, number, number];
  /** filled outlines */
  shapes: string[];
  /** thin parts (wire, bridge) as strokes: path and width */
  wires?: [string, number][];
  /** piece of the photo mirrored at its top edge, to close a rim cropped by the frame */
  mirrorTop?: string;
  balance?: Balance;
  /** on the rail: share of the column it fills, and share of the height its string takes. Small things are small. */
  hang: [width: number, drop: number];
}

export type GarmentCut = "shirt" | "henley" | "polo" | "tee" | "blouse" | "jeans";

export interface ClothCut {
  kind: "cloth";
  cut: GarmentCut;
  /** on the rail: how big this garment is next to the others */
  hang: number;
  /** a swatch grown from the clean parts of that cloth in the photo, so no other garment of the pile shows */
  cloth: string;
  base: string;
  thread: string;
}

export type Cut = ObjectCut | ClothCut;

const poly = (pts: string) => `M${pts.trim().split(/\s+/).join("L")}Z`;

/** Same points rounded off: each corner becomes the control of a curve between midpoints. */
const soft = (pts: string) => {
  const p = pts.trim().split(/\s+/).map((v) => v.split(",").map(Number));
  const mid = (i: number) => p[i % p.length].map((v, k) => (v + p[(i + 1) % p.length][k]) / 2);
  return `M${mid(p.length - 1)}${p.map((c, i) => `Q${c} ${mid(i)}`).join("")}Z`;
};

const DARK_BOOK = poly("1203,62 1212,28 1228,4 1240,-4 1612,-4 1612,184 1500,160 1330,116 1207,84");
const LIGHT_BOOK = poly("1198,152 1203,120 1212,109 1330,136 1450,167 1612,208 1612,306 1560,293 1400,254 1262,211 1203,180");

export const CUTS: Record<string, Cut> = {
  "bolsa-carteiro": {
    kind: "object",
    hang: [0.98, 0.2],
    box: [60, -14, 880, 528],
    shapes: [
      soft(
        "322,44 372,24 450,14 520,22 600,42 680,68 715,82 765,80 830,97 888,122 906,152 904,214 880,248 848,268 832,284 849,318 843,345 806,334 768,346 752,368 602,434 572,430 480,463 402,486 350,484 292,476 242,453 172,388 97,303 92,258 88,226 132,210 182,168 276,126 276,102 312,86 320,66",
      ),
    ],
  },
  "oculos-aviador": {
    kind: "object",
    hang: [0.76, 0.42],
    box: [-14, 494, 420, 276],
    shapes: [
      soft("2,626 20,593 60,577 100,571 140,577 158,592 163,622 155,680 135,711 100,732 60,736 28,721 10,690 0,652"),
      soft("207,548 225,526 265,513 308,513 338,529 353,560 358,596 344,620 310,633 270,635 240,624 218,596"),
      soft("352,588 384,583 387,593 354,601"),
      soft("2,738 22,717 34,727 12,750 2,752"),
    ],
    wires: [
      ["M60 578L262 512", 7],
      ["M160 606Q160 574 182 571Q202 572 212 600", 9],
      ["M163 612L170 650M212 598L240 626", 11],
    ],
  },
  relogio: {
    kind: "object",
    hang: [0.84, 0.3],
    box: [424, 448, 510, 216],
    shapes: [
      soft(
        "441,600 450,578 470,573 522,582 531,546 560,523 600,516 650,523 715,500 745,492 885,465 905,468 917,482 911,494 770,544 745,549 700,557 692,576 668,585 655,608 640,615 620,612 600,619 578,621 560,634 553,625 556,612 500,620 495,643 470,646 458,630 445,615",
      ),
    ],
  },
  "xicara-azul": {
    kind: "object",
    hang: [0.56, 0.36],
    box: [1014, 120, 212, 218],
    balance: [1.02, 1.15, 1.55],
    shapes: [soft("1032,184 1038,166 1062,149 1090,141 1120,138 1152,140 1182,148 1203,165 1207,184 1201,240 1190,284 1166,310 1120,320 1082,314 1056,294 1038,250")],
  },
  "tigela-creme": {
    kind: "object",
    hang: [0.8, 0.24],
    box: [822, -66, 306, 240],
    balance: [1.08, 1.26, 1.8],
    shapes: [poly("839,-2 841,18 860,60 886,101 916,134 950,151 990,156 1030,149 1055,129 1080,90 1103,46 1111,16 1111,-2")],
    mirrorTop: "M839 3C842 -26 890 -47 975 -47C1060 -47 1108 -26 1111 3Z",
  },
  "tigela-creme-funda": {
    kind: "object",
    hang: [0.9, 0.44],
    box: [194, 700, 392, 200],
    balance: [1.08, 1.26, 1.8],
    shapes: [soft("238,905 222,862 214,818 224,782 250,752 290,731 340,719 390,716 440,719 492,731 532,752 558,782 566,818 558,862 544,905")],
  },
  "livro-capa-escura": { kind: "object", hang: [0.84, 0.34], box: [1190, -14, 410, 214], shapes: [DARK_BOOK] },
  "livro-capa-clara": { kind: "object", hang: [0.88, 0.26], box: [1184, 78, 416, 242], shapes: [LIGHT_BOOK] },

  "camisa-vermelha": { kind: "cloth", cut: "shirt", hang: 1, cloth: "/seed/pano-vermelha.webp", base: "#cf0c1e", thread: "#f6d9c4" },
  "camisa-verde": { kind: "cloth", cut: "henley", hang: 0.97, cloth: "/seed/pano-verde.webp", base: "#178a56", thread: "#c9f0dc" },
  "polo-roxa": { kind: "cloth", cut: "polo", hang: 0.88, cloth: "/seed/pano-roxa.webp", base: "#54204a", thread: "#e6c9dc" },
  "camiseta-laranja": { kind: "cloth", cut: "tee", hang: 0.9, cloth: "/seed/pano-laranja.webp", base: "#e8620a", thread: "#ffd9b0" },
  "blusa-mostarda": { kind: "cloth", cut: "blouse", hang: 0.94, cloth: "/seed/pano-mostarda.webp", base: "#b87f10", thread: "#fbe9b4" },
  "calca-jeans": { kind: "cloth", cut: "jeans", hang: 1.02, cloth: "/seed/pano-jeans.webp", base: "#4b5a6e", thread: "#d9a860" },
};

/** Seed photo name behind a product image, when it has a hand-made cutout. */
export function cutFor(images: string[]): Cut | null {
  const name = images[0]?.match(/^\/seed\/([a-z-]+)\.jpg$/)?.[1];
  return (name && CUTS[name]) || null;
}
