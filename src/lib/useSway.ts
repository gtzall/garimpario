import { useEffect, useRef, type RefObject } from "react";
import { clamp, rest, wake } from "./clock";

type Hem = (left: number, right: number, bottom: number, speed: number) => void;

/**
 * The rail without 3D. Running a hand through the clothes: every [data-sway]
 * child is a damped spring pushed by the speed of the pointer passing over it.
 * `onHem` hears how fast each hem moves, in px of `host`.
 */
export function useSway(ref: RefObject<HTMLElement>, ready: boolean, onHem?: Hem, host?: RefObject<HTMLElement>) {
  const hem = useRef(onHem);
  hem.current = onHem;
  useEffect(() => {
    const root = ref.current;
    if (!root || !ready || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = [...root.querySelectorAll<HTMLElement>("[data-sway]")].map((el, i) => ({ el, a: i % 2 ? 5 : -6, v: 0 }));
    let lastX: number | null = null;
    const step = (dt: number) => {
      let moving = false;
      const o = host?.current?.getBoundingClientRect();
      for (const it of items) {
        it.v += (-it.a * 42 - it.v * 2.6) * dt;
        it.a += it.v * dt;
        if (Math.abs(it.a) > 0.04 || Math.abs(it.v) > 0.2) moving = true;
        else it.a = it.v = 0;
        it.el.style.transform = `rotate(${it.a.toFixed(2)}deg)`;
        if (o && Math.abs(it.v) > 14) {
          const r = it.el.getBoundingClientRect();
          hem.current?.(r.left - o.left + r.width * 0.2, r.right - o.left - r.width * 0.2, r.bottom - o.top, (-it.v * Math.PI * r.height) / 180);
        }
      }
      return moving;
    };
    const move = (e: PointerEvent) => {
      const dx = lastX === null ? 0 : e.clientX - lastX;
      lastX = e.clientX;
      if (!dx) return;
      for (const it of items) {
        const r = it.el.getBoundingClientRect();
        if (e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY < r.bottom + 30) it.v = clamp(it.v - dx * 2.2, -95, 95);
      }
      wake(step);
    };
    const leave = () => (lastX = null);
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    wake(step);
    return () => {
      rest(step);
      for (const it of items) it.el.style.transform = "";
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [ref, ready, host]);
}
