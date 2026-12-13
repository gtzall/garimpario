import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { TIMED, freeSpot, type Box, type TracaName } from "@/lib/traca";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { tellTraca, tracaCargo, useTracaState } from "@/lib/tracaStore";
import { Piece } from "./Piece";

/** Wings cut from four different cloths; heavy lids; nothing cute about her. */
export function TracaFigure({ state = "perch", flying = false, className = "", style }: { state?: TracaName; flying?: boolean; className?: string; style?: React.CSSProperties }) {
  const id = useId();
  const night = "rgb(var(--night))";
  const blue = "rgb(var(--blue))";
  const panel = "rgb(var(--panel))";
  const orange = "rgb(var(--tangerine))";
  const line = { stroke: night, strokeWidth: 3.2, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 100 100" className={`traca block overflow-visible ${className}`} data-state={state} data-flying={flying} style={style} aria-hidden>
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
      </defs>
      <g className="body">
        <g className="wing wing-l" {...line}>
          <path d="M46 54C34 58 18 66 14 76C12 86 22 94 34 90C43 86 47 74 47 62Z" fill={`url(#${id}f)`} />
          <path d="M47 42C36 28 14 20 2 24C-2 38 6 58 20 66C32 70 44 64 48 56Z" fill={`url(#${id}c)`} />
        </g>
        <g className="wing wing-r" {...line}>
          <path d="M54 54C66 58 82 66 86 76C88 86 78 94 66 90C57 86 53 74 53 62Z" fill={`url(#${id}d)`} />
          <path d="M53 42C64 28 86 20 98 24C102 38 94 58 80 66C68 70 56 64 52 56Z" fill={`url(#${id}s)`} />
        </g>
        <path d="M50 44C60 48 60 72 50 86C40 72 40 48 50 44Z" fill="#6b3a52" {...line} />
        <path d="M43 62H57M44 69H56M46.5 76H53.5" stroke={night} strokeWidth="2.6" />
        <path d="M36 41C42 47 58 47 64 41L66 50L61 49L60 56L55 53L50 60L45 53L40 56L39 49L34 50Z" fill={panel} {...line} strokeWidth={2.4} />
        <g className="ant" fill="none" stroke={night} strokeLinecap="round">
          <path d="M45 21C42 12 35 6 26 4" strokeWidth="3" />
          <path d="M43 16L37 18M40 12L33.5 14.500M36 8.500L29.5 11.500M44.5 18L46 10M41 12.500L42 5M37 8.500L37 2.5" strokeWidth="2.2" />
        </g>
        <g className="ant ant-r" fill="none" stroke={night} strokeLinecap="round">
          <path d="M55 21C58 12 65 6 74 4" strokeWidth="3" />
          <path d="M57 16L63 18M60 12L66.5 14.500M64 8.500L70.5 11.500M55.5 18L54 10M59 12.500L58 5M63 8.500L63 2.5" strokeWidth="2.2" />
        </g>
        <path d="M50 18C60 18 65 24 65 32C65 40 59 45 50 45C41 45 35 40 35 32C35 24 40 18 50 18Z" fill="#6b3a52" {...line} />
        <g clipPath={`url(#${id}e)`}>
          <rect x="36" y="23" width="28" height="16" fill={panel} />
          <g className="pupil" fill={night}><circle cx="43.6" cy="31.5" r="3" /><circle cx="56.4" cy="31.5" r="3" /></g>
          <rect className="lid" x="36" y="24" width="28" height="14.5" fill="#8f5470" />
        </g>
        <g fill="none" stroke={night} strokeWidth="2"><circle cx="43.6" cy="31" r="6.6" /><circle cx="56.4" cy="31" r="6.6" /></g>
        <path d={state === "sad" ? "M46.5 42.500Q50 40 53.5 42.5" : state === "startled" ? "M48.6 41.500a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0" : "M46.5 41.800H53"} fill="none" stroke={night} strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const BLOCKERS = "a,button,input,select,textarea,label,img,table,dt,dd,li,[data-solid]";
const TEXT = "p,h1,h2,h3";

/** Everything she may not sit on: products, prices, controls and lines of text now on screen. */
function obstacles(own: Element | null): Box[] {
  const out: Box[] = [];
  const push = (rects: DOMRectList) => {
    for (const r of rects) if (r.width && r.height && r.bottom > 0 && r.top < innerHeight) out.push(r);
  };
  document.querySelectorAll(`${BLOCKERS.split(",").map((s) => `#conteudo ${s}`).join(",")},header`).forEach((el) => {
    // list items are layout here, only their content blocks
    if (el.tagName === "LI" || own?.contains(el)) return;
    if (el.matches("[data-hook]")) {
      // a garment: the cloth blocks, and above it only the hook, so she fits between two hangers
      const r = el.getBoundingClientRect();
      const mid = r.left + r.width / 2;
      const hook = { left: mid - 9, right: mid + 9, top: r.top, bottom: r.top + 24 };
      if (r.bottom > 0 && r.top < innerHeight) out.push({ left: r.left, right: r.right, top: r.top + 24, bottom: r.bottom }, hook);
      return;
    }
    push(el.getClientRects());
  });
  const range = document.createRange();
  document.querySelectorAll(TEXT.split(",").map((s) => `#conteudo ${s}`).join(",")).forEach((el) => {
    if (el.matches(".sr-only,[data-behind]")) return;
    range.selectNodeContents(el);
    push(range.getClientRects());
  });
  return out;
}

interface Spot extends Box {
  side: 1 | -1;
}

const headerBottom = () => document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;

function findSpot(size: number, own: Element | null): Spot | null {
  const frame = { left: 4, top: Math.max(0, headerBottom()), right: document.documentElement.clientWidth - 4, bottom: innerHeight };
  const blocked = obstacles(own);
  const perches = [...document.querySelectorAll<HTMLElement>("[data-perch]")];
  // an edge that needs her (an empty result) goes before the others
  perches.sort((a, b) => Number(b.hasAttribute("data-perch-first")) - Number(a.hasAttribute("data-perch-first")));
  for (const perch of perches) {
    const r = perch.getBoundingClientRect();
    if (r.top < frame.top || r.top > frame.bottom || !r.width) continue;
    const wanted = Number(perch.dataset.perch || 0.9);
    const places = [wanted, 0.94, 0.8, 0.66, 0.5, 0.34, 0.2, 0.06].map((f) => {
      // at the very edge of a phone she still sits whole inside the screen
      const x = Math.min(Math.max(r.left + r.width * f, frame.left + size / 2), frame.right - size / 2);
      // her feet hold the edge at 84% of the drawing, the tail hangs below it
      return { left: x - size / 2, right: x + size / 2, top: r.top - size * 0.84, bottom: r.top - 1, side: (x > innerWidth / 2 ? -1 : 1) as 1 | -1 };
    });
    const spot = freeSpot(places, blocked, frame);
    if (spot) return spot;
  }
  return null;
}

const FLIGHT = 900;

export function Traca() {
  const s = useTracaState();
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; side: 1 | -1 } | null>(null);
  const [flying, setFlying] = useState(false);
  const [shown, setShown] = useState(false);
  const [tag, setTag] = useState<{ x: number; y: number } | null>(null);
  const [gone, setGone] = useState(s.name === "dismissed");
  const size = typeof window !== "undefined" && window.innerWidth < 768 ? 58 : 84;

  // document coordinates, so she scrolls with the thing she sits on
  const place = useCallback((b: Spot) => {
    const o = root.current!.getBoundingClientRect();
    setAt({ x: b.left - o.left, y: b.top - o.top, side: b.side });
    setShown(true);
    setFlying(!reduce);
  }, [reduce]);

  useEffect(() => {
    if (!flying) return;
    const t = setTimeout(() => setFlying(false), FLIGHT);
    return () => clearTimeout(t);
  }, [flying, at]);

  // moves only when the current spot is off screen or got covered
  const settle = useCallback((force: boolean) => {
    if (!root.current) return;
    if (!force && figure.current) {
      const r = figure.current.getBoundingClientRect();
      const here = { left: r.left + 4, right: r.right - 4, top: r.top + 4, bottom: r.top + size * 0.8 };
      if (r.width && freeSpot([here], obstacles(root.current), { left: 0, top: headerBottom(), right: innerWidth, bottom: innerHeight })) return;
    }
    const spot = findSpot(size, root.current);
    if (spot) place(spot);
    else setShown(false);
  }, [place, size]);

  // ---- arrive, carry, leave, and states that end alone ----
  useEffect(() => {
    if (s.name === "dismissed") {
      setTag(null);
      setFlying(!reduce);
      setAt((p) => p && { ...p, y: p.y - 260, x: p.x + p.side * -120 });
      setShown(false);
      const t = setTimeout(() => setGone(true), reduce ? 0 : 700);
      return () => clearTimeout(t);
    }
    setGone(false);
    if (s.name === "arrive") {
      let land: ReturnType<typeof setTimeout>;
      const t = setTimeout(() => {
        settle(true);
        land = setTimeout(() => tellTraca({ type: "landed" }), reduce ? 0 : FLIGHT);
      }, reduce ? 60 : 350);
      return () => {
        clearTimeout(t);
        clearTimeout(land);
      };
    }
    if (s.name === "sad") settle(true);
    if (s.name === "carry") {
      const bag = document.getElementById("sacola")?.getBoundingClientRect();
      if (bag) place({ left: bag.left + bag.width / 2 - size / 2, right: 0, top: headerBottom() - size * 0.12, bottom: 0, side: -1 });
    }
    const ms = TIMED[s.name];
    if (!ms) return;
    const t = setTimeout(() => {
      const wasCarrying = s.name === "carry";
      tellTraca({ type: "settled" });
      if (wasCarrying) settle(true);
    }, ms);
    return () => clearTimeout(t);
  }, [s, reduce, place, settle, size]);

  // ---- keep to a free edge while the page moves under her ----
  useEffect(() => {
    if (s.name === "dismissed" || s.name === "carry" || s.name === "arrive") return;
    let t: ReturnType<typeof setTimeout>;
    const later = () => {
      clearTimeout(t);
      t = setTimeout(() => settle(false), 260);
    };
    const ro = new ResizeObserver(later);
    const main = document.getElementById("conteudo");
    if (main) ro.observe(main);
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => {
      clearTimeout(t);
      ro.disconnect();
      window.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
    };
  }, [s.name, settle]);

  // ---- she watches the pointer, dozes off, and gets startled ----
  useEffect(() => {
    if (reduce || s.name === "dismissed") return;
    let idle: ReturnType<typeof setTimeout>;
    let last = { x: 0, y: 0, t: 0 };
    let frame = 0;
    const awake = () => {
      clearTimeout(idle);
      idle = setTimeout(() => tellTraca({ type: "idle" }), 20_000);
    };
    const move = (e: PointerEvent) => {
      awake();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = figure.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.3);
        const d = Math.hypot(dx, dy);
        const speed = Math.hypot(e.clientX - last.x, e.clientY - last.y) / Math.max(1, e.timeStamp - last.t);
        last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        const svg = el.querySelector<SVGElement>(".traca");
        svg?.style.setProperty("--ox", `${(dx / (d || 1)) * Math.min(3, d / 40)}px`);
        svg?.style.setProperty("--oy", `${(dy / (d || 1)) * Math.min(3, d / 40)}px`);
        if (d < 150 && speed > 3.2) tellTraca({ type: "spook" });
        else tellTraca({ type: d < 220 ? "near" : "far" });
      });
    };
    awake();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("scroll", awake, { passive: true });
    window.addEventListener("keydown", awake);
    return () => {
      clearTimeout(idle);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("scroll", awake);
      window.removeEventListener("keydown", awake);
    };
  }, [reduce, s.name]);

  // ---- the sewn label she talks through: shown only where it covers nothing ----
  const line = s.name === "arrive" ? null : s.line;
  useLayoutEffect(() => {
    if (!line || !at || !shown || !label.current || !root.current) return setTag(null);
    const o = root.current.getBoundingClientRect();
    const w = label.current.offsetWidth;
    const h = label.current.offsetHeight;
    const x = at.x + o.left;
    const y = at.y + o.top;
    const box = (left: number, top: number) => ({ left, top, right: left + w, bottom: top + h });
    const beside = [x - w - 6, x + size + 6];
    if (at.side === 1) beside.reverse();
    const spots = [
      ...beside.flatMap((left) => [box(left, y + size * 0.3), box(left, y + size * 0.75 - h), box(left, y - 4), box(left, headerBottom() + 4), box(left, y - h * 0.7)]),
      ...[x + size - w, x, x + size / 2 - w / 2].flatMap((left) => [box(left, y - h - 4), box(left, y + size + 4)]),
    ];
    const free = freeSpot(spots, obstacles(root.current), { left: 4, top: s.name === "carry" ? 0 : headerBottom() + 2, right: document.documentElement.clientWidth - 4, bottom: innerHeight - 4 });
    setTag(free && { x: free.left - o.left, y: free.top - o.top });
  }, [line, at, shown, size, s.name]);

  const dismiss = (e: React.MouseEvent) => {
    tellTraca({ type: "dismiss" });
    // keyboard users land on the control that brings her back
    if (e.detail === 0) setTimeout(() => document.getElementById("chamar-traca")?.focus(), 50);
  };

  return (
    <>
      <p className="sr-only" aria-live="polite">{line ? `Traça diz: ${line}` : ""}</p>
      <div ref={root} className={`pointer-events-none absolute left-0 top-0 h-0 w-full ${s.name === "carry" ? "z-50" : "z-30"}`}>
        {!gone && (
          <>
            <div className="traca-x absolute left-0 top-0" style={{ transform: `translateX(${at?.x ?? -120}px)` }}>
              <div ref={figure} className="traca-y" style={{ width: size, height: size, transform: `translateY(${at?.y ?? 120}px)` }}>
                <button
                  type="button"
                  onClick={dismiss}
                  className={`group relative block h-full w-full transition-opacity duration-500 ${shown ? "pointer-events-auto opacity-100" : "opacity-0"}`}
                  tabIndex={shown ? 0 : -1}
                  aria-hidden={!shown}
                  aria-label="Traça, a mascote. Toque para dispensar"
                  title="Dispensar a Traça"
                >
                  <TracaFigure state={s.name} flying={flying} style={{ "--side": at?.side ?? 1 } as React.CSSProperties} />
                  <span className={`absolute -right-1 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-night text-panel transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${line ? "opacity-100" : "opacity-0"}`} aria-hidden>
                    <svg viewBox="0 0 10 10" width="10" height="10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2 2l6 6M8 2L2 8" /></svg>
                  </span>
                  {s.name === "carry" && (
                    <span className="sticker absolute left-1/2 top-[70%] block h-16 w-16 -translate-x-1/2" aria-hidden>
                      <Piece images={tracaCargo()} />
                    </span>
                  )}
                </button>
              </div>
            </div>
            {line && (
              <div
                ref={label}
                aria-hidden
                className={`panel absolute left-0 top-0 w-max max-w-[205px] px-3 py-2 text-[14px] font-medium leading-[1.25] outline-dashed outline-1 -outline-offset-[3px] md:text-[16px] outline-ink/45 transition-opacity duration-300 md:max-w-[250px] ${tag ? "opacity-100" : "opacity-0"}`}
                style={{ transform: `translate(${tag?.x ?? 0}px, ${tag?.y ?? 0}px)` }}
              >
                {line}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
