// The outline of each garment on a 264x348 block. The garments themselves are drawn by
// scripts/pecas (npm run draw:pecas) into public/seed; the page adds the die-cut edge
// around these outlines, and three/garment.ts sews them into something with a belly.
import type { ClothCut, GarmentCut } from "./cutouts";

/** public/seed/mesa.jpg, the same picture in a lighter file */
export const PHOTO = "/seed/mesa.webp";
/** x, y, width, height of the block every garment is drawn on */
export const BLOCK = [-12, -38, 264, 348] as const;
export const HOOK = "M120 18V2C120 -8 131 -10 131 -20C131 -30 111 -31 111 -19";

interface Outline {
  body: string;
  sleeves?: [left: string, right: string];
  legs?: [left: string, right: string];
  /** whatever stands out of the body at the neck */
  collar?: string;
}

/**
 * Nobody hangs a second-hand piece straight. One shoulder sits lower (tilt), and the cloth below drifts
 * to a side as it falls (sway, in units at the hem). The drawing and its outline go through the same lean.
 */
const LEAN: Record<GarmentCut, readonly [tilt: number, sway: number]> = {
  shirt: [0.03, 3],
  henley: [-0.034, -3],
  polo: [0.018, 2],
  tee: [-0.026, 3],
  blouse: [0.036, -4],
  jeans: [0.014, -4],
};
export const hang = (cut: GarmentCut, x: number, y: number): [number, number] => {
  const [tilt, sway] = LEAN[cut];
  return [x + sway * Math.max(0, (y - 18) / 240) ** 1.5, y + tilt * (x - 120)];
};
const hung = (cut: GarmentCut, d: string) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => hang(cut, +x, +y).map((v) => v.toFixed(1)).join(" "));

