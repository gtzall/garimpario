// How she stands, reaches, holds and sits. Joints are points of the drawing:
// shoulder, elbow, wrist; knee, ankle. Near is the side turned to the visitor.
// Every pose is the standing one with some parts changed, so any two can be blended.
import type { Arm, Leg, Pose } from "./draw";

/** Where the edge she stands behind cuts her: the top of the jeans. */
export const EDGE = 236;

const SHOULDER_N = [74, 180] as const;
const SHOULDER_F = [141, 178] as const;
const arm = (e: readonly number[], w: readonly number[], hand: Arm["hand"], r?: number, rest: Partial<Arm> = {}, near = true): Arm => ({ p: [near ? SHOULDER_N : SHOULDER_F, e, w], hand, r, ...rest });
const far = (e: readonly number[], w: readonly number[], hand: Arm["hand"], r?: number, rest: Partial<Arm> = {}) => arm(e, w, hand, r, rest, false);

const stand: Pose = {
  neck: [110, 158], head: [112, 100], tilt: -5, hip: [112, 246, -4],
  near: arm([52, 222], [64, 262], "relaxed", -12), far: far([170, 212], [160, 250], "relaxed", 8),
  nearLeg: { k: [90, 320], a: [84, 391] }, farLeg: { k: [140, 314], a: [146, 378] },
  face: { mood: "indiferente" },
};
const with_ = (p: Partial<Pose>): Pose => ({ ...stand, ...p });
// both forearms on the edge, one over the other
const leaning = { near: arm([62, 228], [114, 230], "grip", -92, { front: true }), far: far([170, 226], [128, 232], "relaxed", 92, { front: true }) };

