// The six garments on the rail, each drawn on its own: cut, folds, seams and wear.
// Coordinates are the pattern of src/lib/garments.ts, before the garment is hung. Backs are drawn
// in the same coordinates and turned over by the sheet, so the light stays where it is.
//
// Folds: each one starts at a point that holds the cloth (shoulder, armpit, button, elbow, knee, clip)
// and opens on its way down. Between them the cloth is left alone.
import type { GarmentCut } from "../../src/lib/cutouts";
import { PATTERN } from "../../src/lib/garments";
import { noise, type Fold, type FoldPoint, type Paint, type Sheet } from "./pano";

/** "x,y,half width,height ..." */
const F = (line: string, crisp = 0, sharp?: number): Fold => ({ p: line.split(" ").map((p) => p.split(",").map(Number) as FoldPoint), crisp, sharp });
/** How close a place is to a spot, 1 at its middle. */
const near = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);

export interface Garment {
  paint: Paint;
  front: (s: Sheet) => void;
  back: (s: Sheet) => void;
  /** where the close-up looks: middle x, middle y, height. It shows what the description says, and nothing else */
  detail: [number, number, number];
}

// ---------- red twill shirt: thick cloth, few folds, elbows that remember ----------
const shirtArm = {
  // straight down from the shoulder; the cloth gathers a little above the cuff
  left: [F("44,46,2.4,1 36,90,5,2.6 29,150,6,2.2 26,196,5,1", 0.7), F("58,112,1.6,2 46,124,3,2.6 30,130,3.4,.6", 0.7), F("55,150,1.6,1.2 44,162,3,2 28,166,3.4,.5", 0.6), F("44,176,2.4,.8 40,192,3,2.4 39,206,2.6,2.2", 0.6), F("24,184,2,.6 22,196,2.4,1.9 21,208,2,1.8", 0.5)],
  // bent: everything runs to the elbow at the outside and breaks there
  right: [F("197,48,2.4,1 208,84,5,2.4 218,122,6,1.2", 0.7), F("186,112,1.6,2 200,124,3,3 222,130,4,.8", 0.7), F("198,150,1.6,2.8 212,151,3,3.4 232,146,4,1.2", 0.8), F("199,160,1.6,1.8 212,166,3.4,2.6 231,164,4,.8", 0.7), F("222,168,3,.8 214,190,4,2.2 210,208,3,2", 0.6)],
};
const shirtCuffs = (s: Sheet) => {
  s.part({ d: "M12.500 202C24 206 40 207 52.500 204C51 216 49.500 228 47.500 241C35 244 19 242 8.500 235C9 224 10.500 213 12.500 202Z", grain: 7, puff: 3.5, folds: [F("18,204,3,.6 16,222,4,1.6 14,238,3,.6", 0.4)], drop: 0.7 });
  s.stitch("M13.500 205.500C24 209.500 39 210.500 51 207.500M10.500 232.500C20 239 34.500 241 46.500 238");
  s.part({ d: "M194 201C205 205 218 206 229 202C228 213 227 223 225.500 234C215 240 201 240 190.500 235C191 223 192.500 212 194 201Z", grain: -4, puff: 3.5, folds: [F("204,204,3,.6 203,220,4,1.4 201,236,3,.6", -0.4)], drop: 0.7 });
  s.stitch("M195 204.500C205 208.500 217 209.500 227.500 206M192 232C202 236.500 214 236.500 224.500 231");
};
const shirtShoulders = (s: Sheet) => {
  s.seam("M53 41C50 62 54 87 55 109", { pucker: 0.8 });
  s.seam("M187 42C191 62 187 87 186 109", { pucker: 0.8 });
  s.stitch("M56.500 43C53.500 63 57.500 86 58.500 106M183.500 44C187.500 63 183.500 86 182.500 106", { alpha: 0.5 });
};
const SHIRT_HEM = "M51.500 256C75 262 98 263 114 262.500M129 262.500C148 262.500 169 261 189.500 255";

function shirtCollar(s: Sheet) {
  // inside of the neck, then the band, then the two leaves
  s.part({ d: "M95 22C104 13 137 13 147 22C143 37 131 47 121.500 53C111 46 99 36 95 22Z", tone: -0.3, puff: 3, drop: 0 });
  s.seam("M97 27C106 33 135 33 145 27", { pucker: 0.5, width: 0.7 });
  s.part({ d: "M94 21C99 36 110 46 121 51.500L121.600 58C109 53 95 42 89 27Z", puff: 2.4, drop: 0.5, outline: 0.6 });
  s.part({ d: "M148 21C143 36 132 46 121 51.500L121.600 58C133 53 147 42 153 27Z", puff: 2.4, drop: 0.5, outline: 0.6 });
  s.button(121.300, 54, 2.6, { turn: 0.7 });
  // one leaf lies flat, the other lifts at its point
  s.part({ d: "M97 15.500C90 19 83 24 78 30C81 44 89 57 99 67C107 62 114 56 119 50C108 42 99 30 97 15.500Z", grain: -28, puff: 4, crumple: 0.4, drop: 0.9 });
  s.stitch("M80.500 31C83.500 43.500 90.500 55 99.500 64C105.500 60 111 55.500 115.700 50.500", { len: 1.8, gap: 0.9 });
  s.part({ d: "M145 15.500C152 19 159 24 163 29C160 43 153 55 144 65C136 61 128 56 123 50C134 42 143 30 145 15.500Z", grain: 30, puff: 4, crumple: 0.4, drop: 1.5, folds: [F("158,36,5,.6 148,48,6,1.8 134,52,5,.4", -0.3)] });
  s.stitch("M160.500 30C157.500 42 151 53 143.600 62C137 59 131 55.500 126.300 50.500", { len: 1.8, gap: 0.9 });
}

