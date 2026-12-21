import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { NAME, freeSpot, timeOf, type Box, type FiloName } from "@/lib/filo";
import { clamp, rest, spring, still, wake } from "@/lib/clock";
import { LINE, afterOpening } from "@/lib/moments";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { tellFilo, filoCargo, useFiloStaged, useFiloState } from "@/lib/filoStore";
import { bust, drawn, type Look, type Pose } from "@/filo/draw";
import { POSES, type PoseName } from "@/filo/poses";
import { Puppet, VIEW, copy } from "@/filo/puppet";

const BLOCKERS = "a,button,input,select,textarea,label,img,table,dt,dd,li,[data-solid]";
const TEXT = "p,h1,h2,h3";

/** Everything she may not stand in front of: products, prices, controls and lines of text now on screen. */
function obstacles(own: Element | null): Box[] {
  const out: Box[] = [];
  const push = (rects: DOMRectList) => {
    for (const r of rects) if (r.width && r.height && r.bottom > 0 && r.top < innerHeight) out.push(r);
  };
  document.querySelectorAll(`${BLOCKERS.split(",").map((s) => `#conteudo ${s}`).join(",")},header`).forEach((el) => {
    // list items are layout here, only their content blocks
    if (el.tagName === "LI" || own?.contains(el)) return;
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

/** A place behind an edge: the box of what shows above it, and which way she faces. */
interface Spot extends Box {
  side: 1 | -1;
  /** how much of her comes up: 1 to the jeans, less under a low ceiling, where only her head and hands show */
  rise: number;
  /** the edge itself: when it goes, she goes */
  edge: HTMLElement;
}

const headerBottom = () => document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
const [VX, VY, VW, VH] = VIEW.peek;

function findSpot(w: number, h: number, own: Element | null): Spot | null {
  const frame = { left: 4, top: Math.max(0, headerBottom()), right: document.documentElement.clientWidth - 4, bottom: innerHeight };
  const blocked = obstacles(own);
  const edges = [...document.querySelectorAll<HTMLElement>("[data-perch]")];
  // an edge that needs her (an empty result) goes before the others
  edges.sort((a, b) => Number(b.hasAttribute("data-perch-first")) - Number(a.hasAttribute("data-perch-first")));
  for (const edge of edges) {
    const r = edge.getBoundingClientRect();
    // room above the edge: under a low ceiling she shows the head and the hands on the edge, not less
    const room = Math.min(h * 0.96, r.top - frame.top - 2);
    if (room < h * 0.5 || r.top > frame.bottom || !r.width) continue;
    const wanted = Number(edge.dataset.perch || 0.9);
    const places = [wanted, 0.94, 0.8, 0.66, 0.5, 0.34, 0.2, 0.06].map((f) => {
      const x = clamp(r.left + r.width * f, frame.left + w / 2, frame.right - w / 2);
      // the hair is round: its top corners are free, so only the middle of the box has to be
      return { left: x - w * 0.44, right: x + w * 0.44, top: r.top - room, bottom: r.top - 1, side: (x > innerWidth / 2 ? -1 : 1) as 1 | -1, rise: room / (h * 0.96), edge };
    });
    const spot = freeSpot(places, blocked, frame);
    if (spot) return { ...spot, left: spot.left - w * 0.06, right: spot.right + w * 0.06 };
  }
  return null;
}

/** Which pose each state starts in, and what follows on its own: [pose, ms after the state began]. */
const SCRIPT: Record<FiloName, [PoseName, number][]> = {
  arrive: [["perch", 0]], greet: [["greet", 0], ["perch", 2600]], perch: [["perch", 0]], look: [["look", 0]], point: [["point", 0]],
  sleep: [["sleep", 0]], startled: [["startled", 0]], stitch: [["stitch", 0]], mend: [["stitch", 0]], search: [["search", 0]], sad: [["sad", 0]], lamp: [["lamp", 0]],
  // folds it against her chest, then over the shoulder into the bag
  carry: [["carry", 0], ["throw", 520], ["perch", 1150]],
  giveBack: [["giveBack", 0], ["perch", 1600]],
  receipt: [["receipt", 0]], dismissed: [["perch", 0]],
};
/** Where a state ends up: the only pose shown when motion is reduced. */
const lastOf = (name: FiloName) => SCRIPT[name][SCRIPT[name].length - 1][0];

/** The small movement that belongs to a state, on top of its pose. t in seconds since it began. */
function alive(name: FiloName, p: Pose, t: number, aim: { x: number; y: number; on: boolean }): Pose {
  const s = Math.sin;
  const q = copy(p);
  const nudge = (arm: "near" | "far", dx: number, dy: number, dr = 0) => {
    const w = q[arm].p[2];
    q[arm].p[2] = [w[0] + dx, w[1] + dy];
    q[arm].r = (q[arm].r ?? 0) + dr;
  };
  switch (name) {
    case "greet":
      if (t < 1.7) nudge("near", s(t * 13) * 9, -Math.abs(s(t * 6.5)) * 4, s(t * 13) * 12);
      return q;
    case "look":
      q.tilt += clamp(aim.x / 30, -9, 9);
      q.head = [q.head[0] + clamp(aim.x / 70, -3, 3), q.head[1]];
      return q;
    case "sleep":
      q.head = [q.head[0], q.head[1] + s(t * 1.6) * 1.6];
      q.tilt += s(t * 0.8) * 2;
      return q;
    case "stitch":
    case "mend": {
      const pace = name === "mend" ? 5 : 11;
      // the needle goes in and out of the heart she just sewed, slower on her own sock
      nudge("near", s(t * pace) * 6, Math.cos(t * pace) * 5, s(t * pace) * 8);
      return q;
    }
    case "search":
      q.tilt += s(t * 3.1) * 8;
      q.head = [q.head[0] + s(t * 3.1) * 4, q.head[1]];
      nudge("near", s(t * 6.2) * 6, 0);
      nudge("far", -s(t * 6.2) * 6, 0);
      return q;
    case "sad":
      q.head = [q.head[0], q.head[1] + (t % 2.8 < 0.4 ? s(((t % 2.8) / 0.4) * Math.PI) * 3 : 0)];
      return q;
    case "lamp":
      q.tilt += s(t * 3.6) * 5;
      return q;
    case "point":
      nudge("near", Math.max(0, s(t * 6)) * -6, 0);
      return q;
    case "startled":
      q.tilt += t < 0.4 ? s(t * 60) * 4 * (1 - t / 0.4) : 0;
      return q;
    default:
      return q;
  }
}

/** Every state that keeps moving by itself after its pose is reached. */
const MOVING = new Set<FiloName>(["greet", "look", "sleep", "stitch", "mend", "search", "sad", "lamp", "point", "startled"]);

function newMotion() {
  return {
    dip: { x: 1.15, v: 0 }, dipTo: 1.15, up: 0,
    placed: null as Spot | null, next: null as Spot | null, then: null as (() => void) | null,
    flip: false, since: 0, cue: 0, time: 0,
    aim: { x: 0, y: 0, on: false }, blink: 0, glance: 0,
  };
}

export function Filo() {
  const s = useFiloState();
  const staged = useFiloStaged();
  const onStage = useRef(staged);
  onStage.current = staged;
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const group = useRef<SVGGElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const puppet = useRef<Puppet | null>(null);
  const motion = useRef(newMotion());
  const now = useRef(s);
  const [at, setAt] = useState<Spot | null>(null);
  const [shown, setShown] = useState(false);
  const [moving, setMoving] = useState(false);
  const [tag, setTag] = useState<{ x: number; y: number } | null>(null);
  const [gone, setGone] = useState(s.name === "dismissed");
  const W = typeof window !== "undefined" && window.innerWidth < 768 ? 64 : 92;
  const H = (W * VH) / VW;
  const look = useMemo<Look>(() => ({ top: "henley" }), []);

  const pose = useCallback((name: PoseName): Pose => {
    let p = POSES[name];
    const top = filoCargo();
    // what she folds is the piece that was added; a piece with no drawing of its own is dropped in by hand
    if (name === "carry" && p.near.hold) p = { ...p, near: top ? { ...p.near, hold: { ...p.near.hold, top } } : { ...p.near, hold: undefined } };
    return { ...p, flip: motion.current.flip };
  }, []);

  // ---------- one frame of her ----------
  const step = useMemo(() => (dt: number) => {
    const m = motion.current;
    const pup = puppet.current;
    if (!pup || !body.current) return false;
    m.time += dt;
    m.since += dt;
    const name = now.current.name;
    let busy = pup.step(dt);

    // the rest of a state's script
    const script = SCRIPT[name];
    while (m.cue < script.length && script[m.cue][1] <= m.since * 1000) pup.go(pose(script[m.cue++][0]));

    // down behind the edge, across, and up again
    const down = m.dipTo > 1;
    spring(m.dip, m.dipTo, down ? 520 : 300, down ? 38 : 19, dt);
    if (!still(m.dip, m.dipTo, 0.004, 0.05)) busy = true;
    if (m.next && m.dip.x > 1) {
      const spot = m.next;
      m.next = null;
      m.placed = spot;
      m.flip = spot.side === -1;
      pup.set({ ...pup.to, flip: m.flip });
      if (mover.current) Object.assign(mover.current.style, { transform: `translate3d(${spot.left}px,${spot.bottom}px,0)` });
      m.dipTo = m.up = 1 - spot.rise;
      m.dip.v = -1.2;
    }
    if (m.dipTo === m.up && m.then && m.dip.x < m.up + 0.08) {
      const then = m.then;
      m.then = null;
      then();
    }
    if (m.dipTo > 1 && !m.next && m.then && m.dip.x > 1.1) {
      const then = m.then;
      m.then = null;
      then();
    }

    if (m.blink > 0) {
      m.blink -= dt;
      busy = true;
    }
    if (m.glance > 0) {
      m.glance -= dt;
      busy = true;
    }
    if (MOVING.has(name) && m.dip.x < 1) busy = true;

    const shape = alive(name, pup.now(), m.since, m.aim);
    const gaze: [number, number] | undefined = m.glance > 0 || (m.aim.on && (name === "look" || name === "perch")) ? [clamp(m.aim.x / 160, -1, 1), clamp(m.aim.y / 160, -0.8, 1)] : undefined;
    pup.draw(shape, { gaze, blink: m.blink > 0 ? 1 : 0 });
    body.current.style.transform = `translate3d(0,${(m.dip.x * H).toFixed(2)}px,0)`;
    return busy;
  }, [H, pose]);

  useEffect(() => () => rest(step), [step]);
  useLayoutEffect(() => {
    if (group.current && puppet.current?.g !== group.current) puppet.current = new Puppet(group.current, "fe", POSES.perch, look);
  }, [look, gone]);

  // ---------- going places ----------

  /** Ducks behind the edge she is on, comes up behind the next one. Document coordinates: she scrolls with the edge. */
  const place = useCallback((spot: Spot, then?: () => void) => {
    const m = motion.current;
    const o = root.current!.getBoundingClientRect();
    const local: Spot = { ...spot, left: spot.left - o.left, right: spot.right - o.left, top: spot.top - o.top, bottom: spot.bottom - o.top };
    setAt(local);
    setShown(true);
    if (reduce) {
      m.placed = local;
      m.flip = local.side === -1;
      m.dip.x = m.dipTo = m.up = 1 - local.rise;
      if (mover.current) mover.current.style.transform = `translate3d(${local.left}px,${local.bottom}px,0)`;
      if (body.current) body.current.style.transform = `translate3d(0,${(m.up * H).toFixed(1)}px,0)`;
      puppet.current?.set(pose(lastOf(now.current.name)));
      puppet.current?.draw();
      then?.();
      return;
    }
    const same = m.placed && Math.abs(m.placed.left - local.left) < 2 && Math.abs(m.placed.bottom - local.bottom) < 2;
    if (same && m.dipTo === m.up) {
      then?.();
      return;
    }
    m.next = local;
    m.dipTo = 1.15;
    m.then = () => {
      setMoving(false);
      then?.();
    };
    setMoving(true);
    wake(step);
  }, [reduce, step, pose, H]);

  /** No edge is free, or she was sent away: down behind the edge, and gone. */
  const duck = useCallback((then?: () => void) => {
    const m = motion.current;
    const done = () => {
      setShown(false);
      m.placed = null;
      then?.();
    };
    m.next = null;
    if (reduce || !m.placed) return done();
    m.dipTo = 1.15;
    m.then = done;
    wake(step);
  }, [reduce, step]);

  // moves only when the current spot is off screen or got covered
  const settle = useCallback((force: boolean, then?: () => void) => {
    const m = motion.current;
    if (!root.current) return;
    if (onStage.current) return duck(then);
    if (!force && m.placed && shown) {
      const o = root.current.getBoundingClientRect();
      const p = m.placed;
      const here = { left: p.left + o.left + W * 0.1, right: p.right + o.left - W * 0.1, top: p.top + o.top + 4, bottom: p.bottom + o.top - 2 };
      const held = p.edge.isConnected && Math.abs(p.edge.getBoundingClientRect().top - 1 - p.bottom - o.top) < 4;
      if (held && freeSpot([here], obstacles(root.current), { left: 0, top: headerBottom(), right: innerWidth, bottom: innerHeight })) return then?.();
    }
    const spot = findSpot(W, H, root.current);
    if (spot) place(spot, then);
    else duck(then);
  }, [place, duck, W, H, shown]);
  const settleNow = useRef(settle);
  settleNow.current = settle;

  // ---- a new state: its pose, where she goes for it, and when it ends ----
  useEffect(() => {
    now.current = s;
    const m = motion.current;
    m.since = 0;
    m.cue = 0;
    if (reduce) {
      puppet.current?.set(pose(lastOf(s.name)));
      puppet.current?.draw();
    } else wake(step);
    if (s.name === "dismissed") {
      setTag(null);
      duck(() => setGone(true));
      return;
    }
    setGone(false);
    if (s.name === "arrive") {
      let t: ReturnType<typeof setTimeout> | undefined;
      const off = afterOpening(() => (t = setTimeout(() => settleNow.current(true, () => tellFilo({ type: "landed" })), reduce ? 60 : 240)));
      return () => {
        off();
        clearTimeout(t);
      };
    }
    // a startled jump: up from behind the edge, and down again
    if (s.name === "startled" && !reduce) m.dip.v -= 3.2;
    if (s.name === "search" || s.name === "receipt") settleNow.current(true);
    // the last piece out of the bag takes the list she stood behind with it
    if (s.name === "giveBack") settleNow.current(false);
    const ms = timeOf(s);
    if (!ms) return;
    const t = setTimeout(() => tellFilo({ type: "settled" }), ms);
    return () => clearTimeout(t);
  }, [s, reduce, step, duck, pose]);

  // ---- a scene of hers plays elsewhere on the page: she is there, not here ----
  const wasStaged = useRef(false);
  useEffect(() => {
    if (staged === wasStaged.current) return;
    wasStaged.current = staged;
    if (now.current.name === "dismissed") return;
    if (staged) duck();
    else if (now.current.name !== "arrive") settleNow.current(true);
  }, [staged, duck]);

  // ---- keep to a free edge while the page moves under her ----
  useEffect(() => {
    if (s.name === "dismissed" || s.name === "arrive" || staged) return;
    let t: ReturnType<typeof setTimeout>;
    const later = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (now.current.name === "sleep") tellFilo({ type: "wake" });
        else settleNow.current(false);
      }, 260);
    };
    const ro = new ResizeObserver(later);
    const main = document.getElementById("conteudo");
    // observing reports once right away, which must not wake her
    if (main && s.name !== "sleep") ro.observe(main);
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => {
      clearTimeout(t);
      ro.disconnect();
      window.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
    };
  }, [s.name, staged]);

  // ---- blinks, at uneven times, sometimes twice ----
  useEffect(() => {
    if (reduce || gone || s.name === "sleep" || s.name === "dismissed") return;
    let t: ReturnType<typeof setTimeout>;
    const later = () => {
      t = setTimeout(() => {
        if (!document.hidden) {
          motion.current.blink = 0.11;
          wake(step);
          if (Math.random() < 0.2) setTimeout(() => (motion.current.blink = 0.1), 230);
        }
        later();
      }, 2200 + Math.random() * 4300);
    };
    later();
    return () => clearTimeout(t);
  }, [reduce, gone, s.name, step]);

  // ---- she watches the pointer, glances at every tap, dozes off and gets startled ----
  useEffect(() => {
    if (reduce || s.name === "dismissed") return;
    let idle: ReturnType<typeof setTimeout>;
    let last = { x: 0, y: 0, t: 0 };
    const countDown = () => {
      clearTimeout(idle);
      idle = setTimeout(() => tellFilo({ type: "idle" }), 20_000);
    };
    const awake = () => {
      if (now.current.name === "mend") tellFilo({ type: "wake" });
      countDown();
    };
    const aimAt = (e: PointerEvent) => {
      const m = motion.current;
      const o = root.current?.getBoundingClientRect();
      if (!o || !m.placed) return Infinity;
      m.aim.x = e.clientX - (o.left + (m.placed.left + m.placed.right) / 2);
      m.aim.y = e.clientY - (o.top + m.placed.top + H * 0.42);
      m.aim.on = true;
      return Math.hypot(m.aim.x, m.aim.y);
    };
    const move = (e: PointerEvent) => {
      awake();
      const d = aimAt(e);
      const speed = Math.hypot(e.clientX - last.x, e.clientY - last.y) / Math.max(1, e.timeStamp - last.t);
      last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      wake(step);
      if (d < 150 && speed > 3.2) tellFilo({ type: "spook" });
      else tellFilo({ type: d < 240 ? "near" : "far" });
    };
    // every tap: she looks at it at once and gives a small start
    const tap = (e: PointerEvent) => {
      awake();
      if (aimAt(e) === Infinity) return;
      const m = motion.current;
      m.glance = 0.9;
      if (m.dipTo === m.up && !m.next) m.dip.v -= 0.7;
      wake(step);
    };
    countDown();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", tap, { passive: true });
    window.addEventListener("scroll", awake, { passive: true });
    window.addEventListener("keydown", awake);
    return () => {
      clearTimeout(idle);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", tap);
      window.removeEventListener("scroll", awake);
      window.removeEventListener("keydown", awake);
    };
  }, [reduce, s.name, H, step]);

  // ---- the sewn label she talks through: shown only where it covers nothing ----
  const line = s.name === "arrive" ? null : s.line;
  useLayoutEffect(() => {
    if (!line || !at || !shown || moving || staged || !label.current || !root.current) return setTag(null);
    const o = root.current.getBoundingClientRect();
    const w = label.current.offsetWidth;
    const h = label.current.offsetHeight;
    const x = at.left + o.left;
    const y = at.top + o.top;
    const box = (left: number, top: number) => ({ left, top, right: left + w, bottom: top + h });
    const beside = [x - w - 4, x + W + 4];
    if (at.side === 1) beside.reverse();
    const spots = [
      ...beside.flatMap((left) => [box(left, y + H * 0.2), box(left, y + H - h - 4), box(left, y - 4), box(left, y - h * 0.6)]),
      ...[x + W - w, x, x + W / 2 - w / 2].flatMap((left) => [box(left, y - h - 4)]),
    ];
    const free = freeSpot(spots, obstacles(root.current), { left: 4, top: headerBottom() + 2, right: document.documentElement.clientWidth - 4, bottom: innerHeight - 4 });
    setTag(free && { x: free.left - o.left, y: free.top - o.top });
  }, [line, at, shown, moving, staged, W, H]);

  const dismiss = (e: React.MouseEvent) => {
    tellFilo({ type: "dismiss" });
    // keyboard users land on the control that brings her back
    if (e.detail === 0) setTimeout(() => document.getElementById("chamar-filo")?.focus(), 50);
  };

  return (
    <>
      <p className="sr-only" aria-live="polite">{line && !staged ? `${NAME} diz: ${line}` : ""}</p>
      <div ref={root} data-lights className="pointer-events-none absolute left-0 top-0 z-30 h-0 w-full">
        {!gone && (
          <>
            {/* the box ends at the edge: below it she is behind the page */}
            <div ref={mover} className={`absolute left-0 top-0 ${reduce ? "transition-opacity duration-200" : ""}`} style={{ width: W, height: H, marginTop: -H, clipPath: "inset(-70% -45% 0 -45%)", opacity: reduce && !shown ? 0 : 1, visibility: shown ? "visible" : "hidden" }}>
              <div ref={body} className="h-full w-full will-change-transform" style={{ transform: reduce ? "none" : `translate3d(0,${H * 1.15}px,0)` }}>
                <button
                  type="button"
                  onClick={dismiss}
                  className={`group relative block h-full w-full ${shown && !staged ? "pointer-events-auto" : ""}`}
                  tabIndex={shown && !staged ? 0 : -1}
                  aria-hidden={!shown || staged}
                  aria-label={`${NAME}, a moradora do armário. Toque para dispensar`}
                  title={`Dispensar a ${NAME}`}
                  data-state={s.name}
                  id="filo"
                >
                  <svg viewBox={`${VX} ${VY} ${VW} ${VH}`} className="block h-full w-full overflow-visible" aria-hidden>
                    <g ref={group} filter="url(#filo-cut)" />
                  </svg>
                  <span className={`absolute -right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-night text-panel transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${line && !moving ? "opacity-100" : "opacity-0"}`} aria-hidden>
                    <svg viewBox="0 0 10 10" width="10" height="10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2 2l6 6M8 2L2 8" /></svg>
                  </span>
                </button>
              </div>
            </div>
            {line && !staged && (
              <div ref={label} aria-hidden className="absolute left-0 top-0 w-max" style={{ transform: `translate(${tag?.x ?? 0}px, ${tag?.y ?? 0}px)` }}>
                <div className={`speech panel max-w-[205px] px-3 py-2 text-[14px] font-medium leading-[1.25] outline-dashed outline-1 -outline-offset-[3px] outline-ink/45 md:max-w-[250px] md:text-[16px] ${tag ? "is-on" : ""}`} style={{ transformOrigin: at?.side === 1 ? "0 60%" : "100% 60%" }}>
                  {line.split(" ").map((w, i) => <span key={`${line}${i}`} className="word" style={{ animationDelay: `${LINE.gesture + i * LINE.word}ms` }}>{i ? " " : ""}{w}</span>)}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

/** Her head asleep, small and still: the control that calls her back. */
export function FiloBust({ size = 30, mood = "dormindo" as const }: { size?: number; mood?: "dormindo" }) {
  const html = useMemo(() => drawn("fb", () => bust({ top: "henley" }, { mood })), [mood]);
  return <svg viewBox="-104 -134 208 236" width={size} height={size} className="block overflow-visible" aria-hidden><g filter="url(#filo-cut)" dangerouslySetInnerHTML={{ __html: html }} /></svg>;
}