// The pattern, before it is hung. No two share a line, and no sleeve is the mirror of the other.
export const PATTERN: Record<GarmentCut, Outline> = {
  // M, straight, with cuffs and a collar with leaves; the right sleeve keeps the bend of an elbow
  shirt: {
    body: "M95 23C82 28 66 33 52 40C49 62 53 88 54 110C53 156 51 208 50 262C74 268 98 269 121 268C146 269 168 267 191 261C190 208 188 156 187 110C188 88 192 62 188 41C174 33 158 28 147 23C138 31 104 31 95 23Z",
    sleeves: [
      "M54 39C42 42 34 52 31 68C26 104 20 146 14 188C12 202 10 220 9 234C19 241 35 243 47 240C49 226 51 212 52 199C55 168 57 136 58 108C56 86 53 62 54 39Z",
      "M187 40C201 43 209 54 213 70C220 98 231 128 235 152C236 172 232 194 228 210C227 218 226 226 225 233C215 239 201 239 191 234C192 222 193 210 195 200C198 184 200 168 198 153C194 138 188 122 184 108C185 86 189 62 187 40Z",
    ],
    collar: "M97 16C108 9 133 9 145 16C153 19 159 24 163 29C159 43 151 56 142 66C134 61 127 55 121 49C115 55 107 61 99 66C90 56 82 43 78 30C83 24 90 19 97 16Z",
  },
  // G, full, round shirt tails and a stand-up band; the left elbow stands out
  henley: {
    body: "M97 24C81 27 63 33 49 41C46 62 51 88 53 112C51 156 48 200 45 238C50 252 66 263 86 268C110 274 134 274 158 268C178 262 192 251 197 237C193 199 190 156 188 112C190 88 195 62 191 42C176 33 159 27 144 24C137 32 104 32 97 24Z",
    sleeves: [
      "M51 40C37 45 29 56 25 72C17 102 7 128 3 150C2 168 5 190 8 206C8 214 9 222 10 229C19 234 33 234 42 229C42 220 41 212 40 203C38 186 36 168 39 154C45 138 52 126 56 112C54 88 49 62 51 40Z",
      "M190 41C203 45 210 56 214 72C220 104 226 140 230 176C231 190 232 206 232 219C223 226 209 227 199 223C197 211 196 199 195 187C192 162 188 136 185 113C187 88 192 64 190 41Z",
    ],
    collar: "M96 24C95 19 96 15 98 12C110 7 131 7 143 12C146 16 147 20 146 25C143 33 134 38 126 40L125 44L117 44L116 40C107 38 99 33 96 24Z",
  },
  // P, short and narrow, with side vents
  polo: {
    body: "M93 23C82 27 71 31 60 37C58 58 62 80 63 102C62 142 61 186 59 230C79 236 100 238 121 237C143 238 163 236 183 229C181 186 179 142 178 102C179 80 184 58 181 37C171 31 159 27 148 23C139 30 102 30 93 23Z",
    sleeves: [
      "M62 36C50 40 43 48 39 60C34 78 29 96 25 114C34 123 49 127 62 126C64 117 65 109 66 101C65 80 60 57 62 36Z",
      "M179 36C192 39 200 48 205 60C212 77 219 94 225 110C217 120 202 126 188 127C183 118 178 109 175 101C176 80 181 57 179 36Z",
    ],
    collar: "M97 17C108 11 133 11 144 17C151 20 156 25 159 31C156 43 150 53 142 62C134 58 127 52 121 47C115 52 108 58 100 62C92 53 85 43 82 31C86 25 91 20 97 17Z",
  },
  // M, heavy and boxy, dropped shoulders
  tee: {
    body: "M84 19C70 24 55 30 42 38C40 60 45 86 46 108C45 156 44 206 43 254C68 260 95 262 121 261C148 262 174 259 199 253C198 206 196 156 195 108C196 86 201 61 198 38C185 30 171 24 157 19C151 38 137 48 120 48C104 48 90 38 84 19Z",
    sleeves: [
      "M45 37C32 41 24 51 19 65C13 86 7 108 3 128C13 138 31 143 46 142C48 130 49 119 50 108C48 85 43 60 45 37Z",
      "M195 37C208 41 217 51 223 65C231 84 236 102 240 118C231 130 215 137 200 138C196 127 193 117 191 107C193 84 197 60 195 37Z",
    ],
    collar: "M82 18C84 14 88 12 91 12C108 17 133 17 150 12C154 12 157 14 159 18C153 41 139 54 120 54C102 54 88 41 82 18Z",
  },
  // GG, wide linen with a deep neck and sleeves cut like bells
  blouse: {
    body: "M80 17C68 22 54 28 42 36C42 58 50 82 52 104C46 146 37 192 28 236C52 247 84 253 118 253C154 254 187 248 213 237C205 193 194 147 188 104C190 82 198 58 198 37C186 28 172 22 160 17C150 40 136 64 121 86C105 64 90 40 80 17Z",
    sleeves: [
      "M45 35C31 41 23 53 18 69C11 98 4 132 -2 164C7 177 25 185 43 184C49 160 54 132 56 106C53 82 44 58 45 35Z",
      "M195 36C209 41 217 53 223 69C231 97 238 125 243 151C236 167 220 178 202 180C194 158 188 132 184 106C187 82 196 58 195 36Z",
    ],
    collar: "M80 17C100 12 141 12 160 17C150 40 136 64 121 86C105 64 90 40 80 17Z",
  },
  // 40, high waist, straight leg; one leg swings out
  jeans: {
    body: "M75 17C100 21 141 21 166 17C169 34 174 52 177 72C182 120 188 204 191 285C177 292 157 294 141 290C134 230 127 166 121 106C117 166 114 232 111 297C94 300 72 298 57 293C58 206 60 120 64 72C67 52 72 34 75 17Z",
    legs: [
      "M75 17C90 20 106 20 122 20L122 108C118 166 114 232 111 297C94 300 72 298 57 293C58 206 60 120 64 72C67 52 72 34 75 17Z",
      "M166 17C151 20 135 20 119 20L119 108C126 166 134 230 141 290C157 294 177 292 191 285C188 204 182 120 177 72C174 52 169 34 166 17Z",
    ],
  },
};
const OUTLINES = Object.fromEntries(
  (Object.keys(PATTERN) as GarmentCut[]).map((cut) => {
    const { body, sleeves, legs, collar } = PATTERN[cut];
    const both = (p?: [string, string]) => p?.map((d) => hung(cut, d)) as [string, string] | undefined;
    return [cut, { body: hung(cut, body), sleeves: both(sleeves), legs: both(legs), collar: collar && hung(cut, collar) }];
  }),
) as Record<GarmentCut, Outline>;

/** Everything the white edge runs around. */
export const silhouette = (cut: ClothCut): string[] => {
  const o = OUTLINES[cut.cut];
  return [...(o.sleeves ?? []), o.body, ...(o.collar ? [o.collar] : [])];
};

/** The outline of every part that gets its own thickness in three/garment.ts. */
export function shellOf(cut: ClothCut): { body: string; sleeves?: [string, string]; legs?: [string, string] } {
  const { body, collar = "", sleeves, legs } = OUTLINES[cut.cut];
  return { body: body + collar, sleeves, legs };
}