const shirt: Garment = {
  paint: { tube: ["#4d0412", "#98081b", "#cf1021", "#e8352b", "#f97c60"], weave: "twill", thread: "#f0b49c", ink: "#2e0410" },
  detail: [144, 249, 46],
  front(s) {
    const o = PATTERN.shirt;
    // the inside of the back shows under the front hem
    s.part({ d: "M52 250C76 259 98 261 121 260C146 261 168 259 189 250L190 258C168 264.500 146 266.500 121 265.500C98 266.500 75 265 51 259Z", tone: -0.26, drop: 0 });
    s.part({ d: o.sleeves![0], grain: 6, puff: 5.5, folds: shirtArm.left });
    s.part({ d: o.sleeves![1], grain: -10, puff: 5.5, folds: shirtArm.right });
    shirtCuffs(s);
    s.button(40, 224, 2.7, { turn: 0.5 });
    s.button(200, 221, 2.7, { turn: 1.1 });
    s.part({
      d: o.body, drop: 0.6, outline: 0.7, puff: 8, ripple: 0.5,
      folds: [
        // from the left shoulder, all the way
        F("62,50,2,.8 68,104,5,3 70,180,8,4.4 66,290,11,5.500", 0.8),
        F("92,150,3,.6 93,206,8,3 92,290,11,5", 0.6),
        // from the right armpit, turned under
        F("184,112,1.8,2 171,150,5,3.6 170,214,8,4.6 174,290,11,5.600", -0.75),
        F("150,176,4,.5 149,224,8,2.6 146,290,10,4.400", -0.5),
        // the arm that hangs straight pulls at the chest
        F("56,113,1.8,2.4 74,124,3.6,1.8 100,122,4,.3", 0.6),
      ],
    });
    shirtShoulders(s);
    // the shoulder piece comes over to the front
    s.seam("M56 49C66 45 78 39 87 36", { pucker: 0.7, width: 0.8 });
    s.seam("M185 50C174 45 162 39 154 37", { pucker: 0.7, width: 0.8 });
    s.stitch(SHIRT_HEM);
    // front band: it bends between two buttons, where nothing holds it
    s.part({
      d: "M114.500 48C119 50 124 50 128.500 48C129 116 128 192 129 269C124 270 119 270 114 269C114.500 192 113.500 116 114.500 48Z", puff: 2.4, ripple: 0.4, drop: 0.7,
      folds: [F("115,122,2.6,.3 121,126,4,1.3 128,123,2.6,.3", 0.5), F("115,190,2.6,.3 121,187,4,1.1 128,191,2.6,.3", 0.5)],
    });
    s.stitch("M116.600 52C117 124 115.800 200 116.300 266M126.700 52C127 124 126 200 126.800 266");
    [70, 104, 138, 172, 206, 240].forEach((y, i) => {
      s.slit(121.600, y + 0.4, 7.4, Math.PI / 2);
      s.button(121.400 + noise(i, 2.5) * 0.5, y, 3.3, { turn: i * 1.3 });
    });
    shirtCollar(s);
    // the pulled thread: one line of the cloth drawn tight, and the loop it left outside
    s.stroke("M140 249.200C146 248.300 151 249.400 158 248.500", { width: 0.42, alpha: 0.75 });
    s.stroke("M140.500 250.100C146 249.200 151 250.200 157.500 249.400", { color: s.paint.tube[4], width: 0.3, alpha: 0.7 });
    s.stroke("M149.200 249.300C147.300 252.500 149.600 255.500 151.700 254.100C153.300 252.900 151.900 250.500 150.600 249.200", { width: 0.85, alpha: 0.5 });
    s.stroke("M149 248.900C147 252 149.300 255 151.400 253.600C153 252.400 151.600 250 150.300 248.700", { color: "#f4705a", width: 0.5, alpha: 1 });
  },
  back(s) {
    const o = PATTERN.shirt;
    s.part({ d: o.sleeves![0], grain: 6, puff: 5.5, folds: [F("40,50,3,1 32,100,6,2.6 27,170,7,2", 0.6), F("57,118,1.6,2 44,132,3.4,2.2 26,134,3.4,.4", -0.6), F("40,176,3,.8 36,196,3.4,2.2 34,208,3,2", 0.5)] });
    s.part({ d: o.sleeves![1], grain: -10, puff: 5.5, folds: [F("204,54,3,1 218,100,6,2.4 230,146,6,1.4", -0.6), F("197,146,1.6,2.4 214,142,3.4,3.2 233,148,4,1", 0.8), F("199,158,1.6,2 214,160,3.4,2.4 231,166,4,.8", -0.6), F("216,176,3,.8 210,194,4,2.2 208,208,3,2", -0.5)] });
    shirtCuffs(s);
    s.part({
      d: o.body, drop: 0.6, outline: 0.7, puff: 8, ripple: 0.5,
      folds: [
        // the pleat under the yoke opens as it falls
        F("112,80,2,2.6 110,140,4,3.4 104,200,8,3.6 100,290,11,4.600", 0.9), F("130,80,2,2.6 132,140,4,3.4 138,200,8,3.6 142,290,11,4.600", -0.9),
        F("57,116,1.8,2 68,160,6,3.4 68,290,11,5", -0.7), F("184,114,1.8,2 174,160,6,3 176,290,11,5", 0.7),
        F("57,116,1.8,1.8 74,132,4,1.6 96,132,4,.3", -0.6),
      ],
    });
    s.seam("M112.500 80C112.300 104 111.800 124 111 142M129.500 80C129.700 104 130.200 124 131 142", { pucker: 0.4, width: 0.8 });
    // the yoke is cut in two layers and does not fold
    s.part({ d: "M95 22C82 28 66 33 52 40C50 54 51 67 53 78C76 81.500 98 82.500 121 82.500C146 82.500 168 81.500 188 79C190 67 190 54 188 41C174 33 158 28 147 22C138 27 104 27 95 22Z", puff: 3.4, drop: 0.8, crumple: 0.2 });
    s.stitch("M54.500 75.500C77 79 98 80 121 80C146 80 167 79 187 76.500M54.500 73.600C77 77 98 78 121 78C146 78 167 77 187 74.600", { alpha: 0.75 });
    // the loop to hang it by
    s.part({ d: "M118.800 79.500L123.200 79.500C123.600 84 123.800 89 123.400 93.500C122 94.300 120 94.300 118.600 93.500C118.200 89 118.400 84 118.800 79.500Z", puff: 1.5, drop: 0.9, tone: 0.03 });
    s.stitch("M119.600 91.800H122.600", { len: 1, gap: 0.5 });
    shirtShoulders(s);
    s.stitch("M51.500 256C75 262 98 263.500 121 263C146 263.500 169 261.500 189.500 255");
    // the collar folded down all round
    s.part({ d: "M97 16C108 9 133 9 145 16C153 19 159 24 163 29C160 34 157 37 153 39C132 45 109 45 88 39C84 37 81 34 78 30C83 24 90 19 97 16Z", puff: 4, drop: 1.1, crumple: 0.3 });
    s.stitch("M82 31.500C85 34 87 36 90 37C110 42 131 42 151 37C154 35.500 157 33 159 30.500");
  },
};

