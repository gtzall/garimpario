import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatBRL, type Product } from "@shared/types";

/** A wooden clothespin seen from the front. */
export function Clothespin({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 34" width="14" height="34" className={className} aria-hidden>
      <rect x="1" y="0" width="12" height="34" rx="2" fill="#b98d5f" />
      <rect x="1" y="0" width="12" height="34" rx="2" fill="none" stroke="#6e4f30" strokeWidth="1" />
      <path d="M7 3v28" stroke="#6e4f30" strokeWidth="1" />
      <rect x="0" y="14" width="14" height="4" fill="#8a8f93" />
    </svg>
  );
}

/**
 * The clothesline thread that separates parts of a page. It sags a little and
 * carries a few empty pins, like the line after the pieces have been sold.
 */
export function Thread({ pins = [18, 47, 81], className = "" }: { pins?: number[]; className?: string }) {
  const y = (x: number) => 8 + 56 * (x / 100) * (1 - x / 100);
  return (
    <div className={`relative h-14 w-full ${className}`} aria-hidden>
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d="M0 8 Q50 36 100 8" fill="none" stroke="hsl(var(--ink) / .55)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      {pins.map((x) => (
        <span key={x} className="absolute -translate-x-1/2" style={{ left: `${x}%`, top: `calc(${(y(x) / 30) * 100}% - 12px)` }}>
          <Clothespin className="h-6 w-2.5" />
        </span>
      ))}
    </div>
  );
}

/** A paper note held by a pin, slightly crooked. */
export function Note({ children, rotate = 0, className = "", tone = "paper", style }: { children: ReactNode; rotate?: number; className?: string; tone?: "paper" | "kraft" | "mustard"; style?: CSSProperties }) {
  const bg = { paper: "bg-paper", kraft: "bg-kraft", mustard: "bg-mustard" }[tone];
  return (
    <div className={`relative ${bg} p-5 shadow-[0_14px_22px_-16px_rgba(40,25,10,.55)] ${className}`} style={{ transform: `rotate(${rotate}deg)`, ...style }}>
      <span className="absolute left-1/2 top-2 h-3 w-3 -translate-x-1/2 rounded-full bg-stamp shadow-[1px_2px_0_rgba(0,0,0,.25)]" aria-hidden />
      <div className="pt-3">{children}</div>
    </div>
  );
}

/** A piece hung by a string of `drop` px from the line above it. */
export function HangingPiece({ product, drop = 0, aspect = "4/5", sway = 0, eager = false }: { product: Product; drop?: number; aspect?: string; sway?: number; eager?: boolean }) {
  const sold = product.status === "sold";
  return (
    <Link to={`/peca/${product.id}`} className="group block" aria-label={`${product.title}, ${formatBRL(product.price)}${sold ? ", vendida" : ""}`}>
      <span className="mx-auto block w-px bg-ink/50" style={{ height: drop }} aria-hidden />
      <span className="hang block origin-top" style={{ animationDelay: `${sway}s` }}>
        <span className="relative mx-auto -mb-3 block w-fit" aria-hidden>
          <Clothespin />
        </span>
        <span className="relative block overflow-hidden bg-paper shadow-[0_18px_26px_-18px_rgba(40,25,10,.6)]" style={{ aspectRatio: aspect }}>
          {product.images[0] && (
            <img src={product.images[0]} alt="" loading={eager ? "eager" : "lazy"} className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05] ${sold ? "grayscale-[60%]" : ""}`} />
          )}
          {sold && (
            <span className="absolute inset-0 flex items-center justify-center bg-linen/30">
              <span className="stamp text-xl">vendida</span>
            </span>
          )}
        </span>
        <span className="mt-2 flex items-start gap-2">
          <span className="tag shrink-0 text-[13px]">{formatBRL(product.price).replace(",00", "")}</span>
          <span className="pt-0.5 text-[14px] leading-snug text-ink/80 group-hover:underline">{product.title}</span>
        </span>
      </span>
    </Link>
  );
}
