// Between two poses: every number of one is blended into the same number of the
// other, and what cannot be blended (a hand shape, what she holds) changes half way.
import type { Pose } from "./draw";

type Shape = number | string | boolean | undefined | Shape[] | { [k: string]: Shape };

function blendShape(a: Shape, b: Shape, k: number): Shape {
  if (typeof b === "number") return typeof a === "number" ? a + (b - a) * k : b;
  if (Array.isArray(b)) return b.map((v, i) => blendShape(Array.isArray(a) ? a[i] : undefined, v, k));
  if (b && typeof b === "object") {
    const o: { [k: string]: Shape } = {};
    const from = a && typeof a === "object" && !Array.isArray(a) ? a : {};
    for (const key of Object.keys(b)) o[key] = blendShape(from[key], b[key], k);
    // something held goes away half way, and comes with its hand
    if (k < 0.5) for (const key of Object.keys(from)) if (!(key in b) && key !== "hold") o[key] = from[key];
    return o;
  }
  return k < 0.5 && a !== undefined ? a : b;
}

/** k may go past 1 a little: that is the overshoot of a quick movement. */
export const blend = (a: Pose, b: Pose, k: number) => blendShape(a as unknown as Shape, b as unknown as Shape, k) as unknown as Pose;