// ---------- green henley with a stand-up band: full cloth, round folds ----------
const henleyArm = {
  // the elbow stands out to the left and the forearm comes back
  left: [F("42,50,3,1.2 28,90,6,3 14,130,6,1.4", 0.6), F("54,116,2,2.2 36,128,4,3.4 12,132,4,.8", 0.7), F("38,154,2,3 24,156,4,3.8 6,150,4,1.2", 0.7), F("38,166,2,1.4 24,174,4,2.4 6,172,4,.6", 0.6), F("16,178,3,.8 23,194,4,2.4 25,210,3,2.2", 0.5)],
  right: [F("200,50,3,1.4 208,110,6,3.2 214,180,7,2.4 216,206,5,1.4", -0.6), F("187,118,2,2.4 202,130,4,3 222,132,4,.6", 0.7), F("196,186,2,1 207,196,4,2.6 209,212,3,2.2", -0.5)],
};
const henleyArms = (s: Sheet) => {
  const [l, r] = PATTERN.henley.sleeves!;
  s.part({ d: l, grain: 10, puff: 5.5, folds: henleyArm.left });
  s.part({ d: r, grain: -8, puff: 5.5, folds: henleyArm.right });
  s.part({ d: "M7.500 203C17 207.500 31 207.500 41 203C42 212 42.500 221 42.500 229.500C33 235 18 234.500 9.500 229.500C8.500 221 8 212 7.500 203Z", grain: -2, puff: 3, drop: 0.6 });
  s.part({ d: "M196 192C207 196.500 221 195.500 231 189C232 199 232.500 209 232.500 219C223 226.500 209 227.500 198.500 223.500C197.500 213 197 202 196 192Z", grain: -4, puff: 3, drop: 0.6 });
  s.stitch("M8.500 206C18 210.500 30.500 210.500 40.500 206M10.500 226.500C19 231.500 32.500 231.800 41.500 227M197 195.500C207.500 199.500 221 198.500 231 192.500M199 220.500C209 224 222.500 223.500 231.500 216.500");
};
const henleySeams = (s: Sheet) => {
  s.seam("M50 42C47 64 52 88 55 113", { pucker: 0.8 });
  s.seam("M190 43C193 65 189 88 187 113", { pucker: 0.8 });
};
const HENLEY_HEM = "M47 235C53 248 68 258.500 87 263.500C110 269.500 134 269.500 157 263.500C176 258 189.500 247.500 195 234";
const henley: Garment = {
  paint: { tube: ["#06291f", "#0f5e3f", "#1b8a5a", "#3fa878", "#97d6ae"], weave: "plain", thread: "#bfe3c8", ink: "#052017" },
  detail: [120, 68, 78],
  front(s) {
    s.part({ d: "M47 232C56 243 72 251 90 256C110 262 134 262 154 256C174 250 188 242 195 232L194 238C178 252 158 261 140 265C120 269 98 266 82 260C67 254 54 247 47 237Z", tone: -0.27, drop: 0 });
    henleyArms(s);
    s.part({
      d: PATTERN.henley.body, drop: 0.6, outline: 0.7, puff: 9, ripple: 0.3,
      folds: [
        // two folds fall from the shoulders, one from the foot of the chest band, which is what holds the middle
        F("58,54,3,1 66,110,6,3.6 68,190,9,5 60,300,12,6", 0.7),
        F("182,56,3,1 172,120,6,3.6 168,196,9,4.8 176,300,12,6", -0.7),
        F("117,128,2,2.8 108,170,6,3.6 102,220,9,4.4 98,300,12,5", 0.6),
        F("126,128,2,2 140,190,7,2.8 142,300,12,4.600", -0.5),
        F("55,118,2,2.2 66,142,5,2 84,172,7,.3", -0.5),
      ],
    });
    henleySeams(s);
    s.stitch(HENLEY_HEM);
    // chest band, closed at its foot with a crossed square
    s.part({ d: "M112.500 40C118 43 124 43 129.500 40C130 68 129.500 96 130.300 127C125 128.500 117.500 128.500 112 127C112.700 96 112 68 112.500 40Z", puff: 2.4, drop: 0.8 });
    s.stitch("M114.500 42C115 70 114.400 98 114.200 125M127.700 42C128 70 127.600 98 128.200 125", { len: 1.9 });
    s.stitch("M114.500 115H128M114.500 125.300H128M115 116L127.600 124.500M127.600 116L115 124.500", { len: 1.8 });
    [55, 77, 99].forEach((y, i) => {
      s.slit(121, y + 0.3, 7, Math.PI / 2);
      s.button(120.900 + noise(i, 9.5) * 0.5, y, 3.1, { fill: "#efe4cd", rim: "#b9a585", shade: "#7c6a50", turn: 0.4 + i, thread: "#7fb693" });
    });
    // the band stands up; its back shows its inside
    s.part({ d: "M98 12C110 7 131 7 143 12C146 17 145 21 143 25C133 31 109 31 98 25C96 21 95 17 98 12Z", tone: -0.28, puff: 2.5, drop: 0 });
    s.part({ d: "M97.500 12C95 16 95 20 96 24C99 33 108 39 119.500 41.500L120.500 33.500C111 31 101.500 25 99.500 18C99 16 98 14 97.500 12Z", grain: 24, puff: 3.4, drop: 0.7 });
    s.part({ d: "M143.500 12C146 16 147 20 146 24.500C143 33 134 39 122 42.500L121 34C131 31 140 25 142 18C142.500 16 143 14 143.500 12Z", grain: -24, puff: 3.4, drop: 0.7 });
    s.stitch("M98.500 25.500C102 32 109.500 36.700 118.500 39M144 25.500C140.500 32 133 37 123 39.800", { len: 1.7, gap: 0.9 });
  },
  back(s) {
    henleyArms(s);
    s.part({
      d: PATTERN.henley.body, drop: 0.6, outline: 0.7, puff: 9, ripple: 0.3,
      folds: [
        // gathered into the yoke: small at the seam, three of them live to the hem
        F("96,68,1.6,2 92,120,5,3 84,200,9,4.4 78,300,12,5.600", 0.7), F("120,70,1.6,2 122,130,5,3.2 120,210,9,4 116,300,12,5", 0.6), F("146,68,1.6,2 150,120,5,3 160,200,9,4.4 164,300,12,5.600", -0.7),
        ...[90, 102, 108, 114, 126, 133, 139, 152].map((x, i) => F(`${x},67,1.2,1.2 ${x + (x - 121) * 0.06},${80 + (i % 3) * 5},1.8,1.3 ${x + (x - 121) * 0.14},${100 + (i % 3) * 8},2.6,.2`, 0.4)),
        F("186,116,2,2.2 172,140,5,1.8 162,170,6,.3", -0.6),
      ],
    });
    // a rounded yoke
    s.part({ d: "M97 24C81 27 63 33 49 41C47.500 48 47.500 55 48 61C70 66 96 70 121 70C146 70 170 66 192 61C193 55 193 48 191 42C176 33 159 27 144 24C131 28 110 28 97 24Z", puff: 3.4, drop: 0.7, crumple: 0.3 });
    s.stitch("M49.500 58.500C71 63.500 96 67.500 121 67.500C146 67.500 169 63.500 190.500 58.500");
    henleySeams(s);
    s.stitch(HENLEY_HEM);
    s.part({ d: "M98 12C110 7 131 7 143 12C146 16 147 20 146 25C133 30 109 30 96 24C95 19 96 15 98 12Z", puff: 3.4, drop: 0.7 });
    s.stitch("M98 22.800C110 27.300 132 27.300 144 23.200", { len: 1.7, gap: 0.9 });
  },
};

