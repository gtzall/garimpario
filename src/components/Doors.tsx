import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { calm, clamp, rest, spring, still, wake } from "@/lib/clock";
import { OPENING, closeDoors, doorsOpened } from "@/lib/moments";
import { paintLeaf } from "@/lib/wood";
import { flatTop, hanger, type TopName } from "@/filo/draw";
import { VIEW } from "@/filo/puppet";
import { FiloScene, type Cue } from "./FiloScene";

/** Inside the wardrobe: she pushes the hangers aside, holds one up, makes a face, throws it back, takes another and nods. */
const choosing = (a: TopName, b: TopName): Cue[] => [
  { at: 0, pose: "reach" },
  { at: 330, pose: "holdUp", top: a },
  { at: 640, pose: "toss", face: { mood: "implicante" } },
  { at: 860, pose: "reach" },
  { at: 1060, pose: "nod", top: b },
];

/** What else hangs in there, drawn in her units on both sides of her. */
const HUNG = (["blouse", "tee", "polo", "shirt", "henley"] as TopName[]).flatMap((top, i, all) =>
  [-60, 280].map((from, side) => `<g transform="translate(${from + (side ? 1 : -1) * i * 132} 40) scale(1.5)">${hanger()}<g transform="translate(0 -1)">${flatTop(side ? top : all[4 - i])}</g></g>`)).join("");

type Side = "left" | "right";

/** A leaf with two faces, an edge, hinges and a handle, all in CSS 3D: it is there on the very first paint and needs no library. */
function Leaf({ side, leaf }: { side: Side; leaf: RefObject<HTMLDivElement> }) {
  const front = useRef<HTMLCanvasElement>(null);
  const inner = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (front.current) paintLeaf(front.current, side, false);
    if (inner.current) paintLeaf(inner.current, side === "left" ? "right" : "left", true);
  }, [side]);
  return (
    <div ref={leaf} className={`leaf leaf-${side}`}>
      <canvas ref={inner} className="leaf-face leaf-inner" />
      <span className="leaf-edge" />
      <canvas ref={front} className="leaf-face leaf-front" />
      <span className="leaf-face leaf-shade" />
      {[12, 50, 86].map((top) => <span key={top} className="leaf-hinge" style={{ top: `${top}%` }} />)}
      <span className="leaf-handle"><i /><i /><i /></span>
    </div>
  );
}

/** degrees: 0 closed, 90 straight at the visitor */
function turn(leaf: HTMLElement | null, side: Side, degrees: number) {
  if (!leaf) return;
  leaf.style.transform = `rotateY(${(side === "left" ? -degrees : degrees).toFixed(2)}deg)`;
  leaf.style.setProperty("--shade", (Math.sin((clamp(degrees, 0, 90) * Math.PI) / 180) * 0.62).toFixed(3));
}

const OPEN = 116;
/** It gives, then it swings, then the hinge stops it and it bounces once. ms since the push. */
export function swingOpen(ms: number): number {
  const k = clamp(ms / OPENING.swing, 0, 1);
  const go = k * k * k * (k * (k * 6 - 15) + 10);
  return OPEN * (go - Math.sin(clamp((ms - OPENING.swing) / OPENING.bounce, 0, 1) * Math.PI) * 0.05);
}

/** The wardrobe opens, once per visit. The page is already behind it, and any touch, key or scroll gets it out of the way. */
export function OpeningDoors({ tops = [] }: { tops?: TopName[] }) {
  const box = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const [there, setThere] = useState(() => !calm());
  // before any other effect of the page: what comes next waits for the doors
  useLayoutEffect(() => {
    if (!there) return;
    closeDoors();
    return doorsOpened;
  }, [there]);
  useEffect(() => {
    if (!there) return;
    let t = 0;
    let pace = 1;
    let last = 0;
    let held = 0;
    let smooth = 0;
    const step = (_: number, now: number) => {
      // a cold browser prepares its brushes on the first paint: that happens behind shut doors, never in the middle of the swing
      if (pace === 1 && last && held < OPENING.ready && (held < OPENING.wait || smooth < 8)) {
        held += now - last;
        smooth = now - last < 40 ? smooth + 1 : 0;
        last = now;
        return true;
      }
      // real time, not the capped step of the clock: a slow device sees fewer frames, never a longer wait
      t += last && Math.max(0, now - last) * pace;
      last = now;
      turn(left.current, "left", swingOpen(t));
      turn(right.current, "right", swingOpen(t - OPENING.lag));
      box.current?.style.setProperty("--spill", (Math.sin(clamp(t / OPENING.swing, 0, 1) * Math.PI) * 0.9).toFixed(3));
      // she has the stage until she nods, then the back of the wardrobe drops with her and the shop is there
      box.current?.style.setProperty("--drop", (clamp((t - OPENING.filo + OPENING.drop) / OPENING.drop, 0, 1) ** 2).toFixed(3));
      if (t < Math.max(OPENING.swing + OPENING.lag + OPENING.bounce, OPENING.filo)) return true;
      setThere(false);
      return false;
    };
    const hurry = () => void (pace = OPENING.hurry);
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, hurry, { passive: true });
    wake(step);
    return () => {
      rest(step);
      for (const e of events) window.removeEventListener(e, hurry);
    };
  }, [there]);
  if (!there) return null;
  return (
    <div ref={box} className="doors z-30" aria-hidden>
      <div className="doors-back">
        <span className="doors-light" />
        <div className="absolute bottom-0 left-1/2 w-[min(62vw,22rem)] -translate-x-1/2">
          <svg viewBox={VIEW.whole.join(" ")} className="absolute inset-0 block h-full w-full overflow-visible">
            <path d="M-1400 6H1600" stroke="#c9963f" strokeWidth="9" />
            <g dangerouslySetInnerHTML={{ __html: HUNG }} />
          </svg>
          <FiloScene script={choosing(tops[0] ?? "shirt", tops[1] ?? "henley")} top={tops[0] ?? "shirt"} stage={false} />
        </div>
      </div>
      <Leaf side="left" leaf={left} />
      <Leaf side="right" leaf={right} />
    </div>
  );
}

/** The same doors at the end of every page: they come together as the page runs out, and stop before the lamp. */
export function ClosingDoors() {
  const box = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const s = { x: 96, v: 0 };
    let to = 96;
    const pose = () => {
      turn(left.current, "left", s.x);
      turn(right.current, "right", s.x);
    };
    if (calm()) {
      s.x = 56;
      pose();
      return;
    }
    const step = (dt: number) => {
      spring(s, to, 42, 7.5, dt);
      pose();
      return !still(s, to, 0.05, 0.2);
    };
    const scroll = () => {
      const left = document.documentElement.scrollHeight - scrollY - innerHeight;
      to = 96 - clamp(1 - left / (el.clientHeight * 1.15), 0, 1) * 56;
      wake(step);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        window.addEventListener("scroll", scroll, { passive: true });
        scroll();
      } else {
        window.removeEventListener("scroll", scroll);
        rest(step);
      }
    }, { rootMargin: "120px" });
    pose();
    io.observe(el);
    return () => {
      io.disconnect();
      rest(step);
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  return (
    <div ref={box} className="doors doors-floor" aria-hidden>
      <Leaf side="left" leaf={left} />
      <Leaf side="right" leaf={right} />
    </div>
  );
}
