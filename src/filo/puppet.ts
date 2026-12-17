// Filó on screen: one svg group, one pose she is leaving and one she is going to.
// A spring carries her from one to the other, a little past it on a quick move,
// so every change of pose is a movement and never a cut.
import { spring, type Spring } from "@/lib/clock";
import { DEFS, MOODS, drawn, figure, type Face, type Look, type Pose } from "./draw";
import { blend } from "./motion";
import { paint, type Painted } from "./paint";
import { POSES, type PoseName } from "./poses";

/** Fast like a hand, a little past the mark and back: settles in about 300 ms. */
export const QUICK = { stiffness: 300, damping: 25 };

/** The face of a pose: its own gaze turns with a mirrored body; a gaze given here is already on the screen and stays. */
export function faceFor(p: Pose, extra: Face = {}): Face {
  const mood = extra.mood ?? p.face?.mood ?? "indiferente";
  const own = p.face?.gaze ?? MOODS[mood].gaze;
  return { ...p.face, ...extra, mood, gaze: extra.gaze ?? (p.flip ? [-own[0], own[1]] : own) };
}

/** A copy of a pose to change by hand, frame by frame. */
export const copy = (p: Pose): Pose => JSON.parse(JSON.stringify(p));

export class Puppet {
  from: Pose;
  to: Pose;
  k: Spring = { x: 1, v: 0 };
  feel = QUICK;
  last: Painted = { html: "", tags: [] };

  constructor(public g: SVGGElement, public id: string, pose: Pose, public look: Look) {
    this.from = this.to = pose;
  }

  /** Where she is now, between the two. */
  now(): Pose {
    return this.k.x >= 1 && this.k.v === 0 ? this.to : blend(this.from, this.to, this.k.x);
  }

  go(to: Pose | PoseName, feel = QUICK) {
    const pose = typeof to === "string" ? POSES[to] : to;
    if (pose === this.to) return;
    this.from = this.now();
    this.to = pose;
    this.k = { x: 0, v: 0 };
    this.feel = feel;
  }

  /** Straight there, nothing in between: reduced motion, or a first frame. */
  set(to: Pose | PoseName) {
    this.from = this.to = typeof to === "string" ? POSES[to] : to;
    this.k = { x: 1, v: 0 };
  }

  /** One step of the spring. True while she is still on her way. */
  step(dt: number): boolean {
    if (this.k.x >= 1 && this.k.v === 0) return false;
    spring(this.k, 1, this.feel.stiffness, this.feel.damping, dt);
    if (Math.abs(1 - this.k.x) < 0.002 && Math.abs(this.k.v) < 0.02) this.k = { x: 1, v: 0 };
    return true;
  }

  /** Paints a pose: the current one, or one changed on top of it. */
  draw(pose: Pose = this.now(), face: Face = {}) {
    paint(this.g, drawn(this.id, () => figure(pose, this.look, faceFor(pose, face))), this.last);
  }
}

/** The cloth patterns and the white edge, once per page; every drawing of her points at them. */
export const FILO_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${DEFS}</svg>`;

/** How much of the drawing a frame shows. Standing: all of her. Behind an edge: down to the top of the jeans. */
export const VIEW = { whole: [-30, -40, 280, 460] as const, peek: [-24, -40, 268, 276] as const };
