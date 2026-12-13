// The sewing pattern of each garment as plain data. components/Piece.tsx draws
// it as SVG and three/art.ts paints the same thing on a texture.
import type { ClothCut, GarmentCut } from "./cutouts";

export const PHOTO = "/seed/mesa.jpg";
/** x, y, width, height of the block every garment is drawn on */
export const BLOCK = [-12, -38, 264, 348] as const;
export const HOOK = "M120 18V2C120 -8 131 -10 131 -20C131 -30 111 -31 111 -19";

// Panels on a 240x300 block, sewn from the photographed cloth.
const PANELS: Record<GarmentCut, { left: string; right: string; sleeveL?: string; sleeveR?: string }> = {
  shirt: {
    left: "M88 20L121 44V276Q90 284 58 274L64 112L56 38Z",
    right: "M152 20L119 44V276Q150 284 182 274L176 112L184 38Z",
    sleeveL: "M58 36Q44 42 38 62L12 218L46 226L67 112Z",
    sleeveR: "M182 36Q196 42 202 62L228 218L194 226L173 112Z",
  },
  henley: {
    left: "M92 20Q104 34 121 36V272Q90 280 60 270L66 110L58 36Z",
    right: "M148 20Q136 34 119 36V272Q150 280 180 270L174 110L182 36Z",
    sleeveL: "M60 34Q44 40 38 60L20 214L52 220L68 110Z",
    sleeveR: "M180 34Q196 40 202 60L220 214L188 220L172 110Z",
  },
  polo: {
    left: "M90 20L121 46V258Q92 264 62 256L64 112L56 36Z",
    right: "M150 20L119 46V258Q148 264 178 256L176 112L184 36Z",
    sleeveL: "M58 34Q42 42 34 60L14 116L56 132L66 108Z",
    sleeveR: "M182 34Q198 42 206 60L226 116L184 132L174 108Z",
  },
  tee: {
    left: "M86 20Q98 46 121 48V262Q90 268 56 260L60 112L52 36Z",
    right: "M154 20Q142 46 119 48V262Q150 268 184 260L180 112L188 36Z",
    sleeveL: "M54 34Q38 42 28 60L4 116L50 136L62 110Z",
    sleeveR: "M186 34Q202 42 212 60L236 116L190 136L178 110Z",
  },
  blouse: {
    left: "M82 20L121 78V250Q86 262 48 246L60 112L54 34Z",
    right: "M158 20L119 78V250Q154 262 192 246L180 112L186 34Z",
    sleeveL: "M56 32Q36 42 26 70L2 176Q22 196 48 186L64 110Z",
    sleeveR: "M184 32Q204 42 214 70L238 176Q218 196 192 186L176 110Z",
  },
  jeans: {
    left: "M66 18L121 22V96L112 292L52 288L58 110Z",
    right: "M174 18L119 22V96L128 292L188 288L182 110Z",
  },
};

// The body in one piece: the front of what has no opening from neck to hem, and every back.
const FRONT: Partial<Record<GarmentCut, string>> = {
  henley: "M92 20Q104 34 120 36Q136 34 148 20L182 36L174 110L180 270Q150 280 120 272Q90 280 60 270L66 110L58 36Z",
  polo: "M90 20L120 46L150 20L184 36L176 112L178 256Q148 264 120 258Q92 264 62 256L64 112L56 36Z",
  tee: "M86 20Q98 46 120 48Q142 46 154 20L188 36L180 112L184 260Q150 268 120 262Q90 268 56 260L60 112L52 36Z",
  blouse: "M82 20L120 78L158 20L186 34L180 112L192 246Q154 262 120 250Q86 262 48 246L60 112L54 34Z",
};
const BACK: Record<GarmentCut, string> = {
  shirt: "M88 20Q120 28 152 20L184 38L176 112L182 274Q150 284 120 276Q90 284 58 274L64 112L56 38Z",
  henley: "M92 20Q120 28 148 20L182 36L174 110L180 270Q150 280 120 272Q90 280 60 270L66 110L58 36Z",
  polo: "M90 20Q120 28 150 20L184 36L176 112L178 256Q148 264 120 258Q92 264 62 256L64 112L56 36Z",
  tee: "M86 20Q120 30 154 20L188 36L180 112L184 260Q150 268 120 262Q90 268 56 260L60 112L52 36Z",
  blouse: "M82 20Q120 32 158 20L186 34L180 112L192 246Q154 262 120 250Q86 262 48 246L60 112L54 34Z",
  jeans: "M66 18H174L182 110L188 288H52L58 110Z",
};

/** The inside of the back, seen through the neck. */
export const INSIDE: Partial<Record<GarmentCut, string>> = {
  tee: "M86 19Q120 30 154 19Q140 50 120 50Q100 50 86 19Z",
  blouse: "M82 20Q120 32 158 20L120 79Z",
};

/** Collars and neckbands sit over the panels, in the same cloth, one tone darker. */
export const COLLAR: Partial<Record<GarmentCut, string>> = {
  shirt: "M88 20Q120 10 152 20L160 26L138 58L120 43L102 58L80 26Z",
  henley: "M90 18Q120 8 150 18L148 24Q136 38 120 38Q104 38 92 24Z",
  polo: "M88 20Q120 10 152 20L158 30L134 60L120 45L106 60L82 30Z",
  tee: "M84 19Q98 52 120 52Q142 52 156 19L150 18Q138 42 120 42Q102 42 90 18Z",
};

