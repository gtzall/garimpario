import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { freeSpot, timeOf, type Box } from "@/lib/traca";
import { clamp, rest, spring, still, wake, type Spring } from "@/lib/clock";
import { LINE, afterOpening } from "@/lib/moments";
import { POSES, REST, flyAt, nextBlink, planFlight, wingbeat, type Flight, type Pose } from "@/lib/rig";
import { useReducedMotion } from "@/lib/useReducedMotion";
import type { Tow } from "@/lib/fold";
import { tellTraca, tracaCargo, useTracaState } from "@/lib/tracaStore";
import { TracaFigure, drawTraca, liveFrom, type Live } from "./TracaFigure";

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

/** A free place to hang from the line under the header, to sleep. */
function findHook(size: number, own: Element | null): Spot | null {
  const top = headerBottom();
  const width = document.documentElement.clientWidth;
  const places = [0.9, 0.97, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.04].map((f) => {
    const x = clamp(width * f, size / 2 + 6, width - size / 2 - 6);
    return { left: x - size / 2, right: x + size / 2, top: top + 1, bottom: top + size, side: (x > width / 2 ? -1 : 1) as 1 | -1 };
  });
  return freeSpot(places, obstacles(own), { left: 4, top, right: width - 4, bottom: innerHeight });
}

type NumberKey = Exclude<keyof Pose, "mouth" | "prop" | "stiffness" | "damping">;
const NUMBERS = (Object.keys(REST) as (keyof Pose)[]).filter((k): k is NumberKey => typeof REST[k] === "number" && k !== "stiffness" && k !== "damping");
const DUST = ["#f3c648", "rgb(var(--blue))", "rgb(var(--panel))", "#1f7f86", "#b3261a"];

const at0 = (x = 0): Spring => ({ x, v: 0 });
function newMotion() {
  return {
    ready: false, x: 0, y: 0, vx: 0, vy: 0,
    flight: null as Flight | null, t: 0, then: null as (() => void) | null,
    /** follows a moving point instead of sitting, as around the lamp */
    hover: null as ((time: number) => { x: number; y: number }) | null,
    joint: Object.fromEntries(NUMBERS.map((k) => [k, at0(POSES.arrive[k])])) as Record<NumberKey, Spring>,
    antL: at0(), antR: at0(), tipL: at0(), tipR: at0(), bank: at0(), turn: at0(1), ox: at0(), oy: at0(), feetX: at0(), feetY: at0(), reach: at0(),
    props: { lantern: at0(), needle: at0(), receipt: at0(), thread: at0() } as Record<string, Spring>,
    phase: 0, time: 0, since: 0, hanging: false, side: 1 as 1 | -1,
    blink: 0, quirk: null as { pose: Partial<Pose>; until: number } | null,
    aim: { x: 0, y: 0, d: 999 },
    dust: [] as { el: HTMLElement; x: number; y: number; vx: number; vy: number; life: number }[], nextDust: 0,
    tail: null as { tow: Tow; k: number; sag: number } | null,
  };
}
type Motion = ReturnType<typeof newMotion>;

/** The small movement that belongs to each state, on top of its pose. */
function alive(name: string, p: Pose, t: number, m: Motion): Pose {
  const s = Math.sin;
  switch (name) {
    case "greet": return t < 2.4 ? { ...p, rx: p.rx + s(t * 12) * 8, ry: p.ry - Math.abs(s(t * 6)) * 5, headTilt: s(t * 6) * 4 } : { ...p, rx: 60, ry: 70, lean: 0 };
    case "point": return { ...p, rx: p.rx + Math.max(0, s(t * 6)) * 6, lean: p.lean + s(t * 6) * 1.5 };
    case "look": return { ...p, lean: clamp(m.aim.x / 28, -10, 10), headX: clamp(m.aim.x / 60, -4, 4), headTilt: clamp(m.aim.x / 45, -8, 8) };
    case "sleep": return { ...p, squash: p.squash + s(t * 1.7) * 0.03, hang: m.hanging ? 1 : 0, headTilt: m.hanging ? s(t * 0.85) * 5 : 14, headY: p.headY + (m.hanging ? 0 : s(t * 1.7) * 1.2), lean: m.hanging ? s(t * 0.85 + 1) * 3 : -6 };
    case "startled": return { ...p, lean: p.lean + (t < 0.5 ? s(t * 70) * 3 * (1 - t * 2) : 0) };
    case "giveBack": return { ...p, ly: p.ly - Math.max(0, s(t * 5)) * 7, ry: p.ry - Math.max(0, s(t * 5)) * 7, headY: -Math.max(0, s(t * 5)) * 2 };
    case "stitch": return { ...p, rx: p.rx + s(t * 9) * 9, ry: p.ry + Math.cos(t * 9) * 9, headTilt: p.headTilt + s(t * 9) * 2 };
    case "search": return { ...p, rx: 74 + s(t * 2.7) * 20, ry: p.ry + Math.cos(t * 5.4) * 3, lean: 6 + s(t * 2.7) * 11, headX: s(t * 2.7) * 5, headTilt: s(t * 2.7 - 0.5) * 7 };
    case "sad": return { ...p, headY: p.headY - (t % 2.6 < 0.3 ? s((t % 2.6) * 10.4) * 3 : 0) };
    case "lamp": return { ...p, headTilt: s(t * 4) * 6 };
    case "receipt": return { ...p, ly: p.ly + s(t * 8) * 1.4, ry: p.ry - s(t * 8) * 1.4 };
    default: return p;
  }
}