// ---------- purple pique polo: washed and pressed, it keeps its shape ----------
const poloArms = (s: Sheet, back = false) => {
  const [l, r] = PATTERN.polo.sleeves!;
  s.part({ d: l, grain: 14, puff: 5.5, folds: [F("53,43,5,1 45,78,9,2.6 41,130,11,3", back ? -0.5 : 0.5, 1), F("66,103,2,1.6 56,107,4,1.2 46,105,4,.3", 0.5)] });
  s.part({ d: r, grain: -20, puff: 5.5, folds: [F("189,43,5,1 200,78,9,2.6 208,128,11,3", back ? 0.5 : -0.5, 1)] });
  s.part({ d: "M27.500 105C36 113 50 117.500 64 116.500L62 126.500C49 127.500 34 123.500 25 114.500Z", grain: 14, puff: 2.4, drop: 0.5 });
  s.ribs("M27.500 105C36 113 50 117.500 64 116.500", "M25 114.500C34 123.500 49 127.500 62 126.500", 26);
  s.part({ d: "M182.500 117.500C196 117 211 111 221 101L225 110.500C217 120.500 202 126.500 188 127.500Z", grain: -24, puff: 2.4, drop: 0.5 });
  s.ribs("M182.500 117.500C196 117 211 111 221 101", "M188 127.500C202 126.500 217 120.500 225 110.500", 26);
};
const poloSeams = (s: Sheet) => {
  s.seam("M61 38C59 60 63 82 64 104", { pucker: 0.6 });
  s.seam("M180 38C183 60 178 82 177 104", { pucker: 0.6 });
  s.stitch("M62 226C81 231.500 101 233 121 232C142 233 162 231.500 180.500 225.500M62 224.200C81 229.700 101 231.200 121 230.200C142 231.200 162 229.700 180.500 223.700", { len: 1.7, alpha: 0.6 });
  // the vents at the sides
  s.stroke("M63 210C62.500 217 62 224 61.500 231M179.500 209C180 216 180.500 223 181 230", { width: 1, alpha: 0.55 });
};
const polo: Garment = {
  paint: { tube: ["#1d0a22", "#3a1542", "#5b2560", "#7c4180", "#b98abb"], weave: "pique", thread: "#a874a8", ink: "#160619" },
  detail: [121, 54, 66],
  front(s) {
    s.part({ d: "M61 219C80 227 100 229 121 229C142 229 163 227 181 218L181.500 228C163 235 142 236.500 121 235.500C100 236.500 80 235 60.500 229Z", tone: -0.24, drop: 0 });
    poloArms(s);
    s.part({
      d: PATTERN.polo.body, drop: 0.6, outline: 0.7, puff: 9, ripple: 0.4,
      folds: [
        // stiff knit: two wide pipes and a flat front
        F("70,56,3,1 78,120,8,3.6 80,180,11,5 76,275,14,6", 0.6), F("172,58,3,1 162,124,8,3.2 158,184,11,4.600 164,275,14,6", -0.6),
        F("121,110,2,2.2 116,160,7,2.6 112,275,13,4", 0.5),
        F("175,106,2,1.8 160,115,5,1.3 144,113,5,.3", 0.4),
      ],
    });
    poloSeams(s);
    s.part({ d: "M114 45C118.500 49 123.500 49 128 45C128.500 66 128 86 128.500 107C123.500 108.500 118 108.500 113.500 107C114 86 113.500 66 114 45Z", puff: 2.2, drop: 0.8 });
    s.stitch("M115.700 50C116 68 115.500 86 115.400 105.300C119 106.300 123.500 106.300 126.700 105.300C126.300 86 126.700 68 126.500 50M115.500 98.500H126.600", { len: 1.7 });
    [68, 88].forEach((y, i) => {
      s.slit(121.200, y + 0.3, 6.4, Math.PI / 2);
      s.button(121.200, y, 2.9, { fill: "#e9dbe8", rim: "#b59fb8", shade: "#6d5272", turn: i * 0.9 + 0.2, thread: "#8a5a8e" });
    });
    // knitted collar, still firm
    s.part({ d: "M96 21C106 13 135 13 145 21C141 35 131 43 121 49C111 43 100 35 96 21Z", tone: -0.26, puff: 2.5, drop: 0 });
    s.part({ d: "M97 16.500C91 20 86 25 82 31C85 43 92 53.500 100 62.500C108 58 115 52 121 46.500C109 40 100 29 97 16.500Z", puff: 4.5, drop: 1.2 });
    s.ribs("M97 17C100 29 109 40 121 46.500", "M83 31C86 43 92.500 53 100 62", 27);
    s.part({ d: "M144 16.500C151 20 156 25 159 31C156 43 150 53.500 142 62.500C134 58 127 52 121.500 46.500C133 40 142 29 144 16.500Z", puff: 4.5, drop: 1.2 });
    s.ribs("M144 17C142 29 133 40 121.500 46.500", "M158.500 31C155.500 43 149.500 53 142 62", 27);
  },
  back(s) {
    poloArms(s, true);
    s.part({
      d: PATTERN.polo.body, drop: 0.6, outline: 0.7, puff: 9, ripple: 0.4,
      folds: [
        // from the shoulder blades, wide apart
        F("84,74,3,.8 80,140,9,3.800 74,275,14,6", 0.6), F("158,78,3,.8 160,150,9,3.400 168,275,14,5.600", -0.6), F("123,150,5,.4 126,200,10,2.800 128,275,13,4", 0.5),
        F("66,106,2,1.8 80,120,5,1.6 92,140,6,.3", -0.4),
      ],
    });
    // the shoulder seams sit forward, so the back wears them; a half moon keeps the neck from giving
    s.seam("M62 47C72 42 82 38 91 36M179 47C169 42 159 38 150 36", { pucker: 0.5, width: 0.8 });
    s.part({ d: "M86 36C92 56 105 68 121 68C137 68 150 56 156 36C140 43 102 43 86 36Z", puff: 2, drop: 0.35, tone: 0.02, outline: 0.7 });
    s.stitch("M89 41C95.500 57 107 65.500 121 65.500C135 65.500 146.500 57 153 41M90.800 40.800C97 55.500 108 63.700 121 63.700C134 63.700 145 55.500 151.200 40.800", { len: 1.7, alpha: 0.75 });
    poloSeams(s);
    s.part({ d: "M97 16.500C108 11 133 11 144 16.500C151 20 156 25 159 31C156 36 152 39 148 40C131 45 110 45 93 40C88 38 85 35 82 31C86 25 91 20 97 16.500Z", puff: 4.5, drop: 1.2 });
    s.ribs("M96 17C108 11.500 133 11.500 145 17", "M83 32C86 36 89 38.500 93 39.500C110 44.500 131 44.500 148 39.500C152 38 156 35 158 32", 58);
  },
};

