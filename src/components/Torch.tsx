import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Product } from "@shared/types";
import { cutFor } from "@/lib/cutouts";
import { calm, clamp, rest, spring, still, wake } from "@/lib/clock";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { Piece } from "./Piece";
import { PriceTag, pieceFacts, useOpenPiece } from "./ProductCard";

type TiltEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };
const canTilt = () => "DeviceOrientationEvent" in window && matchMedia("(pointer: coarse)").matches;

// how far each piece sits from its row, so nothing lines up back there
const DROP = ["md:mt-24", "md:mt-4", "md:mt-40", "md:-mt-8", "md:mt-16", "md:-mt-20"];
const SIZE = ["w-[86%]", "w-[70%]", "w-[94%]", "w-[78%]", "w-[88%]", "w-[74%]"];

/**
 * The back of the wardrobe, where the lamp does not reach. The pointer, a
 * finger or the focus carries a torch. Everything is ordinary content under
 * a moving layer of darkness, and one button turns the darkness off.
 */
export function Torch({ products }: { products: Product[] }) {
  const open = useOpenPiece();
  const quiet = useReducedMotion();
  const [all, setAll] = useState(false);
  const [tilt, setTilt] = useState<"off" | "on" | "denied">("off");
  const box = useRef<HTMLElement>(null);
  const dark = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    const veil = dark.current;
    if (!el || !veil || calm()) return;
    const x = { x: el.clientWidth * 0.2, v: 0 };
    const y = { x: el.clientHeight * 0.45, v: 0 };
    let toX = x.x;
    let toY = y.x;
    let carried = false;
    const step = (dt: number) => {
      // a torch is heavy: the hand arrives first
      spring(x, toX, 70, 13, dt);
      spring(y, toY, 70, 13, dt);
      veil.style.transform = `translate3d(${x.x.toFixed(1)}px,${y.x.toFixed(1)}px,0)`;
      return !still(x, toX, 0.3, 2) || !still(y, toY, 0.3, 2);
    };
    const aim = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      toX = cx - r.left;
      toY = cy - r.top;
      wake(step);
    };
    const move = (e: PointerEvent) => {
      carried = true;
      aim(e.clientX, e.clientY);
    };
    const focus = (e: FocusEvent) => {
      const r = (e.target as Element).closest("li")?.getBoundingClientRect();
      if (!r) return;
      carried = true;
      aim(r.left + r.width / 2, r.top + r.height * 0.45);
    };
    // until somebody takes it, scrolling past sweeps it across
    const scroll = () => {
      if (carried) return;
      const r = el.getBoundingClientRect();
      const k = clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1);
      toX = r.width * (0.5 + Math.sin(k * 9) * 0.36);
      toY = r.height * (0.12 + k * 0.8);
      wake(step);
    };
    const tipped = (e: DeviceOrientationEvent) => {
      carried = true;
      toX = el.clientWidth * (0.5 + clamp((e.gamma ?? 0) / 50, -0.5, 0.5));
      const r = el.getBoundingClientRect();
      toY = innerHeight / 2 - r.top + clamp(((e.beta ?? 45) - 45) / 45, -0.5, 0.5) * innerHeight;
      wake(step);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        window.addEventListener("scroll", scroll, { passive: true });
        scroll();
      } else {
        window.removeEventListener("scroll", scroll);
        rest(step);
      }
    });
    io.observe(el);
    el.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerdown", move, { passive: true });
    el.addEventListener("focusin", focus);
    if (tilt === "on") window.addEventListener("deviceorientation", tipped);
    return () => {
      io.disconnect();
      rest(step);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("deviceorientation", tipped);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", move);
      el.removeEventListener("focusin", focus);
    };
  }, [tilt, quiet]);

  const askTilt = async () => {
    try {
      const ask = (DeviceOrientationEvent as TiltEvent).requestPermission;
      setTilt(!ask || (await ask.call(DeviceOrientationEvent)) === "granted" ? "on" : "denied");
    } catch {
      setTilt("denied");
    }
  };

  if (products.length < 3) return null;
  return (
    <section ref={box} aria-labelledby="fundo" className="fray-top fray-bottom night relative mt-28 md:mt-44">
      <div className="planks relative overflow-hidden">
        <div className="container relative z-20 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 pt-14 md:pt-20">
          <div>
            <h2 id="fundo" className="display text-[13vw] text-tangerine md:text-[min(8vw,8rem)]">O fundo do armário</h2>
            <p className="mt-3 max-w-md text-[17px]">{quiet || all ? "O que fica lá atrás, onde a lâmpada não chega." : "A lâmpada não chega aqui. Passe a lanterna e veja o que ficou."}</p>
          </div>
          {!quiet && (
            <div className="flex flex-wrap gap-x-5">
              <button type="button" className="btn-quiet" aria-pressed={all} onClick={() => setAll(!all)}>{all ? "Voltar pra lanterna" : "Iluminar tudo"}</button>
              {canTilt() && tilt !== "on" && !all && <button type="button" className="btn-quiet" onClick={askTilt} disabled={tilt === "denied"}>{tilt === "denied" ? "Sem acesso ao movimento" : "Inclinar o celular"}</button>}
            </div>
          )}
        </div>
        <ul className="container relative grid grid-cols-2 gap-x-5 gap-y-12 pb-20 pt-12 md:grid-cols-3 md:gap-x-12 md:gap-y-24 md:pb-36 md:pt-10">
          {products.slice(0, 6).map((p, i) => {
            const cut = cutFor(p.images);
            return (
              <li key={p.id} className={DROP[i]}>
                <Link to={`/peca/${p.id}`} onClick={open} className="group block">
                  <span data-art className={`block ${SIZE[i]} ${i % 2 ? "ml-auto" : ""} transition-transform duration-300 ease-out group-hover:-rotate-2`} style={{ aspectRatio: cut?.kind === "cloth" ? "264 / 348" : cut ? `${cut.box[2]} / ${cut.box[3]}` : "4 / 5" }}>
                    <Piece images={p.images} edge={false} />
                  </span>
                  <span className={`mt-3 block ${i % 2 ? "text-right" : ""}`}>
                    <PriceTag price={p.price} className="text-[16px] md:text-[19px]" />
                    <span className="mt-2 block text-[17px] font-semibold leading-snug underline-offset-4 group-hover:underline">{p.title}</span>
                    <span className="block text-[15px]">{pieceFacts(p)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {!quiet && (
          <div aria-hidden className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-300 ${all ? "opacity-0" : ""}`}>
            <div ref={dark} className="torch" />
          </div>
        )}
      </div>
    </section>
  );
}
