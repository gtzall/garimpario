import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatBRL, type Order } from "@shared/types";
import { calm, rest, wake } from "@/lib/clock";
import { paintStamp, printOf } from "@/lib/ink";
import { RECEIPT, STAMP } from "@/lib/moments";

/** "Pago" as a rubber stamp. `strike` plays the hit; otherwise the ink is already dry. */
function Stamp({ code, strike, onLanded }: { code: string; strike: boolean; onLanded: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const block = useRef<HTMLSpanElement>(null);
  const [print] = useState(() => printOf(code));
  const landed = useRef(onLanded);
  landed.current = onLanded;

  useLayoutEffect(() => {
    const paint = () => canvas.current && paintStamp(canvas.current, { big: "Pago", small: "PIX conferido", code }, code);
    paint();
    // the words are set again once their fonts are here
    void document.fonts?.ready.then(paint);
  }, [code]);

  useEffect(() => {
    const ink = canvas.current;
    const rubber = block.current;
    if (!ink || !rubber) return;
    if (!strike || calm()) {
      landed.current();
      return;
    }
    const paper = ink.closest<HTMLElement>("[data-paper]");
    const { wait, raise, fall, press, lift, next } = STAMP;
    ink.style.opacity = "0";
    let t = -wait;
    let hit = false;
    const step = (dt: number) => {
      t += dt * 1000;
      if (t < 0) return true;
      rubber.style.opacity = "1";
      if (t < raise) {
        // it comes into view and is lifted: the breath before the hit
        const k = t / raise;
        rubber.style.transform = `translateY(${(-70 - 60 * k * (2 - k)).toFixed(1)}px) scale(${(1.08 + 0.14 * k).toFixed(3)}) rotate(${(4 * k).toFixed(1)}deg)`;
        rubber.style.opacity = Math.min(1, k * 2.5).toFixed(2);
      } else if (t < raise + fall) {
        const k = ((t - raise) / fall) ** 2.4;
        rubber.style.transform = `translateY(${(-130 * (1 - k)).toFixed(1)}px) scale(${(1.22 - 0.22 * k).toFixed(3)}) rotate(${(4 * (1 - k)).toFixed(1)}deg)`;
      } else if (t < raise + fall + press) {
        if (!hit) {
          hit = true;
          ink.style.opacity = "1";
        }
        const k = (t - raise - fall) / press;
        rubber.style.transform = `scale(1, ${(1 - 0.05 * Math.sin(k * Math.PI)).toFixed(3)})`;
      } else if (t < raise + fall + press + lift) {
        const k = (t - raise - fall - press) / lift;
        rubber.style.transform = `translateY(${(-170 * k * k).toFixed(1)}px) scale(${(1 + 0.16 * k).toFixed(3)}) rotate(${(-5 * k).toFixed(1)}deg)`;
        rubber.style.opacity = Math.max(0, 1 - k * 1.1).toFixed(2);
      } else {
        rubber.style.opacity = "0";
        if (paper) paper.style.transform = "";
        if (t < raise + fall + press + lift + next) return true;
        landed.current();
        return false;
      }
      // the table takes the hit, and the paper with it
      const after = t - raise - fall;
      if (paper && after > 0) {
        const q = Math.exp(-after / 70);
        paper.style.transform = `translateY(${(6 * q * Math.cos(after / 16)).toFixed(2)}px) rotate(${(0.5 * q * Math.sin(after / 13)).toFixed(3)}deg)`;
      }
      return true;
    };
    wake(step);
    return () => {
      rest(step);
      ink.style.opacity = "1";
      rubber.style.opacity = "0";
      if (paper) paper.style.transform = "";
    };
  }, [strike]);

  return (
    <div className="stamp" style={{ transform: `translate(${print.x}px, ${print.y}px) rotate(${print.angle}deg)` }}>
      <canvas ref={canvas} role="img" aria-label="Carimbo: pago, PIX conferido" />
      <span ref={block} className="stamp-block" aria-hidden><i /></span>
    </div>
  );
}

/**
 * The order as a till receipt. `print` runs it out of its slot, `strike` stamps
 * it. Its place on the page is there from the start, so nothing below it moves.
 */
export function Receipt({ order, print, strike, onDone }: { order: Order; print: boolean; strike: boolean; onDone: () => void }) {
  const paper = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const paid = order.status === "pago" || order.status === "enviado";
  const lost = order.status === "cancelado" || order.status === "expirado";

  useLayoutEffect(() => {
    const el = paper.current;
    if (!el || !print) return;
    if (calm()) return done.current();
    const { wait, line, pause, next } = RECEIPT;
    const feed = 26;
    const lines = Math.ceil(el.offsetHeight / feed);
    let t = -wait;
    const step = (dt: number) => {
      t += dt * 1000;
      const beat = line + pause;
      const n = Math.max(0, Math.floor(t / beat));
      // each line is pulled out in a short jerk, then the head prints
      const within = Math.min(1, Math.max(0, (t - n * beat) / line));
      const out = Math.min(lines, n + within * within * (3 - 2 * within));
      el.style.transform = `translateY(${(-el.offsetHeight + out * feed).toFixed(1)}px)`;
      if (out < lines) return true;
      el.style.transform = "";
      if (t < lines * beat + next) return true;
      done.current();
      return false;
    };
    el.style.transform = "translateY(-100%)";
    wake(step);
    return () => {
      rest(step);
      el.style.transform = "";
    };
  }, [print]);

  return (
    <section aria-labelledby="itens" className="receipt">
      <span data-perch="0.8" className="receipt-slot" aria-hidden />
      <div className="receipt-window">
        <div ref={paper}>
          <div data-paper className="receipt-paper">
            <h2 id="itens" className="display text-center text-[2rem]">{lost ? "O que tinha" : "O que vai"}</h2>
            <p className="mt-1 text-center">Pedido {order.code}<br />{new Date(order.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
            <ul className="mt-4 border-y-2 border-dashed border-ink/50 py-2">
              {order.items.map((i) => (
                <li key={i.productId} className="flex items-center gap-3 py-2">
                  {i.image && <img src={i.image} alt="" width={40} height={50} className="h-[50px] w-10 shrink-0 object-cover grayscale" />}
                  <span className="min-w-0 flex-1 break-words leading-tight">{i.title}</span>
                  <span className="shrink-0 font-bold tabular-nums">{formatBRL(i.price)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between text-[20px] font-bold"><span>Total</span><span className="tabular-nums">{formatBRL(order.total)}</span></p>
            <div className={paid ? "min-h-[9.5rem]" : ""}>{paid && <Stamp code={order.code} strike={strike} onLanded={() => done.current()} />}</div>
            <p className="mt-4 break-words border-t-2 border-dashed border-ink/50 pt-3 leading-snug">Entrega para {order.shipping.name}, {order.shipping.address}. Telefone {order.shipping.phone}.</p>
            <svg viewBox="0 0 200 34" preserveAspectRatio="none" className="mx-auto mt-5 h-9 w-4/5" aria-hidden>
              {[...order.code.repeat(6)].slice(0, 44).map((c, i) => <rect key={i} x={i * 4.6} width={1 + (c.charCodeAt(0) % 3)} height="34" fill="rgb(var(--ink))" />)}
            </svg>
            <p className="mt-2 text-center">Uma peça de cada.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