// ---------- orange heavy jersey tee: weight, no creases ----------
const teeArms = (s: Sheet, back = false) => {
  const [l, r] = PATTERN.tee.sleeves!;
  s.part({ d: l, grain: 16, puff: 5.5, ripple: 0.4, folds: [F("36,48,5,1.2 26,86,9,3.4 20,146,11,4", back ? -0.4 : 0.4), F("50,111,2.4,2.6 38,118,5,2 24,114,6,.3", 0.5)] });
  s.part({ d: r, grain: -22, puff: 5.5, ripple: 0.4, folds: [F("205,48,5,1.2 214,84,9,3 224,134,11,3.8", back ? 0.4 : -0.4), F("192,110,2.4,2.4 204,116,5,1.8 218,110,6,.3", 0.5)] });
  s.stitch("M4.500 123.500C14 133.500 31 138.500 46.500 137.500M4 125.500C13.500 135.500 31 140.500 46 139.500M198.500 133.500C213 132.500 228 126 238 114M199.300 135.500C214 134.500 229.500 128 238.800 116", { len: 1.7, alpha: 0.7 });
};
const teeSeams = (s: Sheet) => {
  s.seam("M43.500 39C41.500 61 46.500 86 47.500 109", { pucker: 0.5 });
  s.seam("M196.500 39C199.500 61 195 86 193.500 109", { pucker: 0.5 });
  s.stitch("M45 246.500C70 252 95 254 121 253C147 254 173 251 197.500 245.500M45 244.500C70 250 95 252 121 251C147 252 173 249 197.500 243.500", { len: 1.7, alpha: 0.8 });
};
/** Pulled down by the same hand for years: the dye went from the edge of the hem. */
const teeWear = (x: number, y: number) => near(x, y, 92, 251, 19, 5.500) * (0.2 + noise(x * 0.5, y * 0.9, 61) * 0.12 + Math.max(0, noise(x * 1.6, y * 1.6, 62)) * 0.14);
const tee: Garment = {
  paint: { tube: ["#6d2003", "#b54305", "#e8650f", "#f5852d", "#ffc585"], weave: "jersey", thread: "#ffbf80", ink: "#421302" },
  detail: [94, 239, 50],
  front(s) {
    s.part({ d: "M45 243C70 252 96 254 121 253C147 254 173 251 197 243L198 249C174 255 147 258 121 257C96 258 70 255.500 44 250Z", tone: -0.27, drop: 0 });
    teeArms(s);
    s.part({
      d: PATTERN.tee.body, drop: 0.6, outline: 0.7, puff: 10, ripple: 0.4, wear: teeWear,
      folds: [
        // it hangs from the two ends of the shoulders and sags between them
        F("52,52,4,1 62,110,10,4 64,180,14,5.400 58,295,17,6.500", 0.5), F("188,54,4,1 178,116,10,3.8 176,184,14,5.200 184,295,17,6.500", -0.5),
        F("104,150,8,.5 104,206,14,3.4 100,295,17,5", 0.35), F("146,170,8,.4 144,220,14,2.8 142,295,17,4.600", -0.35),
        F("193,112,2.6,2.8 174,126,6,2.2 150,128,8,.3", 0.5),
      ],
    });
    teeSeams(s);
    // ribbed neck
    s.part({ d: "M89 13C108 19 133 19 152 13C146 34 134 45 120 45C106 45 95 34 89 13Z", tone: -0.29, puff: 3, drop: 0 });
    s.seam("M92 21C108 27 133 27 149 21", { pucker: 0.4, width: 0.8 });
    s.part({ d: "M82 18C84 14.500 87 12.500 91 12C96 32 106 44 120.500 44C135 44 145 32 150 12C154 12.500 157 14.500 159 18C153 41 139 54 120 54C102 54 88 41 82 18Z", puff: 4, drop: 0.9 });
    s.ribs("M91 12.500C96 32 106 44 120.500 44C135 44 145 32 150 12.500", "M82.500 18C88 41 102 54 120 54C139 54 153 41 158.500 18", 62);
    s.stitch("M81.500 22C87.500 43.500 101.500 56.500 120 56.500C139.500 56.500 153.500 43.500 159.500 22", { len: 1.7, alpha: 0.75 });
  },
  back(s) {
    teeArms(s, true);
    s.part({
      d: "M84 19C70 24 55 30 42 38C40 60 45 86 46 108C45 156 44 206 43 254C68 260 95 262 121 261C148 262 174 259 199 253C198 206 196 156 195 108C196 86 201 61 198 38C185 30 171 24 157 19C143 26 99 26 84 19Z",
      drop: 0.6, outline: 0.7, puff: 10, ripple: 0.4,
      folds: [
        // the cloth swags between the shoulder blades, and the rest falls from there
        F("58,62,4,.5 88,84,9,2.6 121,90,11,3.2 154,84,9,2.4 184,64,4,.5", 0.5), F("70,92,5,.4 98,112,10,1.8 121,116,11,2 146,111,10,1.6 170,94,5,.4", 0.5),
        F("50,113,3,2 66,170,13,4.800 62,295,17,6.200", -0.5), F("192,113,3,2 176,170,13,4.600 180,295,17,6.200", 0.5), F("122,150,8,.4 118,210,14,3.8 118,295,17,5", 0.35),
      ],
    });
    teeSeams(s);
    // tape from shoulder to shoulder
    s.stitch("M47 44C59 37 72 31 84.500 27C108 34 133 34 156.500 27C169 31 182 37 194 44M47.500 46.500C59.500 39.500 72 33.500 84.500 29.500C108 36.500 133 36.500 156.500 29.500C169 33.500 181.500 39.500 193.500 46.500", { len: 1.7, alpha: 0.7 });
    s.part({ d: "M82 18C84 14.500 87 12.500 91 12C108 18 133 18 150 12C154 12.500 157 14.500 159 18C140 28.500 101 28.500 82 18Z", puff: 3.4, drop: 0.7 });
    s.ribs("M91 12.500C108 18.500 133 18.500 150 12.500", "M83 18.500C101 28 140 28 158 18.500", 46);
  },
};

