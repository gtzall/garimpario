import { useLayoutEffect, useRef } from "react";
import { rest, spring, wake } from "@/lib/clock";
import { useFiloOnStage } from "@/lib/filoStore";
import { useReducedMotion } from "@/lib/useReducedMotion";
import type { Face, TopName, Pose } from "@/filo/draw";
import { POSES, WALK, type PoseName } from "@/filo/poses";
import { Puppet, VIEW, type QUICK } from "@/filo/puppet";

/** One beat of a scene: from `at` ms she goes to this pose; x moves her across the stage, in drawing units. */
export interface Cue {
  at: number;
  pose: PoseName | Pose;
  top?: TopName;
  x?: number;
  face?: Face;
  flip?: boolean;
  feel?: typeof QUICK;
  /** something to do at that moment: a sound of the page, a stamp landing */
  then?: () => void;
}

/** A walk off the stage, one step every `pace` ms, starting at `at`. */
export function walkOff(at: number, from: number, to: number, steps = 8, pace = 150, flip = false): Cue[] {
  return Array.from({ length: steps + 1 }, (_, i) => ({
    at: at + i * pace,
    pose: { ...WALK[i % 4], flip },
    x: from + ((to - from) * i) / steps,
    feel: { stiffness: 520, damping: 34 },
  }));
}

/**
 * Filó whole, on a stage of her own: a script of poses played once.
 * Under reduced motion she stands still in the pose of `still` (the last cue by default).
 */
export function FiloScene({ script, top = "henley", className = "", still, label, stage = true, view = VIEW.whole }: { script: Cue[]; top?: TopName; className?: string; still?: number; label?: string; stage?: boolean; view?: readonly number[] }) {
  const g = useRef<SVGGElement>(null);
  const mover = useRef<SVGGElement>(null);
  const reduce = useReducedMotion();
  useFiloOnStage(stage);
  const key = JSON.stringify(script.map((c) => [c.at, typeof c.pose === "string" ? c.pose : "p", c.top, c.x]));
  const now = useRef(script);
  now.current = script;

  useLayoutEffect(() => {
    if (!g.current) return;
    const cues = now.current;
    const look = { top };
    const first = cues[0];
    const pose = (c: Cue): Pose => {
      const p = typeof c.pose === "string" ? POSES[c.pose] : c.pose;
      return c.flip === undefined ? p : { ...p, flip: c.flip };
    };
    const pup = new Puppet(g.current, "fs" + Math.round(Math.random() * 1e6).toString(36), pose(first), { ...look, top: first.top ?? top });
    const place = (x: number) => mover.current?.setAttribute("transform", `translate(${x.toFixed(1)} 0)`);
    if (reduce) {
      const c = cues[still ?? cues.length - 1];
      pup.look = { ...look, top: c.top ?? top };
      pup.set(pose(c));
      pup.draw(undefined, c.face);
      place(c.x ?? 0);
      for (const cue of cues) cue.then?.();
      return;
    }
    let t = 0;
    let i = 0;
    let face: Face | undefined = first.face;
    const x = { x: first.x ?? 0, v: 0 };
    let toX = x.x;
    pup.draw(undefined, face);
    place(x.x);
    const step = (dt: number) => {
      t += dt * 1000;
      while (i < cues.length && cues[i].at <= t) {
        const c = cues[i++];
        if (c.top) pup.look = { ...pup.look, top: c.top };
        pup.go(pose(c), c.feel);
        face = c.face;
        if (c.x !== undefined) toX = c.x;
        c.then?.();
      }
      const moving = pup.step(dt);
      spring(x, toX, 420, 34, dt);
      pup.draw(undefined, face);
      place(x.x);
      return i < cues.length || moving || Math.abs(x.x - toX) > 0.3;
    };
    wake(step);
    return () => rest(step);
  }, [key, reduce, top, still]);

  return (
    <svg viewBox={view.join(" ")} className={`block overflow-visible ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g ref={mover}><g ref={g} filter="url(#filo-cut)" /></g>
    </svg>
  );
}

