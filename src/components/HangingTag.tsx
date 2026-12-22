import { useEffect, useRef, useState } from "react";
import { clamp, rest, spring, still, wake } from "@/lib/clock";

// a corner is worn and the punch is not quite straight: it has been tied to clothes before
const SHAPE = "polygon(21% 0, 79% 1%, 100% 12%, 99.2% 55%, 100% 97%, 96% 100%, 3% 99.4%, 0 95%, 0.7% 40%, 0 12%)";
const LAYERS = [-2, -1, 0, 1, 2];

const Eyelet = () => <span className="absolute top-[7%] aspect-square w-[14%] rounded-full border-[length:calc(var(--w)*.035)] border-tangerine bg-night" />;

/**
 * A card tag on a string, in real 3D with plain CSS: two printed faces, a
 * visible thickness, and two springs (swing and twist) pushed by the pointer
 * and by scrolling. Pressing it turns it over. The width comes from --w.
 */
export function HangingTag({ price, title, back, className = "[--w:200px]" }: { price: string; title: string; back?: { title: string; notes: string[] }; className?: string }) {
  const swing = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLButtonElement>(null);
  const push = useRef<() => void>(() => undefined);
  const turned = useRef(0);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const el = swing.current;
    const face = card.current;
    if (!el || !face) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      push.current = () => void (face.style.transform = `rotateY(${turned.current}deg)`);
      return;
    }
    const z = { x: 9, v: 0 };
    const y = { x: 24, v: 0 };
    const tip = { x: 0, v: 0 };
    let aimZ = 0;
    let aimY = 0;
    let lastX: number | null = null;
    let lastScroll = scrollY;
    const step = (dt: number) => {
      const toY = aimY + turned.current;
      spring(z, aimZ, 26, 1.5, dt);
      spring(y, toY, 34, 3.2, dt);
      // flipping throws the lower edge towards you
      spring(tip, clamp(y.v * 0.02, -14, 14), 60, 7, dt);
      el.style.transform = `rotateZ(${z.x.toFixed(2)}deg)`;
      face.style.transform = `rotateX(${tip.x.toFixed(2)}deg) rotateY(${y.x.toFixed(2)}deg)`;
      return !(still(z, aimZ) && still(y, toY) && still(tip, 0));
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / innerWidth;
      aimY = x * 70;
      aimZ = x * -7;
      if (lastX !== null) z.v += clamp((e.clientX - lastX) * -0.35, -12, 12);
      lastX = e.clientX;
      wake(step);
    };
    const scroll = () => {
      z.v += clamp((scrollY - lastScroll) * 0.35, -20, 20);
      lastScroll = scrollY;
      wake(step);
    };
    push.current = () => {
      z.v += 26;
      wake(step);
    };
    // nothing runs while the tag is off screen
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        lastScroll = scrollY;
        window.addEventListener("pointermove", move, { passive: true });
        window.addEventListener("scroll", scroll, { passive: true });
        wake(step);
      } else {
        rest(step);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("scroll", scroll);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      rest(step);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
    };
  }, []);

  const side = "absolute inset-0 flex flex-col items-center justify-center bg-panel px-[10%] pt-[20%] text-center text-night [backface-visibility:hidden]";
  return (
    <div className={`flex h-full justify-center [perspective:900px] ${className}`}>
      <div ref={swing} className="flex h-full origin-top flex-col items-center [transform-style:preserve-3d]">
        <svg className="block h-[22%] w-[14px] overflow-visible" viewBox="0 0 14 100" preserveAspectRatio="none" aria-hidden>
          <path d="M7 0C3 30 11 62 7 100" fill="none" stroke="#b3261a" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
          <path d="M7 0C11 30 3 62 7 100" fill="none" stroke="rgb(var(--night))" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        </svg>
        <button
          ref={card}
          type="button"
          aria-label={over ? "Desvirar a etiqueta" : "Virar a etiqueta"}
          aria-pressed={over}
          onClick={() => {
            turned.current += 180;
            setOver(!over);
            push.current();
          }}
          className="relative -mt-[calc(var(--w)*.18)] aspect-[2/3] w-[var(--w)] [transform-style:preserve-3d]"
        >
          {LAYERS.map((z) => <span key={z} className="absolute inset-0 bg-[#8fb4c4]" style={{ clipPath: SHAPE, transform: `translateZ(${z}px)` }} />)}
          <span className={side} style={{ clipPath: SHAPE, transform: "translateZ(3px)" }} aria-hidden={over}>
            <Eyelet />
            <span className="typed text-[length:calc(var(--w)*.21)] font-bold leading-none">{price}</span>
            <span className="mt-[8%] max-md:sr-only text-[length:calc(var(--w)*.085)] font-medium leading-tight">{title}</span>
          </span>
          <span className={side} style={{ clipPath: SHAPE, transform: "rotateY(180deg) translateZ(3px)" }} aria-hidden={!over}>
            <Eyelet />
            {back ? (
              <>
                <span className="display text-[length:calc(var(--w)*.135)]">{back.title}</span>
                <span className="mt-[7%] space-y-[0.35em] text-[length:max(13px,calc(var(--w)*.075))] leading-tight">{back.notes.map((n) => <span key={n} className="block font-type font-bold first-letter:uppercase">{n}</span>)}</span>
              </>
            ) : (
              <span className="display text-[length:calc(var(--w)*.17)]">Quando sai, saiu.</span>
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
