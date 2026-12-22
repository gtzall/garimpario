// The outline of each garment on a 264x348 block. The garments themselves are drawn by
// scripts/pecas (npm run draw:pecas) into public/seed; the page adds the die-cut edge
// around these outlines, and three/garment.ts sews them into something with a belly.
import type { ClothCut, GarmentCut } from "./cutouts";

export const PHOTO = "/seed/mesa.jpg";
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

// No two of them share a line: each piece has its own size, cut and way of hanging.
export const OUTLINES: Record<GarmentCut, Outline> = {
  // M, straight, with cuffs and a collar with leaves
  shirt: {
    body: "M95 23C84 28 70 32 58 38C56 60 62 86 64 106C63 150 61 200 60 247C79 252 100 253 121 252C143 253 164 251 182 246C182 200 178 150 176 106C178 86 184 62 182 40C170 33 157 28 147 23C138 31 104 31 95 23Z",
    sleeves: [
      "M60 37C46 41 39 53 36 70C30 108 21 152 12 206C10 218 8 227 8 235C17 241 31 244 42 241C44 230 47 219 49 209C56 178 63 142 67 106C64 84 58 60 60 37Z",
      "M180 38C194 42 201 54 204 71C209 109 219 150 230 201C232 213 235 222 236 230C227 237 214 241 203 239C200 228 196 218 193 207C185 178 177 143 173 106C176 85 182 60 180 38Z",
    ],
    collar: "M97 16C108 9 133 9 145 16C153 19 159 24 163 29C159 43 151 56 142 66C134 61 127 55 121 49C115 55 107 61 99 66C90 56 82 43 78 30C83 24 90 19 97 16Z",
  },
  // G, full, round shirt tails and a stand-up band
  henley: {
    body: "M97 24C82 27 66 33 53 41C50 62 56 88 58 112C55 156 51 200 47 238C52 250 66 259 84 264C108 270 135 270 158 264C176 259 189 249 194 237C189 199 185 156 182 112C184 88 190 63 187 42C174 33 158 27 144 24C137 32 104 32 97 24Z",
    sleeves: [
      "M55 40C41 46 33 58 29 76C23 112 15 148 6 190C3 201 1 211 1 219C7 224 20 227 29 225C32 217 35 208 38 199C48 172 57 142 61 114C58 88 52 62 55 40Z",
      "M185 41C198 46 206 58 210 75C218 104 224 138 232 176C236 189 240 200 241 209C235 216 222 220 212 218C208 209 205 200 202 191C192 166 183 140 179 114C182 88 188 63 185 41Z",
    ],
    collar: "M96 24C95 19 96 15 98 12C110 7 131 7 143 12C146 16 147 20 146 25C143 33 134 38 126 40L125 44L117 44L116 40C107 38 99 33 96 24Z",
  },
  // P, short and narrow, with side vents
  polo: {
    body: "M93 23C84 27 75 31 67 36C66 58 70 80 71 101C70 140 69 182 67 224C83 229 101 231 121 230C141 231 158 229 174 224C172 183 170 141 170 101C171 80 175 58 174 36C166 31 157 27 148 23C139 30 102 30 93 23Z",
    sleeves: [
      "M69 35C57 39 50 47 45 58C38 75 31 92 25 108C33 117 47 123 60 125C65 116 70 108 74 101C73 80 67 57 69 35Z",
      "M172 35C184 38 191 46 196 57C204 73 212 89 219 104C212 114 198 121 185 124C179 116 173 108 168 101C169 80 174 57 172 35Z",
    ],
    collar: "M97 17C108 11 133 11 144 17C151 20 156 25 159 31C156 43 150 53 142 62C134 58 127 52 121 47C115 52 108 58 100 62C92 53 85 43 82 31C86 25 91 20 97 17Z",
  },
  // M, heavy and boxy, dropped shoulders
  tee: {
    body: "M84 19C72 24 58 30 46 38C46 60 52 84 53 106C52 150 50 196 49 246C72 251 96 253 121 252C146 253 170 250 192 245C191 196 189 150 188 106C189 84 195 61 194 38C182 30 169 24 157 19C151 38 137 48 120 48C104 48 90 38 84 19Z",
    sleeves: [
      "M49 37C36 41 27 51 21 65C14 83 6 101 -1 119C9 129 27 136 43 138C49 127 54 117 57 107C55 84 49 60 49 37Z",
      "M191 37C205 41 213 50 220 63C228 81 235 99 241 115C232 126 214 134 198 137C192 127 187 117 184 107C186 84 192 60 191 37Z",
    ],
    collar: "M82 18C84 14 88 12 91 12C108 17 133 17 150 12C154 12 157 14 159 18C153 41 139 54 120 54C102 54 88 41 82 18Z",
  },
  // GG, wide linen with a deep neck and sleeves cut like bells
  blouse: {
    body: "M80 17C68 22 54 28 42 36C42 58 50 82 52 104C46 146 37 192 28 236C52 247 84 253 118 253C154 254 187 248 213 237C205 193 194 147 188 104C190 82 198 58 198 37C186 28 172 22 160 17C150 40 136 64 121 86C105 64 90 40 80 17Z",
    sleeves: [
      "M45 35C31 41 23 53 17 69C9 99 0 131 -8 162C1 175 20 184 40 185C47 160 53 132 56 106C53 82 44 58 45 35Z",
      "M195 36C209 41 217 53 223 69C231 97 240 126 248 155C240 170 222 180 202 182C194 158 188 132 184 106C187 82 196 58 195 36Z",
    ],
  },
  // 40, high waist, straight leg
  jeans: {
    body: "M75 17C100 21 141 21 166 17C169 34 174 52 177 72C181 120 184 206 186 293C171 298 150 299 134 296C130 232 126 166 121 106C116 166 112 232 108 297C91 300 70 298 55 293C57 206 60 120 64 72C67 52 72 34 75 17Z",
    legs: [
      "M75 17C90 20 106 20 122 20L122 108C117 166 112 232 108 297C91 300 70 298 55 293C57 206 60 120 64 72C67 52 72 34 75 17Z",
      "M166 17C151 20 135 20 119 20L119 108C124 166 130 232 134 296C150 299 171 298 186 293C184 206 181 120 177 72C174 52 169 34 166 17Z",
    ],
  },
};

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