/** One line of the drawing. Colour "thread" is the thread of that garment; a dash makes it a stitch. */
export interface Line {
  d: string;
  color: string;
  width: number;
  opacity?: number;
  dash?: boolean;
}
export interface Dot {
  x: number;
  y: number;
  r: number;
  fill: string;
  line?: string;
}

const CREASE = "rgb(38 10 28 / .38)";
const seam = (d: string, width = 1.4, color = CREASE): Line => ({ d, color, width });
const stitch = (d: string, opacity = 0.75): Line => ({ d, color: "thread", width: 1.2, opacity, dash: true });
const buttons = (ys: number[]): Dot[] => ys.map((y) => ({ x: 120, y, r: 3.4, fill: "#f4efe6", line: "rgb(38 10 28 / .45)" }));

export const DETAILS: Record<GarmentCut, { lines: Line[]; dots: Dot[] }> = {
  shirt: { lines: [seam("M120 46V276"), stitch("M112 50V276M128 50V276M62 266Q90 275 120 270Q150 275 178 266")], dots: buttons([62, 98, 134, 170, 206, 242]) },
  henley: { lines: [seam("M120 38V118"), stitch("M111 38V124H129V38M64 261Q92 270 120 266Q148 270 176 261")], dots: buttons([52, 76, 100]) },
  polo: { lines: [seam("M120 46V112"), stitch("M111 52V116H129V52M66 248Q92 255 120 252Q148 255 174 248M20 108L58 123M220 108L182 123")], dots: buttons([64, 90]) },
  tee: { lines: [stitch("M60 252Q90 259 120 256Q150 259 180 252M10 108L53 127M230 108L187 127")], dots: [] },
  blouse: { lines: [stitch("M120 84V250M54 238Q86 252 120 246Q154 252 186 238M6 168Q24 186 49 177M234 168Q216 186 191 177")], dots: [] },
  jeans: {
    lines: [
      seam("M64 34L176 34M120 34V96M120 96L110 290M120 96L130 290", 1.6, "rgb(20 24 40 / .45)"),
      stitch("M65 38H175M124 38V84Q124 92 120 96M70 40Q76 66 60 72M170 40Q164 66 180 72M55 280L112 284M128 284L185 280", 1),
    ],
    dots: [{ x: 120, y: 27, r: 3.6, fill: "#c98e45" }],
  },
};

/** The same from behind: the neckband goes straight across. */
const BAND = "M88 20Q120 11 152 20L157 27Q120 41 83 27Z";
export const COLLAR_BACK: Partial<Record<GarmentCut, string>> = { shirt: BAND, henley: "M90 18Q120 10 150 18L151 23Q120 34 89 23Z", polo: BAND, tee: "M86 20Q120 30 154 20L151 17Q120 25 89 17Z" };
export const DETAILS_BACK: Record<GarmentCut, Line[]> = {
  shirt: [seam("M59 66Q120 74 181 66"), stitch("M59 69Q120 77 181 69M62 266Q90 275 120 270Q150 275 178 266")],
  henley: [stitch("M64 261Q92 270 120 266Q148 270 176 261")],
  polo: [seam("M59 60Q120 68 181 60"), stitch("M66 248Q92 255 120 252Q148 255 174 248M20 108L58 123M220 108L182 123")],
  tee: [stitch("M60 252Q90 259 120 256Q150 259 180 252M10 108L53 127M230 108L187 127")],
  blouse: [stitch("M54 238Q86 252 120 246Q154 252 186 238M6 168Q24 186 49 177M234 168Q216 186 191 177")],
  jeans: [
    seam("M64 34L176 34M62 56L120 64L178 56M120 34V96M120 96L110 290M120 96L130 290", 1.6, "rgb(20 24 40 / .45)"),
    stitch("M65 38H175M62 59L120 67L178 59M70 72H108V100L89 109L70 100ZM132 72H170V100L151 109L132 100ZM55 280L112 284M128 284L185 280", 1),
  ],
};

/** Size of a swatch on the block: one covers a whole body. */
export const SWATCH = [264, 308] as const;

/** The panels of one side of the garment, in the order they are laid down. `at` is where the corner of the cloth goes, `turn` how it leans. */
export function panelsOf(cut: ClothCut, back = false): { d: string; at: [number, number]; turn: number }[] {
  const p = PANELS[cut.cut];
  const out: { d: string; at: [number, number]; turn: number }[] = [];
  if (p.sleeveL && p.sleeveR) out.push({ d: p.sleeveL, at: [-40, 0], turn: -12 }, { d: p.sleeveR, at: [22, -55], turn: 12 });
  const whole = cut.cut === "jeans" ? undefined : back ? BACK[cut.cut] : FRONT[cut.cut];
  if (whole) out.push({ d: whole, at: [-12, 0], turn: 0 });
  else out.push({ d: p.left, at: [-12, 0], turn: 0 }, { d: p.right, at: [2, -14], turn: 0 });
  return out;
}

/** The outline of every part that gets its own thickness in three/garment.ts. */
export function shellOf(cut: ClothCut): { body: string; sleeves?: [string, string]; legs?: [string, string] } {
  const p = PANELS[cut.cut];
  if (cut.cut === "jeans") return { body: BACK.jeans, legs: [p.left, p.right] };
  return { body: BACK[cut.cut] + (COLLAR[cut.cut] ?? ""), sleeves: p.sleeveL && p.sleeveR ? [p.sleeveL, p.sleeveR] : undefined };
}
