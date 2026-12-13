import { useEffect, useRef } from "react";
import { calm, clamp, rest, spring, still, wake } from "@/lib/clock";

const STEPS = ["Sacola", "Entrega", "PIX", "Envio"];

// where the needle was left, so the next page goes on sewing from there
let sewn = 0;

/** The line of the checkout: a thread is sewn from button to button. `at` is how far it got, 0 to 3, with fractions while a step is being filled in. */
export function Sewing({ at }: { at: number }) {
  const box = useRef<HTMLOListElement>(null);
  const thread = useRef<HTMLSpanElement>(null);
  const needle = useRef<SVGSVGElement>(null);
  const aim = useRef(at);
  const go = useRef<() => void>(() => undefined);
  aim.current = at;

  useEffect(() => {
    const s = { x: Math.min(sewn, aim.current), v: 0 };
    if (calm()) s.x = aim.current;
    const draw = () => {
      const w = thread.current?.clientWidth ?? 0;
      const k = clamp(s.x / (STEPS.length - 1), 0, 1);
      sewn = s.x;
      if (thread.current) thread.current.style.clipPath = `inset(-12px ${(100 - k * 100).toFixed(2)}% -12px 0)`;
      // one stitch is 22 px: the needle dives and comes up once in each
      const dive = Math.sin((k * w * Math.PI) / 11);
      // when it rests it stays stuck in the button
      const moving = clamp(Math.abs(s.v) * 4, 0, 1);
      needle.current?.style.setProperty("transform", `translate(${(k * w).toFixed(1)}px, ${(dive * 8 * moving).toFixed(1)}px) rotate(${(dive * 13 * moving - 38 * (1 - moving)).toFixed(1)}deg)`);
    };
    const step = (dt: number) => {
      spring(s, aim.current, 12, 6.4, dt);
      draw();
      return !still(s, aim.current, 0.002, 0.01);
    };
    go.current = () => {
      if (calm()) {
        s.x = aim.current;
        draw();
      } else wake(step);
    };
    const ro = new ResizeObserver(draw);
    if (box.current) ro.observe(box.current);
    go.current();
    return () => {
      ro.disconnect();
      rest(step);
    };
  }, []);
  useEffect(() => go.current(), [at]);

  return (
    <ol ref={box} aria-label="Passos do pedido" className="sewing">
      <span ref={thread} className="sewing-thread" aria-hidden />
      <svg ref={needle} viewBox="0 0 46 12" className="sewing-needle" aria-hidden>
        <path d="M2 6Q20 1.5 45 6Q20 10.5 2 6Z" fill="rgb(var(--panel))" stroke="rgb(var(--night))" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6 6h6" stroke="rgb(var(--night))" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {STEPS.map((label, i) => {
        const done = at > i;
        return (
          <li key={label} aria-current={Math.floor(at) === i ? "step" : undefined} className={done ? "is-sewn" : ""}>
            <svg data-solid viewBox="0 0 40 40" aria-hidden>
              <circle cx="20" cy="20" r="18" fill={done ? "rgb(var(--blue))" : "rgb(var(--ground))"} stroke="rgb(var(--ink))" strokeWidth="2.4" />
              <circle cx="20" cy="20" r="13" fill="none" stroke="rgb(var(--ink))" strokeWidth="1.2" opacity=".5" />
              {[[15.5, 15.5], [24.5, 15.5], [15.5, 24.5], [24.5, 24.5]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.3" fill="rgb(var(--ink))" />)}
              {done && <path d="M15.5 15.5L24.5 24.5M24.5 15.500L15.5 24.5" stroke="#b3261a" strokeWidth="2.8" strokeLinecap="round" />}
            </svg>
            <span data-solid>{label}{done && Math.floor(at) !== i && <span className="sr-only">, feito</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}
