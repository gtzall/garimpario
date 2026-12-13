import { useId, useLayoutEffect, useRef } from "react";
import { POSES, type Pose } from "@/lib/rig";
import type { TracaName } from "@/lib/traca";

/** Everything the drawing needs for one frame. */
export interface Live extends Omit<Pose, "prop" | "stiffness" | "damping"> {
  antL: number;
  antR: number;
  tipL: number;
  tipR: number;
  /** wingbeat added on top of the pose, degrees */
  beat: number;
  bank: number;
  /** 1 faces right, -1 faces left */
  turn: number;
  /** where she looks, drawing units */
  ox: number;
  oy: number;
  /** feet, away from where they stand on the edge */
  feetX: number;
  feetY: number;
  props: Record<string, number>;
  /** seconds, for the small movements of what she holds */
  time: number;
}

export const liveFrom = (p: Pose): Live => ({
  ...p, antL: p.ant, antR: p.ant, tipL: 0, tipR: 0, beat: 0, bank: 0, turn: 1, ox: 0, oy: 0, feetX: 0, feetY: 0, time: 0,
  props: p.prop ? { [p.prop]: 1 } : {},
});

const MOUTH: Record<Pose["mouth"], string> = {
  flat: "M46.5 41.8H53",
  smile: "M46 41Q50 44.4 54 41",
  sad: "M46.5 42.8Q50 40 53.5 42.8",
  o: "M48.4 41.6a1.6 1.8 0 1 0 3.2 0a1.6 1.8 0 1 0 -3.2 0",
};

const n = (v: number) => v.toFixed(2);

