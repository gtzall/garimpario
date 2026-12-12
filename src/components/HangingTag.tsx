import { useEffect, useRef } from "react";

const SHAPE = "polygon(20% 0, 80% 0, 100% 12%, 100% 100%, 0 100%, 0 12%)";
const LAYERS = [-2, -1, 0, 1, 2];

const Eyelet = () => <span className="absolute top-5 h-7 w-7 rounded-full border-[7px] border-tangerine bg-night" />;

/**
 * A card tag on a string, in real 3D with plain CSS: two printed faces, a
 * visible thickness, and two springs (swing and twist) pushed by the pointer.
 * Pressing it turns it over.
 */
export function HangingTag({ price, title }: { price: string; title: string }) {
  const swing = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLButtonElement>(null);
  const push = useRef<() => void>(() => undefined);
  const turned = useRef(0);

  useEffect(() => {
    const el = swing.current;
    const face = card.current;
    if (!el || !face) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      push.current = () => void (face.style.transform = `rotateY(${turned.current}deg)`);
      return;
    }
    const s = { z: 9, vz: 0, y: 24, vy: 0 };
    let aimZ = 0;
    let aimY = 0;
    let frame = 0;
    let before = 0;
    let lastX: number | null = null;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - before) / 1000 || 0.016);
      before = now;
      const toY = aimY + turned.current;
      s.vz += (-(s.z - aimZ) * 26 - s.vz * 1.5) * dt;
      s.z += s.vz * dt;
      s.vy += (-(s.y - toY) * 22 - s.vy * 2.6) * dt;
      s.y += s.vy * dt;
      el.style.transform = `rotateZ(${s.z.toFixed(2)}deg)`;
      face.style.transform = `rotateY(${s.y.toFixed(2)}deg)`;
      const still = Math.abs(s.z - aimZ) + Math.abs(s.y - toY) < 0.08 && Math.abs(s.vz) + Math.abs(s.vy) < 0.3;
      frame = still ? 0 : requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / innerWidth;
      aimY = x * 70;
      aimZ = x * -7;
      if (lastX !== null) s.vz += Math.max(-12, Math.min(12, (e.clientX - lastX) * -0.35));
      lastX = e.clientX;
      start();
    };
    push.current = start;
    // nothing runs while the tag is off screen
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        window.addEventListener("pointermove", move, { passive: true });
        start();
      } else window.removeEventListener("pointermove", move);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  const side = "absolute inset-0 flex flex-col items-center justify-center bg-panel px-5 pt-10 text-center text-night [backface-visibility:hidden]";
  return (
    <div className="flex h-full justify-center [perspective:900px]">
      <div ref={swing} className="flex h-full origin-top flex-col items-center [transform-style:preserve-3d]">
        <span className="block h-[22%] w-[2px] bg-night" aria-hidden />
        <button
          ref={card}
          type="button"
          aria-label="Virar a etiqueta"
          onClick={() => {
            turned.current += 180;
            push.current();
          }}
          className="relative -mt-9 aspect-[2/3] w-[200px] [transform-style:preserve-3d]"
        >
          {LAYERS.map((z) => <span key={z} className="absolute inset-0 bg-[#8fb4c4]" style={{ clipPath: SHAPE, transform: `translateZ(${z}px)` }} />)}
          <span className={side} style={{ clipPath: SHAPE, transform: "translateZ(3px)" }}>
            <Eyelet />
            <span className="typed text-[42px] font-bold leading-none">{price}</span>
            <span className="mt-4 text-[17px] font-medium leading-tight">{title}</span>
          </span>
          <span className={side} style={{ clipPath: SHAPE, transform: "rotateY(180deg) translateZ(3px)" }}>
            <Eyelet />
            <span className="display text-[34px]">Quando sai, saiu.</span>
          </span>
        </button>
      </div>
    </div>
  );
}