export const POSES = {
  stand,
  // hand on the hip and an empty hanger in the other: the first drawing, with a body
  hip: with_({ head: [110, 100], hip: [114, 246, -6], near: arm([38, 214], [78, 243], "grip", -118), far: far([178, 212], [182, 252], "grip", 4, { hold: { what: "hanger", r: -8, x: 2, y: 6 } }), nearLeg: { k: [88, 318], a: [80, 391], r: 2 }, farLeg: { k: [142, 314], a: [150, 379] } }),

  // ---- behind an edge ----
  perch: with_(leaning),
  look: with_({ ...leaning, face: { mood: "curiosa" } }),
  greet: with_({ tilt: -9, near: arm([44, 136], [70, 78], "point", 196, { front: true }), far: leaning.far, face: { mood: "aprova" } }),
  point: with_({ tilt: -8, near: arm([40, 172], [8, 150], "point", 112), far: leaning.far, face: { mood: "curiosa", gaze: [-0.9, 0] } }),
  sleep: with_({ head: [104, 150], tilt: 16, ...leaning, face: { mood: "dormindo" } }),
  startled: with_({ head: [112, 90], tilt: 0, near: arm([46, 140], [38, 96], "palm", 176, { front: true }), far: far([174, 140], [182, 96], "palm", 184, { front: true }), face: { mood: "assustada" } }),
  carry: with_({ tilt: 4, near: arm([60, 224], [102, 212], "grip", -96, { front: true, hold: { what: "folded", r: -6, x: 8, y: 2 } }), far: far([166, 222], [134, 210], "grip", 96, { front: true }), face: { mood: "concentrada" } }),
  throw: with_({ tilt: -12, near: arm([98, 128], [146, 82], "palm", 214, { front: true }), far: leaning.far, face: { mood: "aprova", gaze: [0.8, -0.6] } }),
  giveBack: with_({ tilt: -6, near: leaning.near, far: far([186, 140], [192, 66], "grip", 186, { front: true, hold: { what: "shirt", r: 0 } }), face: { mood: "aprova", gaze: [0.7, -0.3] } }),
  stitch: with_({ tilt: 6, near: arm([58, 224], [98, 208], "pinch", -70, { front: true, hold: { what: "needle", r: 0, x: 4, y: 4 } }), far: far([166, 226], [132, 214], "grip", 80, { front: true, hold: { what: "sock", r: -20, x: -4, y: -6 } }), face: { mood: "concentrada" } }),
  search: with_({ tilt: 10, near: arm([46, 200], [28, 156], "palm", 160), far: far([178, 196], [196, 152], "palm", 200), face: { mood: "curiosa", gaze: [0, -0.4] } }),
  sad: with_({ tilt: 9, near: arm([46, 214], [36, 194], "palm", 150), far: far([176, 214], [188, 194], "palm", 210, { front: true }), face: { mood: "triste" } }),
  lamp: with_({ ...leaning, face: { mood: "aprova", gaze: [0, -0.8] } }),
  receipt: with_({ tilt: -6, near: arm([56, 222], [88, 232], "grip", -20, { front: true, hold: { what: "tote", r: 4, top: "shirt", y: 40 } }), far: leaning.far, face: { mood: "aprova" } }),

  // ---- whole, on a stage of her own ----
  reach: with_({ head: [114, 98], tilt: -10, near: arm([52, 222], [64, 262], "relaxed", -12), far: far([166, 124], [174, 66], "grip", 184, { front: true }), face: { mood: "curiosa", gaze: [0.4, -0.9] } }),
  holdUp: with_({ tilt: 7, far: far([182, 196], [128, 150], "grip", 150, { front: true, hold: { what: "shirt", r: 0, y: -2 } }), near: arm([38, 214], [78, 243], "grip", -118), face: { mood: "implicante" } }),
  toss: with_({ tilt: -12, far: far([182, 136], [212, 92], "palm", 220, { front: true }), face: { mood: "indiferente", gaze: [0.9, -0.4] } }),
  nod: with_({ tilt: 2, far: far([182, 196], [128, 150], "grip", 150, { front: true, hold: { what: "shirt", r: 0, y: -2, top: "henley" } }), near: arm([38, 214], [78, 243], "grip", -118), face: { mood: "aprova" } }),
  phone: with_({ tilt: 6, near: arm([38, 214], [78, 243], "grip", -118), far: far([178, 200], [206, 162], "grip", 230, { front: true, hold: { what: "phone", r: -40, x: 6, y: -4 } }), face: { mood: "concentrada", gaze: [0.9, 0.1] } }),
  tap: with_({ tilt: 6, near: arm([38, 214], [78, 243], "grip", -118), far: far([178, 200], [206, 162], "grip", 230, { front: true, hold: { what: "phone", r: -40, x: 6, y: -4 } }), farLeg: { k: [142, 312], a: [152, 372], r: -16 }, face: { mood: "concentrada", gaze: [0.9, 0.1] } }),
  stampUp: with_({ tilt: -4, near: arm([60, 132], [96, 80], "grip", 200, { front: true, hold: { what: "stamp", r: 180, y: -2 } }), face: { mood: "concentrada", gaze: [0.6, 0.6] } }),
  stampDown: with_({ tilt: 6, head: [114, 104], near: arm([66, 226], [118, 252], "grip", -60, { front: true, hold: { what: "stamp", r: -2, y: 4 } }), face: { mood: "aprova", gaze: [0.4, 0.6] } }),
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;

/** A walk is four poses, carried in turn: contact, passing, and the same with the other leg. */
const step = (near: Leg, far_: Leg, swing: number, up = 0): Pose => with_({
  head: [114, 100 - up], neck: [110, 158 - up], hip: [112, 246 - up, 0], tilt: -3,
  near: arm([62 - swing * 0.5, 222 - up], [70 - swing, 258 - up], "relaxed", -12 + swing * 0.6),
  far: far([166, 210 - up], [150, 176 - up], "grip", 160, { hold: { what: "tote", r: 6, top: "shirt", x: 10, y: 52 } }),
  nearLeg: near, farLeg: far_, face: { mood: "aprova", gaze: [-0.85, 0] },
});
export const WALK: Pose[] = [
  step({ k: [76, 318], a: [52, 390], r: -10 }, { k: [148, 320], a: [176, 384], r: 24 }, -16),
  step({ k: [102, 312], a: [98, 390] }, { k: [136, 300], a: [134, 362], r: 8 }, 0, 5),
  step({ k: [104, 320], a: [126, 388], r: 22 }, { k: [128, 316], a: [104, 390], r: -8 }, 16),
  step({ k: [96, 304], a: [94, 366], r: 10 }, { k: [130, 312], a: [128, 390] }, 0, 5),
];
