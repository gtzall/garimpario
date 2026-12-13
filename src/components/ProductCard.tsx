import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { CONDITION_LABEL, formatBRL, type Product } from "@shared/types";
import { toggleFavorite, useFavorites } from "@/lib/favorites";
import { LINES } from "@/lib/traca";
import { sayOnce, tellTraca } from "@/lib/tracaStore";
import type { TransitionDocument } from "@/lib/travel";
import { IconHeart } from "./Icons";

export const shortBRL = (cents: number) => formatBRL(cents).replace(",00", "");

export function PriceTag({ price, original, className = "text-[17px]" }: { price: number; original?: number | null; className?: string }) {
  return (
    <span className={`tag ${className}`}>
      {shortBRL(price)}
      {original ? (
        <s className="ml-2 text-[0.78em] font-normal" aria-label={`nova custaria cerca de ${formatBRL(original)}`}>{shortBRL(original)}</s>
      ) : null}
    </span>
  );
}

export function FavoriteButton({ product, className = "" }: { product: Product; className?: string }) {
  const on = useFavorites().includes(product.id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Tirar ${product.title} das favoritas` : `Favoritar ${product.title}`}
      onClick={() => {
        toggleFavorite(product.id);
        if (!on) tellTraca({ type: "favorite", line: sayOnce(LINES.favorite) });
      }}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-ink transition-transform duration-200 ease-out hover:scale-110 active:scale-90 ${className}`}
    >
      <span key={String(on)} className={on ? "bump" : ""}><IconHeart filled={on} width={26} height={26} /></span>
    </button>
  );
}

/** Opens a piece with the picture travelling from where it was to its own page. */
export function useOpenPiece() {
  const navigate = useNavigate();
  return (e: MouseEvent<HTMLAnchorElement>) => {
    const doc = document as TransitionDocument;
    if (!doc.startViewTransition || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    const to = e.currentTarget.getAttribute("href")!;
    const art = e.currentTarget.querySelector<HTMLElement>("[data-art]");
    if (art) {
      art.style.setProperty("view-transition-name", "piece");
      art.style.opacity = "1"; // it may be standing in for a 3D piece
      art.dispatchEvent(new CustomEvent("piece:open", { bubbles: true }));
    }
    doc.startViewTransition(() => {
      art?.style.removeProperty("view-transition-name");
      flushSync(() => navigate(to));
    });
  };
}

export const pieceFacts = (p: Product) => [p.size && p.size !== "Único" ? `Tam. ${p.size}` : null, CONDITION_LABEL[p.condition]].filter(Boolean).join(", ");

/** A piece in the grid, on its clean panel. The admin preview passes asLink={false}. */
export function ProductCard({ product, asLink = true, eager = false }: { product: Product; asLink?: boolean; eager?: boolean }) {
  const open = useOpenPiece();
  const sold = product.status === "sold";
  const body = (
    <>
      <span className="panel relative block aspect-[4/5] overflow-hidden rounded-[4px]">
        <span data-art className={`absolute inset-0 block transition-transform duration-500 ease-out group-hover:-rotate-1 group-hover:scale-[1.06] ${sold ? "opacity-45 grayscale" : ""}`}>
          {product.images[0] ? (
            <img src={product.images[0]} alt="" loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center p-6 text-center">Sem foto ainda</span>
          )}
        </span>
        <span className="absolute bottom-3 left-3"><PriceTag price={product.price} original={sold ? null : product.originalPrice} className="tag-night text-[17px]" /></span>
        {product.status !== "available" && <span className="display absolute left-3 top-3 bg-night px-2.5 py-1 text-[22px] text-panel">{sold ? "Saiu" : "Reservada"}</span>}
      </span>
      <span className="mt-3 block text-[17px] font-semibold leading-snug underline-offset-4 group-hover:underline">{product.title}</span>
      <span className="mt-0.5 block text-[15px] text-ink/80">{pieceFacts(product)}</span>
    </>
  );
  if (!asLink) return <div className="group block">{body}</div>;
  return (
    <div className="relative">
      <CardHook />
      <Link to={`/peca/${product.id}`} onClick={open} className="group block">{body}</Link>
      <FavoriteButton product={product} className="panel absolute right-1 top-1" />
    </div>
  );
}

/** The wire and the two clips a card hangs from, between its rail and its top edge. */
const CardHook = () => (
  <svg viewBox="0 0 120 46" className="pointer-events-none absolute -top-[39px] left-1/2 z-10 h-[46px] w-[120px] -translate-x-1/2" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M60 20V14C60 10 67 9 67 4.500C67 -.5 54 -1.500 53.500 4.500M60 20L20 34H100Z" stroke="rgb(var(--ink))" strokeWidth="5.4" />
    <path d="M60 20V14C60 10 67 9 67 4.500C67 -.5 54 -1.500 53.500 4.500M60 20L20 34H100Z" stroke="rgb(var(--blue))" strokeWidth="2.4" />
    <path d="M26 32h9v12h-9zM85 32h9v12h-9z" fill="rgb(var(--ink))" stroke="rgb(var(--ink))" strokeWidth="1.6" />
  </svg>
);

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-[4/5] rounded-[4px]" />
      <div className="skeleton mt-3 h-4 w-3/4" />
      <div className="skeleton mt-2 h-3 w-1/3" />
    </div>
  );
}