// ---------- mustard linen blouse: it creases the way linen creases ----------
const blouseArms = (s: Sheet, back = false) => {
  const [l, r] = PATTERN.blouse.sleeves!;
  const c = back ? -1 : 1;
  s.part({ d: l, grain: 16, puff: 6, ripple: 0.5, folds: [F("40,46,2,1 26,92,5,3.2 12,150,8,4.4 8,190,9,5", 0.7 * c), F("52,60,2,.8 44,120,5,3 32,195,8,4.4", 0.6 * c), F("55,108,1.6,2.6 42,126,5,2.6 26,140,7,.3", 0.8)] });
  s.part({ d: r, grain: -20, puff: 6, ripple: 0.5, folds: [F("204,48,2,1 218,92,5,3 232,140,8,4.2 238,176,9,5", -0.7 * c), F("192,64,2,.8 200,120,5,3 212,192,8,4.4", -0.6 * c), F("186,108,1.6,2.4 200,118,5,2.4 220,116,6,.3", 0.8)] });
  s.stitch("M0 158.500C9 170.500 25 178.500 44 178M202 175C219 173 233.500 163 240.500 148");
};
const blouseSeams = (s: Sheet) => {
  s.seam("M43.500 37C44 59 51 83 53.500 106", { pucker: 1 });
  s.seam("M196.500 38C196 60 189 83 186.500 106", { pucker: 1 });
  s.stitch("M31.500 230C55 240.500 86 246.500 118 246.500C153 247 186 241.500 211 231");
};
const blouse: Garment = {
  paint: { tube: ["#4a2c04", "#8a5c0b", "#c08c1c", "#d9a93a", "#f3d98e"], weave: "linen", thread: "#ecd28a", ink: "#33200a" },
  detail: [121, 84, 62],
  front(s) {
    s.part({ d: "M31 226C56 238 86 243 118 243C152 244 184 239 209 227L211 234C184 245 152 250 118 249.500C86 250 54 244 29 233Z", tone: -0.25, drop: 0 });
    blouseArms(s);
    s.part({ d: "M80 17.500C100 12.500 141 12.500 160 17.500C152 42 138 66 121 90C104 66 89 42 80 17.500Z", tone: -0.27, puff: 3, drop: 0 });
    s.seam("M83.500 25C102 20.500 139 20.500 156.500 25", { pucker: 0.6, width: 0.8 });
    s.part({
      d: PATTERN.blouse.body, drop: 0.6, outline: 0.7, puff: 7, ripple: 0.5, crumple: 1,
      folds: [
        // flat planes with hard edges: from each shoulder, and from the point of the neck
        F("52,48,1.8,1 62,110,5,4 56,180,9,6 44,290,13,8", 0.75), F("188,50,1.8,1 180,116,5,3.8 186,184,9,5.600 196,290,13,8", -0.75),
        F("120,92,1.4,2.6 106,150,5,4 98,210,9,5 92,290,13,6.500", 0.8), F("123,92,1.4,2 142,160,6,3.6 148,290,13,6", -0.7),
        // pressed in by the day before
        F("187,110,1.6,2.8 172,134,5,2.8 160,168,8,.4", 0.8),
        F("62,172,4,.2 80,182,7,1.500 98,198,7,.2", 0.5), F("194,196,4,.2 178,202,6,1.200 164,212,6,.2", 0.5),
      ],
    });
    blouseSeams(s);
    // the neck is faced: a band as wide as a thumb all the way round
    s.stitch("M75 20.500C86 45 102 71 121 95C139 71 154 45 165.500 20.500");
    s.stitch("M78.800 18.800C89.500 42 104.500 66.500 121 88.500C137 66.500 151.500 42 161.500 18.800", { alpha: 0.6 });
  },
  back(s) {
    blouseArms(s, true);
    s.part({
      d: "M80 17C68 22 54 28 42 36C42 58 50 82 52 104C46 146 37 192 28 236C52 247 84 253 118 253C154 254 187 248 213 237C205 193 194 147 188 104C190 82 198 58 198 37C186 28 172 22 160 17C141 12.500 100 12.500 80 17Z",
      drop: 0.6, outline: 0.7, puff: 7, ripple: 0.5, crumple: 1,
      folds: [
        // everything opens below the darts
        F("87,176,1.4,2.6 80,214,7,5 72,290,12,8", 0.8), F("155,176,1.4,2.6 162,214,7,5 172,290,12,8", -0.8), F("121,140,2,.6 118,200,8,3.8 116,290,12,6", 0.7),
        F("56,112,1.8,1.4 54,170,7,4.4 40,290,12,7", -0.7), F("186,112,1.8,1.4 190,170,7,4.4 204,290,12,7", 0.7),
        // where one sits down
        F("92,208,3,.2 106,204,5,1.500 118,207,4,.2", 0.6), F("123,220,3,.2 138,215,5,1.500 153,219,4,.2", 0.6),
        F("186,110,1.6,2.4 172,130,5,2.2 160,152,7,.3", 0.8),
      ],
    });
    // two darts take the waist in; the middle is a seam
    for (const x of [87, 155]) s.seam(`M${x} 96C${x + (x < 121 ? 1.4 : -1.4)} 124 ${x + (x < 121 ? 1.4 : -1.4)} 150 ${x} 178`, { pucker: 0.8, width: 1.2 });
    s.seam("M121 15C121.500 100 120 176 118.500 251", { pucker: 0.7, width: 0.85 });
    blouseSeams(s);
    s.stitch("M78 23C100 18.500 141 18.500 162 23M79 20.500C100 16 141 16 161.500 20.500", { alpha: 0.75 });
  },
};

