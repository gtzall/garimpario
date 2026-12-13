import { useEffect, useRef } from "react";
import { calm, clamp, rest, spring, still, wake } from "@/lib/clock";

/** Daylight from a window behind the visitor, broken by its frame and a branch. It shifts as the visitor does, and rests when they rest. */
export function WindowLight() {
  const light = useRef<HTMLDivElement>(null);
  const branch = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (calm()) return;
    const x = { x: 0, v: 0 };
    const y = { x: 0, v: 0 };
    const leaf = { x: 0, v: 0 };
    let toX = 0;
    let toY = 0;
    let before = scrollY;
    const step = (dt: number) => {
      spring(x, toX, 7, 4.4, dt);
      spring(y, toY, 7, 4.4, dt);
      spring(leaf, 0, 11, 1.5, dt);
      if (light.current) light.current.style.transform = `translate3d(${x.x.toFixed(1)}px,${y.x.toFixed(1)}px,0) skewX(-19deg)`;
      if (branch.current) branch.current.style.transform = `translate3d(${(x.x * 1.35).toFixed(1)}px,${(y.x * 1.2).toFixed(1)}px,0) rotate(${leaf.x.toFixed(2)}deg)`;
      return !still(x, toX, 0.3, 1) || !still(y, toY, 0.3, 1) || !still(leaf, 0, 0.03, 0.1);
    };
    const move = (e: PointerEvent) => {
      toX = (e.clientX / innerWidth - 0.5) * -90;
      toY = (e.clientY / innerHeight - 0.5) * -34;
      leaf.v += clamp(e.movementX * 0.02, -0.6, 0.6);
      wake(step);
    };
    const scroll = () => {
      toY = clamp(scrollY * -0.12, -110, 0);
      leaf.v += clamp((scrollY - before) * 0.03, -1.5, 1.5);
      before = scrollY;
      if (scrollY < innerHeight) wake(step);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      rest(step);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  return (
    <div className="daylight" aria-hidden>
      <div ref={light} className="daylight-panes"><i /><i /><i /><i /></div>
      <div ref={branch} className="daylight-branch">
        <svg viewBox="0 0 400 300">
          <path d="M400 20C300 60 190 70 60 150" fill="none" stroke="#26091b" strokeWidth="7" />
          {[[330, 44, 60], [290, 58, 130], [250, 64, 40], [215, 74, 150], [176, 88, 46], [140, 104, 160], [104, 122, 58], [66, 146, 120], [356, 34, 150]].map(([x, y, a]) => <path key={x} d="M0 0C14 -26 52 -30 74 0C52 26 14 24 0 0Z" transform={`translate(${x} ${y}) rotate(${a})`} fill="#26091b" />)}
        </svg>
      </div>
    </div>
  );
}
