import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Product } from "@shared/types";
import { cutFor } from "@/lib/cutouts";
import { marksFor, type Mark } from "@/lib/marks";
import { afterPaint, can3D, give3DUp } from "@/lib/webgl";
import type { Hand } from "@/three/hand";
import { Piece } from "./Piece";

const sideName = (degrees: number) => {
  const d = ((degrees % 360) + 360) % 360;
  return d < 50 || d > 310 ? "frente" : d > 130 && d < 230 ? "verso" : "de lado";
};

/** The piece on show: it hangs, turns when dragged and has its flaws pointed at. Without 3D it is the still cutout with the same marks. */
export function InHand({ product, faded, look }: { product: Product; faded: boolean; look?: { text: string } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const hand = useRef<Hand | null>(null);
  const pins = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState(false);
  const [degrees, setDegrees] = useState(0);
  const cut = cutFor(product.images);
  const marks = marksFor(product);
  const shape = cut ? (cut.kind === "object" ? cut.box : [0, 0, 264, 348]) : [0, 0, 400, 500];
  const wide = shape[2] > shape[3];

  /** Each pin sits on its point and is tied to its note, which stays put. */
  const pinDown = useCallback((marks: Mark[], at: { x: number; y: number; facing: number }[]) => {
    const w = box.current?.clientWidth ?? 0;
    const h = box.current?.clientHeight ?? 0;
    at.forEach((p, i) => {
      const g = pins.current?.children[i] as SVGGElement | undefined;
      if (!g) return;
      g.style.opacity = p.facing > 0.2 ? "1" : "0";
      const x = (marks[i].nx / 100) * w + 40;
      const y = (marks[i].ny / 100) * h + 14;
      const d = `M${x.toFixed(1)} ${y.toFixed(1)}Q${((x + p.x) / 2 + 10).toFixed(1)} ${((y + p.y) / 2).toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      for (const path of g.querySelectorAll("path")) path.setAttribute("d", d);
      g.querySelector("g")!.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    });
  }, []);

  const key = JSON.stringify([product.images, marks, product.size]);
  useLayoutEffect(() => {
    if (live || !box.current) return;
    const el = box.current;
    const still = () => {
      const marks = (JSON.parse(key) as [string[], Mark[]])[1];
      pinDown(marks, marks.map((m) => ({ x: (m.x / 100) * el.clientWidth, y: (m.y / 100) * el.clientHeight, facing: 1 })));
    };
    const ro = new ResizeObserver(still);
    ro.observe(el);
    return () => ro.disconnect();
  }, [key, live, pinDown]);

  useEffect(() => {
    const [images, marks, size] = JSON.parse(key) as [string[], Mark[], string];
    if (!images.length) return;
    let on = true;
    const drop = () => {
      hand.current?.dispose();
      hand.current = null;
      setLive(false);
    };
    const off = afterPaint(async () => {
      if (!(await can3D()) || !on) return;
      const [{ mountHand }, { RELIEF }] = await Promise.all([import("@/three/hand"), import("@/three/relief")]);
      if (!on || !box.current) return;
      const name = images[0].match(/^\/seed\/([a-z-]+)\.jpg$/)?.[1] ?? "";
      // a picture that does not load keeps the drawing, which says so itself
      const made = await mountHand({
        host: box.current,
        images,
        relief: RELIEF[name] ?? (cutFor(images)?.kind === "cloth" ? "cloth" : "slab"),
        size: size && size !== "Único" ? size : null,
        points: marks.map((m) => [m.x / 100, m.y / 100]),
        onPoints: (at) => pinDown(marks, at),
        onTurn: setDegrees,
        onLost: () => {
          give3DUp();
          drop();
        },
      }).catch(() => null);
      if (!made) return;
      if (!on) return made.dispose();
      hand.current = made;
      setLive(true);
    });
    return () => {
      on = false;
      off();
      drop();
    };
  }, [key, pinDown]);

  // "Ver onde": the front comes round, and the ring of that flaw closes in on it
  useEffect(() => {
    if (!look) return;
    hand.current?.turn(null);
    const i = marksFor(product).findIndex((m) => m.text === look.text);
    pins.current?.children[i]?.querySelector(":scope > g > g")?.animate([{ transform: "scale(4.5)", opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: "scale(1)", opacity: 1 }], { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 620, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [look, product]);

  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -30, ArrowRight: 30, Home: null }[e.key];
    if (by === undefined || !hand.current) return;
    e.preventDefault();
    hand.current.turn(by);
  };
  const slider = live && {
    role: "slider",
    tabIndex: 0,
    "aria-label": `Girar ${product.title}`,
    "aria-valuemin": -360,
    "aria-valuemax": 360,
    "aria-valuenow": Math.max(-360, Math.min(360, degrees)),
    "aria-valuetext": sideName(degrees),
    onKeyDown: keys,
  };

  return (
    <div
      ref={box}
      {...slider}
      className={`relative max-h-full max-w-full select-none [view-transition-name:piece] ${live ? "cursor-grab touch-pan-y active:cursor-grabbing" : ""}`}
      style={{ aspectRatio: `${shape[2]} / ${shape[3]}`, ...(wide ? { width: "100%" } : { height: "100%" }) }}
    >
      <div className={`h-full w-full ${live ? "opacity-0" : "sticker"} ${faded ? "grayscale" : ""}`}>
        <Piece images={product.images} title={product.title} eager large />
      </div>
      {marks.length > 0 && (
        <>
          <svg ref={pins} className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible" aria-hidden>
            {marks.map((m) => (
              <g key={m.text} fill="none" className="transition-opacity duration-200">
                <path className="max-md:hidden" stroke="rgb(var(--panel))" strokeWidth="5" strokeLinecap="round" />
                <path className="max-md:hidden" stroke="rgb(var(--night))" strokeWidth="2" strokeLinecap="round" strokeDasharray="7 5" />
                <g><g>
                  <circle r="13" stroke="rgb(var(--panel))" strokeWidth="5" />
                  <circle r="13" stroke="rgb(var(--night))" strokeWidth="2" strokeDasharray="5 3.2" />
                </g></g>
              </g>
            ))}
          </svg>
          <ul aria-label="Marcas desta peça" className="pointer-events-none absolute inset-0 z-10 hidden md:block">
            {marks.map((m) => <li key={m.text} className="panel absolute whitespace-nowrap px-3 py-1.5 font-type text-[16px] font-bold first-letter:uppercase" style={{ left: `${m.nx}%`, top: `${m.ny}%` }}>{m.text}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}