// ---------- faded jeans: stiff legs that break at the knee ----------
/** Thighs and knees go first, then every edge that rubs. */
const faded = (x: number, y: number) => {
  const mid = y < 110 ? 0 : (y - 110) * 0.02;
  const thighs = Math.max(near(x, y, 89 - mid, 140, 13, 58), near(x, y, 153 + mid * 1.4, 142, 13, 56));
  const knees = near(x, y, 85, 202, 15, 20) + near(x, y, 161, 204, 15, 20);
  // where it folded at the hip every day, the ridges went pale and the hollows did not
  const lines = [[96, 0.2], [104, 0.24], [113, 0.18]].reduce((v, [c, a]) => v + Math.exp(-(((y - c - Math.abs(x - 121) * -0.14 - noise(x * 0.09, c, 74) * 2.4) / 1.8) ** 2)) * a, 0) * Math.exp(-(((Math.abs(x - 121) - 24) / 17) ** 2));
  return (thighs * 0.19 + knees * 0.1) * (0.86 + noise(x * 0.25, y * 0.07, 71) * 0.3) + lines * 0.6 + Math.max(0, (y - 284) / 12) * 0.12 - 0.03;
};
const seat = (x: number, y: number) => (near(x, y, 90, 124, 18, 26) + near(x, y, 152, 124, 18, 26)) * 0.15 + (near(x, y, 87, 200, 14, 44) + near(x, y, 160, 200, 14, 44)) * 0.08 + Math.max(0, (y - 284) / 12) * 0.14;
const WAIST = "M75 17C100 21 141 21 166 17C168 23 169 29 170 35C141 39.500 100 39.500 71 35C72 29 73 23 75 17Z";
const loop = (s: Sheet, x: number, lean = 0) => {
  s.part({ d: `M${x - 2.8} 15.500C${x - 1} 15 ${x + 1} 15 ${x + 2.8} 15.500L${x + 2.6 + lean} 39.500C${x + 1} 40 ${x - 1} 40 ${x - 2.6 + lean} 39.500Z`, puff: 2, drop: 0.7, tone: 0.05 });
  s.stitch(`M${x - 1.2} 17V38M${x + 1.2} 17V38`, { len: 1.6, gap: 0.8 });
};
const jeansHems = "M59.500 287.500C74 292.500 93 294 110.500 291M141 284C157 288 176 286.500 189.500 279.500";
const jeans: Garment = {
  paint: { tube: ["#121b2c", "#2b3e5a", "#4d6a8e", "#87a3be", "#dde7ec"], weave: "denim", thread: "#d9a25a", ink: "#0d1424" },
  detail: [144, 82, 78],
  front(s) {
    const [l, r] = PATTERN.jeans.legs!;
    s.part({
      d: l, puff: 9, wear: faded, ripple: 0.2, grain: 1,
      folds: [
        // the clip pulls the hip, the crotch pulls back
        F("119,100,1.6,2.4 104,107,3,2 84,103,3,.3", 0.6), F("120,112,1.6,2 104,122,3.4,1.6 84,122,3.4,.3", 0.6),
        // one long pipe down the front of the leg, broken at the knee
        F("76,112,3,.6 78,150,7,2.4 77,188,7,2", 0.5), F("75,222,6,1.6 78,256,8,3 78,310,9,3.4", 0.5),
        F("113,190,1.4,2.8 98,197,3,3 74,192,3.4,.8", 0.8), F("59,204,1.4,2.2 76,211,3,2.8 100,208,3.4,.6", 0.8), F("112,216,1.4,2 98,222,3,2 80,219,3.4,.4", 0.8),
      ],
    });
    s.part({
      d: r, puff: 9, wear: faded, ripple: 0.2, grain: -4, drop: 0.7,
      folds: [
        F("122,102,1.6,2.4 138,110,3,1.8 158,105,3,.3", 0.6), F("122,116,1.6,1.8 138,127,3.4,1.4 156,126,3.4,.3", 0.6),
        F("168,110,3,.6 168,150,7,2.6 172,190,7,2", -0.5), F("172,224,6,1.4 174,256,8,2.8 178,305,9,3.400", -0.5),
        F("183,186,1.4,2.8 166,196,3,3 142,194,3.4,.7", 0.8), F("130,206,1.4,2.2 150,213,3,2.8 174,208,3.4,.7", 0.8), F("185,220,1.4,1.6 170,225,3,1.8 154,222,3.4,.4", 0.8),
      ],
    });
    // the pocket bags show between the curved edge and the side seam
    s.part({ d: "M73 34C72 46 68 58 65 71C77 71 88 62 91 36Z", tone: -0.08, puff: 2, drop: 0, outline: 0.5 });
    s.part({ d: "M168 34C169.500 46 173 58 176 71C164 71 153 62 150 36Z", tone: -0.1, puff: 2, drop: 0, outline: 0.5 });
    s.seam("M92 34C90 56 80 68 65 71.500", { pucker: 0.8 });
    s.seam("M149 34C151 56 161 68 176 71.500", { pucker: 0.8 });
    s.stitch("M94.300 35C92.500 58 82 70.500 66 74M96.500 35C94.500 60 83 73 67 76.500M146.700 35C148.500 58 159 70.500 175 74M144.500 35C146.500 60 158 73 174 76.500");
    // fly
    s.seam("M121 34C121.500 60 121 86 121 108", { pucker: 1 });
    s.stitch("M135.500 35C136 58 135 78 122.500 92M133.300 35C133.700 57 132.700 75 122.500 88M118.500 96C118.500 101 118.500 104 118 108");
    // the raised side seams are paler, the inner ones are sewn twice
    s.stroke("M77 36C74 54 67 66 66 80C63 130 61 210 60 291M164.500 36C168 54 174 66 175 80C179.500 130 184.500 206 187.500 283", { color: s.paint.tube[3], width: 1.1, alpha: 0.4 });
    s.stitch("M118.500 110C114.500 168 110.500 232 107.500 293M124 110C130.500 168 138.500 230 144.500 286", { alpha: 0.75 });
    s.stitch(jeansHems, { width: 0.75 });
    // waistband, loops, button, rivets
    s.part({ d: WAIST, puff: 3.4, drop: 0.8, wear: (_x, y) => near(0, y, 0, 18, 1, 3) * 0.12 });
    s.stitch("M75.500 20C100 23.800 141 23.800 166 20M72.500 33C100 37 141 37 168.500 33");
    s.stroke("M121.500 20.500C122.500 26 122.500 32 121.500 37.500", { width: 1, alpha: 0.7 });
    loop(s, 88, -0.4);
    loop(s, 152, 0.4);
    const copper = { fill: "#d39a57", rim: "#8d5a2a", shade: "#5a3617", thread: "#e9bd84", holes: 0 };
    s.button(126.500, 28.500, 3.7, copper);
    for (const [x, y] of [[91.500, 40], [69.500, 69], [149.800, 40], [171.500, 69]]) s.button(x, y, 1.25, { ...copper, fill: "#d08e4d" });
  },
  back(s) {
    const [l, r] = PATTERN.jeans.legs!;
    s.part({
      d: l, puff: 9, wear: seat, grain: 1,
      folds: [
        // it bags under the seat and wrinkles behind the knee, which bends the other way
        F("119,120,1.6,2.2 100,133,3.4,2.4 76,130,3.4,.6", 0.7), F("118,136,1.6,1.4 100,148,3.4,1.6 80,146,3.4,.3", 0.7),
        F("113,186,1.4,2 96,190,3,2.6 74,186,3,.3", 0.8), F("60,194,1.6,2.8 80,201,3.4,3.2 104,197,3,.8", 0.8), F("112,206,1.4,2.2 98,214,3.4,2.4 78,214,3.4,.3", 0.7), F("60,216,1.4,1.4 72,221,3,1.6 88,219,3,.2", 0.7),
        F("88,226,6,1.2 88,262,8,2.8 88,310,9,3.200", 0.5),
      ],
    });
    s.part({
      d: r, puff: 9, wear: seat, grain: -4, drop: 0.7,
      folds: [
        F("124,122,1.6,2 144,136,3.4,2.2 168,130,3.4,.6", 0.7), F("126,138,1.6,1.2 146,150,3.4,1.4 166,146,3.4,.3", 0.7),
        F("184,184,1.6,2.6 166,192,3.4,3 142,189,3,.6", 0.8), F("130,198,1.4,2 146,205,3,2.6 168,203,3.4,.3", 0.8), F("186,208,1.4,2 168,216,3.4,2.200 148,214,3,.3", 0.7),
        F("164,226,6,1 166,262,8,2.8 170,305,9,3.200", -0.5),
      ],
    });
    s.seam("M121 34C121.500 60 121 86 121 108", { pucker: 1.2 });
    s.stitch("M118.500 40C119 62 118.500 86 118 110M116.300 40C116.800 62 116.300 84 116 100");
    // the piece over the seat dips in the middle
    s.part({ d: "M71 34C69.500 40 69 44 68 48.500C86 56 104 61 121 63C138 61 156 56 174 48.500C172.500 44 171.500 40 170 34C141 39 100 39 71 34Z", puff: 1.6, drop: 0.5, tone: -0.03, outline: 0.7 });
    s.stitch("M68.500 45.500C86 53 104 58 121 60C138 58 156 53 173.500 45.500M69 43.300C86 50.800 104 55.800 121 57.800C138 55.800 156 50.800 173 43.300");
    // pockets: the mouth and the lower corners rubbed pale, the cloth beside them still dark
    const rubbed = (x: number, y: number) => {
      const c = x < 121 ? 91 : 151, out = Math.abs(x - c);
      return near(x, y, c, 100, 11, 12) * 0.12 + Math.max(0, 1 - Math.abs(y - 77) / 3) * 0.16 + near(out, y, 13, 109, 5, 7) * 0.2;
    };
    for (const d of ["M75 72C86 74 97 76 108 78C108 90 107 101 106 111C101 115 96 117 91 119C85 115 79 111 74 106C74 95 74 84 75 72Z", "M167 72C156 74 145 76 134 78C134 90 135 101 136 111C141 115 146 117 151 119C157 115 163 111 168 106C168 95 168 84 167 72Z"])
      s.part({ d, puff: 2.4, drop: 1, wear: rubbed, folds: d.startsWith("M75") ? [F("77,80,4,.4 92,84,5,1.8 107,82,4,.4", 0.6)] : [] });
    s.stitch("M77 76.500C87 78.500 97 80 106 81.800M76.800 79C87 81 97 82.500 106 84.300M76.500 82C76 91 76 98 76 105C81 109.500 86 113.500 91 116.500C96 114.500 100.500 112.500 104.300 109.500C105 101 105.700 93 106 85");
    s.stitch("M165 76.500C155 78.500 145 80 136 81.800M165.200 79C155 81 145 82.500 136 84.300M165.500 82C166 91 166 98 166 105C161 109.500 156 113.500 151 116.500C146 114.500 141.500 112.500 137.700 109.500C137 101 136.300 93 136 85");
    const copper = { fill: "#d08e4d", rim: "#8d5a2a", shade: "#5a3617", holes: 0 };
    for (const [x, y] of [[77, 75], [106, 80.500], [165, 75], [136, 80.500]]) s.button(x, y, 1.2, copper);
    s.stitch("M118.500 114C114.500 168 110.500 232 107.500 293M124 114C130.500 168 138.500 230 144.500 286", { alpha: 0.5 });
    s.stitch(jeansHems, { width: 0.75 });
    // no label: the cloth it covered never faded, and the holes of its thread are still there
    const covered = (x: number, y: number) => (x > 131 && x < 149 && y > 21.500 && y < 33.500 ? -0.13 : 0);
    s.part({ d: WAIST, puff: 3.4, drop: 0.8, wear: (x, y) => near(0, y, 0, 18, 1, 3) * 0.12 + covered(x, y) });
    s.stitch("M75.500 20C100 23.800 141 23.800 166 20M72.500 33C100 37 141 37 168.500 33");
    for (const x of [84, 121, 157]) loop(s, x);
  },
};

export const GARMENTS: Record<GarmentCut, Garment> = { shirt, henley, polo, tee, blouse, jeans };