/** Moves the drawing into place. Writes SVG attributes only, so nothing is laid out again. */
export function drawTraca(svg: SVGSVGElement, p: Live) {
  const parts = partsOf(svg);
  const put = (name: string, attr: string, value: string) => {
    const el = parts[name];
    if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value);
  };
  put("turn", "transform", `translate(50 0) scale(${n(p.turn)} 1) translate(-50 0)`);
  put("hang", "transform", `rotate(${n(p.hang * 180)} 50 50)`);
  put("hanger", "transform", `translate(50 0) scale(${n(Math.min(1, p.hang * 1.2))}) translate(-50 0)`);
  // squash and stretch keep the volume, around the feet
  const sx = 1 + (1 - p.squash) * 0.85;
  const lean = p.lean + p.bank;
  put("body", "transform", `translate(0 ${n(p.lift)}) rotate(${n(lean)} 50 84) translate(50 84) scale(${n(sx)} ${n(p.squash)}) translate(-50 -84)`);
  const wing = (angle: number, open: number, y: number, side: 1 | -1) => `rotate(${n(angle * side)} 50 ${y}) translate(50 0) scale(${n(open)} 1) translate(-50 0)`;
  // at the top and bottom of a beat the wing is seen edge on
  const edge = 1 - Math.min(0.42, Math.abs(p.beat) / 95);
  put("foreL", "transform", wing(p.fore + p.beat, p.foreOpen * edge, 46, 1));
  put("foreR", "transform", wing(p.fore + p.beat, p.foreOpen * edge, 46, -1));
  put("hindL", "transform", wing(p.hind + p.beat * 0.62, p.hindOpen * edge, 57, 1));
  put("hindR", "transform", wing(p.hind + p.beat * 0.62, p.hindOpen * edge, 57, -1));
  put("head", "transform", `translate(${n(p.headX)} ${n(p.headY)}) rotate(${n(p.headTilt)} 50 44)`);
  put("antL", "transform", `rotate(${n(p.antL)} 45 21)`);
  put("antR", "transform", `rotate(${n(-p.antR)} 55 21)`);
  put("tipL", "transform", `rotate(${n(p.tipL)} 37.500 10)`);
  put("tipR", "transform", `rotate(${n(-p.tipR)} 62.500 10)`);
  put("lid", "transform", `translate(0 24) scale(1 ${n(Math.max(0.001, p.lid))}) translate(0 -24)`);
  put("pupil", "transform", `translate(${n(p.ox)} ${n(p.oy)})`);
  put("pupilL", "r", n(3 * p.pupil));
  put("pupilR", "r", n(3 * p.pupil));
  put("mouth", "d", MOUTH[p.mouth]);

  // legs: hips move with the body, feet keep their place on the edge
  const rad = (lean * Math.PI) / 180;
  const hip = (x: number) => {
    const dx = (x - 50) * sx;
    const dy = -9 * p.squash;
    return [50 + dx * Math.cos(rad) - dy * Math.sin(rad), 84 + p.lift + dx * Math.sin(rad) + dy * Math.cos(rad)];
  };
  for (const [name, hx, fx, out] of [["legL", 45.500, 41, -4], ["legR", 54.500, 59, 4]] as const) {
    const [x, y] = hip(hx);
    const X = fx + p.feetX;
    const Y = 84 + p.feetY;
    put(name, "d", `M${n(x)} ${n(y)}Q${n((x + X) / 2 + out)} ${n((y + Y) / 2 - 1.5)} ${n(X)} ${n(Y)}h${out > 0 ? 3.2 : -3.2}`);
  }
  const arm = (sx0: number, x: number, y: number, out: number) => `M${sx0} 55Q${n((sx0 + x) / 2 + out)} ${n((55 + y) / 2 + 5)} ${n(x)} ${n(y)}`;
  for (const [name, d] of [["armL", arm(43, p.lx, p.ly, -5)], ["armR", arm(57, p.rx, p.ry, 5)]]) {
    put(name, "d", d);
    put(`${name}2`, "d", d);
  }

  const held = (name: string) => p.props[name] ?? 0;
  const show = (name: string, at: string) => {
    const k = held(name);
    put(name, "display", k > 0.02 ? "inline" : "none");
    if (k > 0.02) put(name, "transform", at);
  };
  show("lantern", `translate(${n(p.rx)} ${n(p.ry)}) rotate(${n(Math.sin(p.time * 2.3) * 9 - lean)}) scale(${n(held("lantern"))})`);
  show("needle", `translate(${n(p.rx)} ${n(p.ry)}) rotate(${n(-34 + Math.sin(p.time * 9) * 12)}) scale(${n(held("needle"))})`);
  show("thread", `translate(${n((p.lx + p.rx) / 2)} ${n((p.ly + p.ry) / 2)}) scale(${n(held("thread"))})`);
  show("receipt", `translate(0 ${n((p.ly + p.ry) / 2)})`);
  if (held("receipt") > 0.02) {
    const len = 46 * held("receipt");
    const wave = Math.sin(p.time * 3.2) * 2;
    put("paper", "d", `M30 0H70L${n(70 + wave)} ${n(len)}l-5 4l-5 -4l-5 4l-5 -4l-5 4l-5 -4l-5 4l-5 -4Z`);
    put("ink", "stroke-dasharray", `${n(Math.max(0, len - 8) * 4.4)} 400`);
  }
}

const cache = new WeakMap<SVGSVGElement, Record<string, Element>>();
function partsOf(svg: SVGSVGElement) {
  let parts = cache.get(svg);
  if (!parts) {
    parts = Object.fromEntries([...svg.querySelectorAll("[data-p]")].map((el) => [el.getAttribute("data-p")!, el]));
    cache.set(svg, parts);
  }
  return parts;
}

/**
 * Wings cut from four different cloths; heavy lids; nothing cute about her.
 * Alone it is a still drawing of one state. The live moth draws over it.
 */
