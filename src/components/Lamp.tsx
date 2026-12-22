import { useEffect, useRef } from "react";
import { calm, clamp, rest, spring, still, wake, type Spring } from "@/lib/clock";
import { NODES, newCord, newSwitch, stepCord, stretch } from "@/lib/cord";
import { isLit, setLights, useLights } from "@/lib/lights";
import { afterOpening } from "@/lib/moments";
import { keep } from "@/lib/stickers";
import { tellFilo } from "@/lib/filoStore";
import { can3D, give3DUp } from "@/lib/webgl";
import type { mountLamp } from "@/three/lamp";

// drawing units: the floor is 240 high, the lamp hangs from the middle of its top
const HIGH = 240;
const WIDE = 360;
const TIE = { x: 30, y: 88 };
const LENGTH = 56;
const TUG = 0.22;

/** Light off or on for the whole shop, and Filó looking up at it. */
function flip() {
  const on = !isLit();
  setLights(on);
  if (!on) keep("luz");
  tellFilo({ type: on ? "lamp" : "spook" });
}

const degrees = (radians: number) => (radians * 180) / Math.PI;

/**
 * The lamp over the floor of the wardrobe. Its chain can be dragged, tapped or
 * pressed with the keyboard, and it switches the light of every page.
 */
export function Lamp() {
  const lit = useLights();
  const box = useRef<HTMLDivElement>(null);
  const shade = useRef<SVGGElement>(null);
  const chain = useRef<SVGPathElement>(null);
  const bob = useRef<SVGPathElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = box.current;
    const press = button.current;
    const floor = el?.parentElement;
    if (!el || !press || !floor) return;
    const quiet = calm();
    const cord = newCord(TIE.x, TIE.y, LENGTH);
    const pulled = newSwitch();
    const swing: Spring = { x: 0, v: 0 };
    const glow: Spring = { x: isLit() ? 1 : 0, v: 0 };
    const end = (NODES - 1) * 2;
    let flicker = 0;
    let hand: { x: number; y: number } | null = null;
    let tugging = 0;
    let unit = 1;
    let model: ReturnType<typeof mountLamp> | null = null;
    let gone = false;
    let off = () => {};
    const beam = floor.querySelector<HTMLElement>(".beam");
    const things = floor.querySelector<SVGElement>(".by-lamp");
    let shown = "";

    const draw = () => {
      const p = cord.now;
      // the filament catches on the second try
      const g = flicker > 0 && Math.sin(flicker * 60) > 0.3 ? 0.15 : clamp(glow.x, 0, 1);
      if (beam) beam.style.transform = `translateX(-50%) rotate(${degrees(-swing.x).toFixed(2)}deg)`;
      if (shown !== g.toFixed(2)) {
        shown = g.toFixed(2);
        if (beam) beam.style.opacity = shown;
        if (things) things.style.opacity = shown;
      }
      if (model) return model.draw({ swing: swing.x, chain: p, glow: g });
      shade.current?.setAttribute("transform", `rotate(${degrees(-swing.x).toFixed(2)})`);
      let d = `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      for (let i = 1; i < NODES; i++) d += `L${p[i * 2].toFixed(1)} ${p[i * 2 + 1].toFixed(1)}`;
      chain.current?.setAttribute("d", d);
      bob.current?.setAttribute("transform", `translate(${p[end].toFixed(1)} ${p[end + 1].toFixed(1)}) rotate(${degrees(-Math.atan2(p[end] - p[end - 2], p[end + 1] - p[end - 1])).toFixed(1)})`);
    };

    const step = (dt: number) => {
      if (tugging > 0) {
        tugging -= dt;
        hand = tugging > 0 ? { x: TIE.x + 2, y: TIE.y + LENGTH * (1 + Math.sin((1 - tugging / TUG) * Math.PI * 0.5) * 0.3) } : null;
      }
      const sin = Math.sin(swing.x);
      const cos = Math.cos(swing.x);
      const ax = TIE.x * cos + TIE.y * sin;
      const ay = TIE.y * cos - TIE.x * sin;
      const fast = stepCord(cord, ax, ay, hand, dt);
      const long = stretch(cord);
      // the chain takes the lamp with it
      swing.v += Math.max(0, long - 1) * ((cord.now[end] - ax) * 0.5 + (cord.now[end + 1] - ay) * 0.07) * dt;
      spring(swing, 0, 17, 1.3, dt);
      if (pulled(long, Boolean(hand))) {
        flip();
        swing.v += 0.3;
      }
      const to = isLit() ? 1 : 0;
      if (to && glow.x < 0.1 && flicker <= 0) flicker = 0.16;
      flicker -= dt;
      spring(glow, to, 500, 42, dt);
      draw();
      return Boolean(hand) || tugging > 0 || flicker > 0 || fast > 3 || !still(swing, 0, 0.002, 0.01) || !still(glow, to, 0.01, 0.1);
    };

    const fit = () => {
      unit = floor.clientHeight / HIGH;
      el.style.width = `${WIDE * unit}px`;
      model?.fit(unit);
      draw();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(floor);
    fit();

    // ---------- the hand ----------
    const spot = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / unit;
      const y = (e.clientY - r.top) / unit - 8;
      const d = Math.hypot(x - TIE.x, y - TIE.y) || 1;
      // the further it is pulled, the more it resists
      const far = LENGTH * 1.02;
      const k = d > far ? (far + (1 - Math.exp(-(d - far) / 46)) * 40) / d : 1;
      return { x: TIE.x + (x - TIE.x) * k, y: TIE.y + (y - TIE.y) * k };
    };
    let dragged = false;
    let start = { x: 0, y: 0 };
    const down = (e: PointerEvent) => {
      dragged = false;
      if (e.button || quiet) return;
      start = { x: e.clientX, y: e.clientY };
      press.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!press.hasPointerCapture(e.pointerId)) return;
      if (!dragged && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
      dragged = true;
      hand = spot(e);
      wake(step);
    };
    const up = () => {
      if (!dragged) return;
      hand = null;
      wake(step);
    };
    const click = (e: MouseEvent) => {
      // the end of a drag is not a tap: the chain already decided
      if (dragged && e.detail) return;
      if (quiet) {
        flip();
        glow.x = isLit() ? 1 : 0;
        return draw();
      }
      hand = null;
      tugging = TUG;
      wake(step);
    };
    press.addEventListener("pointerdown", down);
    press.addEventListener("pointermove", move);
    press.addEventListener("pointerup", up);
    press.addEventListener("pointercancel", up);
    press.addEventListener("click", click);

    // ---------- in 3D when somebody gets near it ----------
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      off = afterOpening(async () => {
        if (!(await can3D()) || gone) return;
        try {
          const m = await import("@/three/lamp");
          if (gone) return;
          model = m.mountLamp(el, WIDE, HIGH, () => {
            give3DUp();
            model?.dispose();
            model = null;
            delete el.dataset.model;
            draw();
          });
          fit();
          await model.ready;
          if (gone || !model) return;
          el.dataset.model = "true";
          draw();
        } catch {
          // the drawing is still there
        }
      });
    }, { rootMargin: "400px" });
    io.observe(el);

    return () => {
      gone = true;
      off();
      io.disconnect();
      ro.disconnect();
      rest(step);
      model?.dispose();
      press.removeEventListener("pointerdown", down);
      press.removeEventListener("pointermove", move);
      press.removeEventListener("pointerup", up);
      press.removeEventListener("pointercancel", up);
      press.removeEventListener("click", click);
    };
  }, []);

  return (
    <div ref={box} className="group/lamp pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2">
      <svg viewBox={`${-WIDE / 2} 0 ${WIDE} ${HIGH}`} className="h-full w-full overflow-visible group-data-[model]/lamp:invisible" aria-hidden>
        <g ref={shade}>
          <path d="M0 0V40" stroke="rgb(255 226 200)" strokeWidth="2.6" />
          <circle cy="84" r="15" fill={lit ? "rgb(255 244 216)" : "#3a2030"} />
          <path d="M-8 38H8L17 49L34 55Q56 66 63 91H-63Q-56 66 -34 55L-17 49Z" fill="rgb(var(--blue))" />
          <path d="M-63 91H63" stroke="#b3261a" strokeWidth="3.5" strokeLinecap="round" />
        </g>
        <path ref={chain} fill="none" stroke="#d9a44a" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="0.1 4" />
        <path ref={bob} d="M0 -2Q4 2 6.6 14Q6 22 0 22Q-6 22 -6.6 14Q-4 2 0 -2Z" fill="#b3261a" />
      </svg>
      <span data-lamp className="absolute left-1/2 top-[35%] h-1 w-1" aria-hidden />
      <button
        ref={button}
        type="button"
        aria-pressed={!lit}
        className="pointer-events-auto absolute left-1/2 top-[38%] flex h-[46%] min-w-[96px] -translate-x-1 touch-none cursor-grab flex-col justify-end active:cursor-grabbing"
      >
        <span className="w-max bg-[#26091b] px-1.5 py-0.5 text-[15px] font-semibold text-[#ffe2c8] underline underline-offset-4">{lit ? "Apagar a luz" : "Acender a luz"}</span>
      </button>
    </div>
  );
}
