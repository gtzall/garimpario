import { useEffect, type RefObject } from "react";

/**
 * Running a hand through the clothes: every [data-sway] child is a damped
 * spring pushed by the speed of the pointer passing over it. The loop stops as
 * soon as everything hangs still again.
 */
export function useSway(ref: RefObject<HTMLElement | null>, ready: boolean) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !ready || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = [...root.querySelectorAll<HTMLElement>("[data-sway]")].map((el, i) => ({ el, a: i % 2 ? 5 : -6, v: 0 }));
    let frame = 0;
    let before = 0;
    let lastX: number | null = null;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - before) / 1000 || 0.016);
      before = now;
      let moving = false;
      for (const it of items) {
        it.v += (-it.a * 42 - it.v * 2.6) * dt;
        it.a += it.v * dt;
        if (Math.abs(it.a) > 0.04 || Math.abs(it.v) > 0.2) moving = true;
        else it.a = it.v = 0;
        it.el.style.transform = `rotate(${it.a.toFixed(2)}deg)`;
      }
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const start = () => {
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const dx = lastX === null ? 0 : e.clientX - lastX;
      lastX = e.clientX;
      if (!dx) return;
      for (const it of items) {
        const r = it.el.getBoundingClientRect();
        if (e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY < r.bottom + 30) it.v = Math.max(-95, Math.min(95, it.v - dx * 2.2));
      }
      start();
    };
    const leave = () => (lastX = null);
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    start();
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [ref, ready]);
}