export function TracaFigure({ state = "perch", className = "", style, figure }: { state?: TracaName; className?: string; style?: React.CSSProperties; figure?: React.RefObject<SVGSVGElement> }) {
  const id = useId();
  const own = useRef<SVGSVGElement>(null);
  const ref = figure ?? own;
  useLayoutEffect(() => {
    if (ref.current) drawTraca(ref.current, { ...liveFrom(POSES[state]), hang: 0 });
  }, [ref, state]);
  const night = "#260a1c";
  const blue = "rgb(var(--blue))";
  const panel = "rgb(var(--panel))";
  const orange = "rgb(var(--tangerine))";
  const line = { stroke: night, strokeWidth: 3.2, strokeLinejoin: "round" as const };
  const stitch = { fill: "none", strokeWidth: 1.3, strokeDasharray: "3.4 2.6", strokeLinecap: "round" as const };
  return (
    <svg ref={ref} viewBox="0 0 100 100" className={`traca block overflow-visible ${className}`} style={style} aria-hidden>
      <defs>
        <pattern id={`${id}c`} width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(14)">
          <rect width="11" height="11" fill={blue} />
          <path d="M0 3H11M3 0V11" stroke={night} strokeWidth="3.4" opacity=".85" />
          <path d="M0 8.5H11M8.5 0V11" stroke={orange} strokeWidth="1.4" />
        </pattern>
        <pattern id={`${id}s`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <rect width="8" height="8" fill={panel} />
          <rect width="4" height="8" fill="#b3261a" />
        </pattern>
        <pattern id={`${id}f`} width="13" height="13" patternUnits="userSpaceOnUse">
          <rect width="13" height="13" fill="#f3c648" />
          <g fill={night}><circle cx="6.5" cy="3.4" r="2" /><circle cx="3.4" cy="6.5" r="2" /><circle cx="9.6" cy="6.5" r="2" /><circle cx="6.5" cy="9.6" r="2" /></g>
          <circle cx="6.5" cy="6.5" r="1.8" fill={panel} />
        </pattern>
        <pattern id={`${id}d`} width="7" height="7" patternUnits="userSpaceOnUse">
          <rect width="7" height="7" fill="#1f7f86" />
          <circle cx="3.5" cy="3.5" r="1.7" fill={panel} />
        </pattern>
        <clipPath id={`${id}e`}><circle cx="43.6" cy="31" r="6.6" /><circle cx="56.4" cy="31" r="6.6" /></clipPath>
        <radialGradient id={`${id}g`} cx="0" cy="0" r="1" gradientTransform="translate(.5 0) scale(.62 1)"><stop offset="0" stopColor="#ffe9b0" stopOpacity=".85" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" /></radialGradient>
      </defs>
      <g data-p="turn">
        <g data-p="hanger" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 12V7C50 4 55 3 55 -1C55 -5 47 -6 47 -1M50 11L24 20H76Z" stroke={night} strokeWidth="7" />
          <path d="M50 12V7C50 4 55 3 55 -1C55 -5 47 -6 47 -1" stroke={panel} strokeWidth="2.6" />
          <path d="M50 11L24 20H76Z" stroke={blue} strokeWidth="3.6" />
        </g>
        <g data-p="hang">
          <g fill="none" stroke={night} strokeWidth="2.8" strokeLinecap="round"><path data-p="legL" /><path data-p="legR" /></g>
          <g data-p="body">
            <g {...line}>
              <g data-p="hindL"><path d="M46 54C34 58 18 66 14 76C12 86 22 94 34 90C43 86 47 74 47 62Z" fill={`url(#${id}f)`} /></g>
              <g data-p="hindR"><path d="M54 54C66 58 82 66 86 76C88 86 78 94 66 90C57 86 53 74 53 62Z" fill={`url(#${id}d)`} /></g>
              <g data-p="foreL">
                <path d="M47 42C36 28 14 20 2 24C-2 38 6 58 20 66C32 70 44 64 48 56Z" fill={`url(#${id}c)`} />
                <path d="M42 43C33 33 17 26 6.500 28.500C5 39 11 54 22 61.500C30 64 39 60 43 54" {...stitch} stroke={panel} />
              </g>
              <g data-p="foreR">
                <path d="M53 42C64 28 86 20 98 24C102 38 94 58 80 66C68 70 56 64 52 56Z" fill={`url(#${id}s)`} />
                <path d="M58 43C67 33 83 26 93.500 28.500C95 39 89 54 78 61.500C70 64 61 60 57 54" {...stitch} stroke={night} />
              </g>
            </g>
            <path d="M50 44C60 48 60 72 50 86C40 72 40 48 50 44Z" fill="#6b3a52" {...line} />
            <path d="M43 62H57M44 69H56M46.500 76H53.5" stroke={night} strokeWidth="2.6" />
            <g fill="none" strokeLinecap="round">
              {(["armL", "armR"] as const).map((arm) => <g key={arm}><path data-p={arm} stroke={night} strokeWidth="6.4" /><path data-p={`${arm}2`} stroke="#b98aa0" strokeWidth="2.6" /></g>)}
            </g>
            <path d="M36 41C42 47 58 47 64 41L66 50L61 49L60 56L55 53L50 60L45 53L40 56L39 49L34 50Z" fill={panel} {...line} strokeWidth={2.4} />
            <g data-p="receipt" display="none">
              <path data-p="paper" fill={panel} stroke={night} strokeWidth="2" strokeLinejoin="round" />
              <path data-p="ink" d="M36 8H58M36 15H64M36 22H54M36 29H62M36 36H50" fill="none" stroke={night} strokeWidth="2" />
            </g>
            <g data-p="lantern" display="none">
              <path d="M0 14L-26 74H26Z" fill={`url(#${id}g)`} />
              <path d="M-4 2a4 4 0 0 1 8 0" fill="none" stroke={night} strokeWidth="2" />
              <path d="M-6 4H6L8 17H-8Z" fill="#ffe08a" stroke={night} strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M-8 17H8" stroke={night} strokeWidth="3.6" strokeLinecap="round" />
            </g>
            <g data-p="needle" display="none">
              <path d="M-9 0H17" stroke={night} strokeWidth="4.4" strokeLinecap="round" />
              <path d="M-9 0H17" stroke={panel} strokeWidth="1.9" strokeLinecap="round" />
              <path d="M-8 0C-16 10 -20 -8 -27 4" fill="none" stroke="#b3261a" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <g data-p="thread" display="none">
              <path d="M-6 0a6 4.500 0 1 0 12 0a6 4.500 0 1 0 -12 0M-4 -2L5 3M-5 2L4 -3" fill="none" stroke="#b3261a" strokeWidth="2" />
            </g>
            <g data-p="head">
              <g data-p="antL" fill="none" stroke={night} strokeLinecap="round">
                <path d="M45 21C43 16 41 12.500 37.500 10M43 16L37 18M44.500 18L46 10M40.500 12L34 14.500" strokeWidth="2.8" />
                <g data-p="tipL"><path d="M37.500 10C34.500 7 31 5 26 4M36 8.500L29.500 11.500M41 12.500L42 5M37 8.500L37 2.500M32 6L27 8.500" strokeWidth="2.4" /></g>
              </g>
              <g data-p="antR" fill="none" stroke={night} strokeLinecap="round">
                <path d="M55 21C57 16 59 12.500 62.500 10M57 16L63 18M55.500 18L54 10M59.500 12L66 14.500" strokeWidth="2.8" />
                <g data-p="tipR"><path d="M62.500 10C65.500 7 69 5 74 4M64 8.500L70.500 11.500M59 12.500L58 5M63 8.500L63 2.500M68 6L73 8.500" strokeWidth="2.4" /></g>
              </g>
              <path d="M50 18C60 18 65 24 65 32C65 40 59 45 50 45C41 45 35 40 35 32C35 24 40 18 50 18Z" fill="#6b3a52" {...line} />
              <path d="M42 20.500Q50 16.500 58 20.500" {...stitch} stroke={panel} opacity=".7" />
              <g clipPath={`url(#${id}e)`}>
                <rect x="36" y="23" width="28" height="16" fill={panel} />
                <g data-p="pupil" fill={night}>
                  <circle data-p="pupilL" cx="43.6" cy="31.5" r="3" /><circle data-p="pupilR" cx="56.4" cy="31.5" r="3" />
                  <circle cx="42.6" cy="30.3" r=".9" fill={panel} /><circle cx="55.4" cy="30.3" r=".9" fill={panel} />
                </g>
                <rect data-p="lid" x="36" y="24" width="28" height="14.5" fill="#8f5470" />
              </g>
              <g fill="none" stroke={night} strokeWidth="2"><circle cx="43.6" cy="31" r="6.6" /><circle cx="56.4" cy="31" r="6.6" /></g>
              <path data-p="mouth" fill="none" stroke={night} strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
