import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { calm, clamp, rest, spring, still, wake } from "@/lib/clock";
import { OPENING, closeDoors, doorsOpened } from "@/lib/moments";
import { paintLeaf } from "@/lib/wood";
import type { TopName } from "@/filo/draw";
import { FiloScene, type Cue } from "./FiloScene";

/** Inside the wardrobe: she pushes the hangers aside, holds one up, makes a face, throws it back, takes another and nods. */
const choosing = (a: TopName, b: TopName): Cue[] => [
  { at: 0, pose: "reach" },
  { at: 330, pose: "holdUp", top: a },
  { at: 820, pose: "toss", face: { mood: "implicante" } },
  { at: 1120, pose: "reach" },
  { at: 1420, pose: "nod", top: b },
];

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
    let t = -OPENING.wait;
    let pace = 1;
    let last = performance.now();
    const step = (_: number, now: number) => {
      // real time, not the capped step of the clock: a slow device sees fewer frames, never a longer wait
      t += Math.max(0, now - last) * pace;
      last = now;
      turn(left.current, "left", swingOpen(t));
      turn(right.current, "right", swingOpen(t - OPENING.lag));
      box.current?.style.setProperty("--spill", (Math.sin(clamp(t / OPENING.swing, 0, 1) * Math.PI) * 0.9).toFixed(3));
      // she has the stage until she nods; a touch hurries her too
      box.current?.style.setProperty("--filo", String(clamp((OPENING.filo - t) / 200, 0, 1)));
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
      <span className="doors-light" />
      <div className="absolute bottom-0 left-1/2 w-[min(46vw,15rem)] -translate-x-1/2" style={{ opacity: "var(--filo, 1)" }}>
        <FiloScene script={choosing(tops[0] ?? "shirt", tops[1] ?? "henley")} top={tops[0] ?? "shirt"} stage={false} />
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