/** What she does when nothing happens: tidy an antenna, shake the wings, look over her shoulder. */
const QUIRKS: [Partial<Pose>, number][] = [
  [{ rx: 64, ry: 22, headTilt: 12, ant: -10, lid: 0.6 }, 1.3],
  [{ fore: 15, hind: 11, squash: 1.05 }, 0.22],
  [{ headTilt: -14, headX: -3, lid: 0.2 }, 1.1],
  [{ lean: 6, squash: 0.95, lid: 0.65 }, 0.9],
  [{ lx: 36, ly: 84, headY: 5, headTilt: -10, lean: -8 }, 1.2],
];

export function Traca() {
  const s = useTracaState();
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const figure = useRef<SVGSVGElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const thread = useRef<SVGPathElement>(null);
  const fluff = useRef<HTMLDivElement>(null);
  const motion = useRef<Motion>(null as unknown as Motion);
  motion.current ??= newMotion();
  const now = useRef(s);
  const [at, setAt] = useState<{ x: number; y: number; side: 1 | -1 } | null>(null);
  const [flying, setFlying] = useState(false);
  const [shown, setShown] = useState(false);
  const [tag, setTag] = useState<{ x: number; y: number } | null>(null);
  const [gone, setGone] = useState(s.name === "dismissed");
  const size = typeof window !== "undefined" && window.innerWidth < 768 ? 58 : 84;

  // ---------- one frame of her ----------
  const step = useMemo(() => {
    const puff = (m: Motion, count: number, spread: number) => {
      const host = fluff.current;
      if (!host) return;
      for (let i = 0; i < count; i++) {
        const el = host.children[m.nextDust++ % host.children.length] as HTMLElement;
        m.dust = m.dust.filter((d) => d.el !== el);
        m.dust.push({ el, x: m.x + size * (0.3 + Math.random() * 0.4), y: m.y + size * (0.45 + Math.random() * 0.35), vx: (Math.random() - 0.5) * spread - m.vx * 0.06, vy: -Math.random() * spread * 0.35, life: 1 });
      }
    };
    return (dt: number) => {
      const m = motion.current;
      const svg = figure.current;
      if (!svg || !mover.current) return false;
      m.time += dt;
      m.since += dt;
      const name = now.current.name;
      let busy = false;

      // where she is
      const lastVx = m.vx;
      if (m.flight) {
        busy = true;
        const was = m.t;
        m.t = Math.min(1, m.t + dt / m.flight.seconds);
        const p = flyAt(m.flight, m.t);
        m.vx = (p.x - m.x) / dt;
        m.vy = (p.y - m.y) / dt;
        m.x = p.x;
        m.y = p.y;
        const beat = wingbeat(m.t);
        m.phase += beat.hz * dt * Math.PI * 2;
        spring(m.reach, beat.reach, 400, 34, dt);
        if (was < 0.35 && Math.random() < dt * 22) puff(m, 1, 70);
        if (m.t >= 1) {
          const hard = clamp(Math.abs(m.vy) / 260, 0.5, 1.6);
          m.flight = null;
          m.vx = m.vy = 0;
          if (!m.hover) {
            m.joint.squash.v -= 6.5 * hard;
            m.joint.headY.v += 70 * hard;
            m.joint.fore.v += 260 * hard;
            puff(m, 6, 130);
          }
          const then = m.then;
          m.then = null;
          then?.();
        }
      } else if (m.hover) {
        busy = true;
        const p = m.hover(m.time);
        const sx = { x: m.x, v: m.vx };
        const sy = { x: m.y, v: m.vy };
        spring(sx, p.x, 38, 5.5, dt);
        spring(sy, p.y, 38, 5.5, dt);
        Object.assign(m, { x: sx.x, vx: sx.v, y: sy.x, vy: sy.v });
        m.phase += 10 * dt * Math.PI * 2;
        spring(m.reach, 0.7, 400, 34, dt);
      } else spring(m.reach, 0, 260, 24, dt);
      const air = Boolean(m.flight || m.hover);
      const ax = clamp((m.vx - lastVx) / dt, -6000, 6000);

      // what her body wants to do
      const base = air && name !== "carry" && name !== "dismissed" && name !== "lamp" ? POSES.arrive : POSES[name];
      let pose = alive(air && base === POSES.arrive ? "" : name, base, m.since, m);
      if (m.quirk) {
        if (name === "perch" && !air && m.time < m.quirk.until) pose = { ...pose, ...m.quirk.pose };
        else m.quirk = null;
      }
      if (air) pose = { ...pose, squash: clamp(1 + Math.abs(m.vy) / 5200, 1, 1.1), hang: 0 };
      for (const k of NUMBERS) {
        const j = m.joint[k];
        const [stiff, damp] = k === "hang" ? [34, 8] : k === "lid" || k === "pupil" ? [320, 30] : [pose.stiffness, pose.damping];
        spring(j, pose[k], stiff, damp, dt);
        if (!still(j, pose[k], 0.02, 0.2)) busy = true;
      }
      if (m.blink > 0) {
        m.blink -= dt;
        busy = true;
      }

      // what only follows: banking, antennae, feet, eyes
      const want = air ? (Math.abs(m.vx) > 40 ? Math.sign(m.vx) : Math.sign(m.turn.x) || 1) : m.side;
      const upside = m.joint.hang.x > 0.5 ? -1 : 1;
      const drag = clamp(m.vx * 0.03 * want, -22, 22);
      const lift = clamp(m.vy * 0.03, -24, 16);
      m.antL.v -= ax * 0.0035 * want;
      m.antR.v += ax * 0.0035 * want;
      const follow: [Spring, number, number, number][] = [
        [m.turn, want, 150, 17],
        [m.bank, air ? clamp(m.vx * 0.034, -26, 26) * want : 0, 90, 11],
        [m.antL, m.joint.ant.x - drag + lift, 130, 7],
        [m.antR, m.joint.ant.x + drag + lift, 130, 7],
        [m.feetX, air ? clamp(-Math.abs(m.vx) * 0.012, -9, 0) : 0, 160, 12],
        [m.feetY, air ? 4 : 0, 160, 14],
        [m.ox, clamp(m.aim.x / 40, -3, 3) * want * upside, 240, 26],
        [m.oy, clamp(m.aim.y / 40, -2.6, 3) * upside, 240, 26],
      ];
      for (const [sp, to, k, c] of follow) {
        spring(sp, to, k, c, dt);
        if (!still(sp, to, 0.03, 0.4)) busy = true;
      }
      spring(m.tipL, -m.antL.v * 0.16, 190, 9, dt);
      spring(m.tipR, -m.antR.v * 0.16, 190, 9, dt);
      for (const [k, sp] of Object.entries(m.props)) {
        const to = pose.prop === k ? 1 : 0;
        // the receipt comes out bit by bit, like from a printer
        if (k === "receipt" && to) sp.x = Math.min(1, sp.x + (Math.sin(m.time * 26) > -0.2 ? dt * 0.62 : 0));
        else spring(sp, to, 260, 19, dt);
        if (!still(sp, to, 0.01, 0.1)) busy = true;
      }
      if (name !== "perch" && name !== "look" && name !== "dismissed") busy = true;

      const live: Live = {
        ...liveFrom(pose),
        ...(Object.fromEntries(NUMBERS.map((k) => [k, m.joint[k].x])) as Record<NumberKey, number>),
        antL: m.antL.x, antR: m.antR.x, tipL: clamp(m.tipL.x, -40, 40), tipR: clamp(m.tipR.x, -40, 40),
        beat: Math.sin(m.phase) * 40 * m.reach.x + 10 * m.reach.x, bank: m.bank.x,
        turn: Math.abs(m.turn.x) < 0.12 ? 0.12 * (Math.sign(m.turn.x) || 1) : clamp(m.turn.x, -1.1, 1.1),
        ox: m.ox.x, oy: m.oy.x, feetX: m.feetX.x, feetY: m.feetY.x, time: m.time,
        props: Object.fromEntries(Object.entries(m.props).map(([k, sp]) => [k, clamp(sp.x, 0, 1.15)])),
        lid: m.blink > 0 ? 1 : clamp(m.joint.lid.x, 0, 1),
      };
      drawTraca(svg, live);
      mover.current.style.transform = `translate3d(${m.x.toFixed(2)}px,${m.y.toFixed(2)}px,0)`;

      // dust from the wings, heavier than air but not by much
      for (const d of m.dust) {
        d.life -= dt * 1.1;
        d.vx *= 1 - 2.2 * dt;
        d.vy += (46 - d.vy * 1.6) * dt;
        d.x += (d.vx + Math.sin(m.time * 5 + d.y * 0.1) * 12) * dt;
        d.y += d.vy * dt;
        d.el.style.transform = `translate3d(${d.x.toFixed(1)}px,${d.y.toFixed(1)}px,0) rotate(${(d.x * 9).toFixed(0)}deg) scale(${Math.max(0, Math.min(1, d.life * 2)).toFixed(2)})`;
      }
      m.dust = m.dust.filter((d) => d.life > 0);
      if (m.dust.length) busy = true;

      // the thread she pulls the folded piece with
      if (m.tail && thread.current && root.current) {
        busy = true;
        const hx = m.x + size * 0.5;
        const hy = m.y + size * 0.88;
        const o = root.current.getBoundingClientRect();
        const { tow } = m.tail;
        if (tow.landed) m.tail.k = Math.min(1, m.tail.k + dt / 0.25);
        const e = m.tail.k * m.tail.k;
        const tx = tow.x - o.left + (hx - tow.x + o.left) * e;
        const ty = tow.y - o.top + (hy - tow.y + o.top) * e;
        m.tail.sag += ((m.flight ? 90 : 0) - m.tail.sag) * Math.min(1, dt * 5);
        thread.current.setAttribute("d", `M${tx.toFixed(1)} ${ty.toFixed(1)}Q${((tx + hx) / 2).toFixed(1)} ${((ty + hy) / 2 + m.tail.sag).toFixed(1)} ${hx.toFixed(1)} ${hy.toFixed(1)}`);
        if (m.tail.k >= 1) {
          m.tail = null;
          thread.current.setAttribute("d", "");
        }
      }
      return busy;
    };
  }, [size]);

  useEffect(() => () => rest(step), [step]);

  // ---------- going places ----------

  // document coordinates, so she scrolls with the thing she sits on
  const flyTo = useCallback((x: number, y: number, side: 1 | -1, then?: () => void) => {
    const m = motion.current;
    if (!m.ready) {
      // first time: in from beyond the nearest side, a little above
      m.ready = true;
      m.x = side === -1 ? document.documentElement.clientWidth + size : -size * 2;
      m.y = y - 30;
    }
    m.side = side;
    m.hover = null;
    m.hanging = false;
    setAt({ x, y, side });
    if (reduce) {
      Object.assign(m, { x, y, vx: 0, vy: 0, flight: null });
      if (mover.current) mover.current.style.transform = `translate3d(${x}px,${y}px,0)`;
      setFlying(false);
      then?.();
      return;
    }
    m.flight = planFlight(m.x, m.y, m.vx, m.vy, x, y, now.current.name === "carry" ? 1.25 : 1);
    m.t = 0;
    m.then = () => {
      setFlying(false);
      then?.();
    };
    setFlying(true);
    wake(step);
  }, [reduce, size, step]);

  const place = useCallback((b: Spot, then?: () => void) => {
    const o = root.current!.getBoundingClientRect();
    setShown(true);
    flyTo(b.left - o.left, b.top - o.top, b.side, then);
  }, [flyTo]);

  /** No edge is free: she leaves over the top of the screen and waits there. */
  const leave = useCallback((then?: () => void) => {
    const m = motion.current;
    const o = root.current!.getBoundingClientRect();
    const done = () => {
      setShown(false);
      then?.();
    };
    if (!m.ready) return done();
    flyTo(m.x + m.side * -160, -o.top - size * 2.4, m.side, done);
  }, [flyTo, size]);

  // moves only when the current spot is off screen or got covered
  const settle = useCallback((force: boolean, then?: () => void) => {
    const m = motion.current;
    if (!root.current) return;
    if (m.flight && !force) return;
    if (!force && m.ready && shown) {
      const o = root.current.getBoundingClientRect();
      const left = m.x + o.left;
      const top = m.y + o.top;
      const here = { left: left + 4, right: left + size - 4, top: top + 4, bottom: top + size * 0.8 };
      if (freeSpot([here], obstacles(root.current), { left: 0, top: headerBottom(), right: innerWidth, bottom: innerHeight })) return;
    }
    const spot = findSpot(size, root.current);
    if (spot) place(spot, then);
    else if (shown || !m.ready) leave(then);
    else then?.();
  }, [place, leave, size, shown]);
  const settleNow = useRef(settle);
  settleNow.current = settle;

  // ---- arrive, carry, leave, and states that end alone ----
  useEffect(() => {
    const was = now.current.name;
    now.current = s;
    const m = motion.current;
    m.since = 0;
    m.quirk = null;
    if (reduce) {
      if (figure.current) drawTraca(figure.current, { ...liveFrom(POSES[s.name]), hang: 0, turn: m.side });
    } else wake(step);
    if (s.name === "dismissed") {
      setTag(null);
      leave(() => setGone(true));
      return;
    }
    setGone(false);
    if (s.name === "arrive") {
      let t: ReturnType<typeof setTimeout> | undefined;
      const off = afterOpening(() => (t = setTimeout(() => settleNow.current(true, () => tellTraca({ type: "landed" })), reduce ? 60 : 300)));
      return () => {
        off();
        clearTimeout(t);
      };
    }
    // startled out of her sleep, she goes back to an edge; so she does for an empty search or a receipt
    if (s.name === "search" || s.name === "receipt" || (was === "sleep" && m.hanging && s.name !== "carry")) settleNow.current(true);
    if (s.name === "sleep" && !reduce) {
      const hook = findHook(size, root.current);
      if (hook) place(hook, () => { motion.current.hanging = true; });
    }
    if (s.name === "lamp" && !reduce) {
      const r = document.querySelector("[data-lamp]")?.getBoundingClientRect();
      const o = root.current!.getBoundingClientRect();
      if (r && r.bottom > 0 && r.top < innerHeight) {
        const cx = r.left + r.width / 2 - o.left - size / 2;
        const cy = r.top + r.height / 2 - o.top - size / 2;
        setShown(true);
        flyTo(cx + size, cy, -1, () => {
          motion.current.hover = (t) => ({ x: cx + Math.cos(t * 3.1) * size * 1.15, y: cy + Math.sin(t * 4.3) * size * 0.55 });
        });
      }
    }
    if (s.name === "carry") {
      const bag = document.getElementById("sacola")?.getBoundingClientRect();
      const from = tracaCargo();
      if (from && !reduce) m.tail = { tow: from, k: 0, sag: 10 };
      if (bag) place({ left: bag.left + bag.width / 2 - size / 2, right: 0, top: headerBottom() - size * 0.12, bottom: 0, side: -1 });
    }
    const ms = timeOf(s);
    if (!ms) return;
    const t = setTimeout(() => {
      tellTraca({ type: "settled" });
      motion.current.hover = null;
      if (s.name === "carry" || s.name === "lamp") settleNow.current(true);
    }, ms);
    return () => clearTimeout(t);
  }, [s, reduce, step, place, flyTo, leave, size]);

  // ---- keep to a free edge while the page moves under her ----
  useEffect(() => {
    if (s.name === "dismissed" || s.name === "carry" || s.name === "arrive" || s.name === "lamp") return;
    let t: ReturnType<typeof setTimeout>;
    const later = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (now.current.name === "sleep") tellTraca({ type: "wake" });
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
  }, [s.name]);

  // ---- blinks and small habits, at uneven times ----
  useEffect(() => {
    if (reduce || gone || s.name === "sleep" || s.name === "dismissed") return;
    let blink: ReturnType<typeof setTimeout>;
    let habit: ReturnType<typeof setTimeout>;
    const blinkLater = () => {
      blink = setTimeout(() => {
        if (!document.hidden) {
          motion.current.blink = 0.11;
          wake(step);
        }
        blinkLater();
      }, nextBlink(Math.random) * 1000);
    };
    const habitLater = () => {
      habit = setTimeout(() => {
        const [pose, seconds] = QUIRKS[Math.floor(Math.random() * QUIRKS.length)];
        motion.current.quirk = { pose, until: motion.current.time + seconds };
        wake(step);
        habitLater();
      }, 3200 + Math.random() * 5200);
    };
    blinkLater();
    if (s.name === "perch") habitLater();
    return () => {
      clearTimeout(blink);
      clearTimeout(habit);
    };
  }, [reduce, gone, s.name, step]);

  // ---- she watches the pointer, dozes off, and gets startled ----
  useEffect(() => {
    if (reduce || s.name === "dismissed") return;
    let idle: ReturnType<typeof setTimeout>;
    let last = { x: 0, y: 0, t: 0 };
    const awake = () => {
      clearTimeout(idle);
      idle = setTimeout(() => tellTraca({ type: "idle" }), 20_000);
    };
    const move = (e: PointerEvent) => {
      awake();
      const m = motion.current;
      const o = root.current?.getBoundingClientRect();
      if (!o) return;
      m.aim.x = e.clientX - (m.x + o.left + size / 2);
      m.aim.y = e.clientY - (m.y + o.top + size * 0.3);
      m.aim.d = Math.hypot(m.aim.x, m.aim.y);
      const speed = Math.hypot(e.clientX - last.x, e.clientY - last.y) / Math.max(1, e.timeStamp - last.t);
      last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      wake(step);
      if (m.aim.d < 150 && speed > 3.2) tellTraca({ type: "spook" });
      else tellTraca({ type: m.aim.d < 220 ? "near" : "far" });
    };
    awake();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("scroll", awake, { passive: true });
    window.addEventListener("keydown", awake);
    return () => {
      clearTimeout(idle);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("scroll", awake);
      window.removeEventListener("keydown", awake);
    };
  }, [reduce, s.name, size, step]);

  // ---- the sewn label she talks through: shown only where it covers nothing ----
  const line = s.name === "arrive" ? null : s.line;
  useLayoutEffect(() => {
    if (!line || !at || !shown || flying || !label.current || !root.current) return setTag(null);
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
  }, [line, at, shown, flying, size, s.name]);


  const dismiss = (e: React.MouseEvent) => {
    tellTraca({ type: "dismiss" });
    // keyboard users land on the control that brings her back
    if (e.detail === 0) setTimeout(() => document.getElementById("chamar-traca")?.focus(), 50);
  };

  return (
    <>
      <p className="sr-only" aria-live="polite">{line ? `Traça diz: ${line}` : ""}</p>
      <div ref={root} data-lights className={`pointer-events-none absolute left-0 top-0 h-0 w-full ${s.name === "carry" ? "z-50" : "z-30"}`}>
        {!gone && (
          <>
            <svg className="absolute left-0 top-0 h-px w-px overflow-visible" aria-hidden><path ref={thread} fill="none" stroke="#b3261a" strokeWidth="2.6" strokeLinecap="round" /></svg>
            <div ref={fluff} aria-hidden>{Array.from({ length: 18 }, (_, i) => <i key={i} className="absolute left-0 top-0 block h-[5px] w-[4px] rounded-[1px]" style={{ background: DUST[i % DUST.length], transform: "scale(0)" }} />)}</div>
            <div ref={mover} className={`absolute left-0 top-0 ${reduce ? "transition-opacity duration-200" : "will-change-transform"}`} style={{ width: size, height: size, opacity: reduce && !shown ? 0 : 1, visibility: shown || reduce ? "visible" : "hidden" }}>
              <button
                type="button"
                onClick={dismiss}
                className={`group relative block h-full w-full ${shown ? "pointer-events-auto" : ""}`}
                tabIndex={shown ? 0 : -1}
                aria-hidden={!shown}
                aria-label="Traça, a mascote. Toque para dispensar"
                title="Dispensar a Traça"
                data-state={s.name}
                id="traca"
              >
                <TracaFigure figure={figure} />
                <span className={`absolute -right-1 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-night text-panel transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${line && !flying ? "opacity-100" : "opacity-0"}`} aria-hidden>
                  <svg viewBox="0 0 10 10" width="10" height="10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2 2l6 6M8 2L2 8" /></svg>
                </span>
              </button>
            </div>
            {line && (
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
