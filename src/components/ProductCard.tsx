import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { CONDITION_LABEL, formatBRL, type Product } from "@shared/types";
import { cutFor } from "@/lib/cutouts";
import { toggleFavorite, useFavorites } from "@/lib/favorites";
import { LINES } from "@/lib/traca";
import { sayOnce, tellTraca } from "@/lib/tracaStore";
import type { TransitionDocument } from "@/lib/travel";
import { IconHeart } from "./Icons";
import { Piece } from "./Piece";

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

/** A photo the shop uploads has no cutout: it hangs as a print. */
const PRINT = { hang: [0.72, 0.24], box: [0, 0, 4, 5] };
/** How far down the middle of the piece is, in share of the column's picture: the thread of the tag is tied there. */
function middleOf(images: string[]): number {
  const cut = cutFor(images);
  if (cut?.kind === "cloth") return 0.62;
  const { hang: [width, drop], box } = cut ?? PRINT;
  return drop + (width * box[3]) / box[2] / 1.25 / 2;
}

/** Where the piece hangs: garments by their own hook, things by a string. Sizes follow lib/cutouts.ts, so a row is never a row of equal boxes. */
function Hung({ product, eager }: { product: Product; eager: boolean }) {
  const cut = cutFor(product.images);
  // a hand never hangs two things at the same angle, but always this one the same way
  const lean = ((product.id.charCodeAt(product.id.length - 1) * 7) % 5) - 2;
  const [width, drop] = cut?.kind === "object" ? cut.hang : PRINT.hang;
  const art = <Piece images={product.images} eager={eager} />;
  return (
    <span className="hung absolute inset-0 block" style={{ rotate: `${lean * 0.7}deg` }}>
      {cut?.kind === "cloth" ? (
        <span data-art className="sticker absolute left-1/2 block -translate-x-1/2" style={{ height: `${cut.hang * 100}%`, top: `${cut.hang * -2}%`, aspectRatio: "264 / 348" }}>{art}</span>
      ) : (
        <>
          <svg viewBox="0 0 20 18" className="absolute -top-[7px] left-1/2 z-10 h-[18px] w-5 -translate-x-1/2 overflow-visible" fill="none" strokeLinecap="round" aria-hidden>
            <path d="M3.500 9C1 2 8 -1 12 2.500C16 7 10 11 10 17" stroke="rgb(var(--panel))" strokeWidth="3" />
          </svg>
          <span className="absolute left-1/2 top-2.5 -ml-px block w-0.5 bg-ink" style={{ height: `${(drop + 0.12) * 100}%` }} aria-hidden />
          <span data-art className="sticker absolute left-1/2 block -translate-x-1/2" style={{ width: `${width * 100}%`, top: `${drop * 100}%`, aspectRatio: cut?.kind === "object" ? `${cut.box[2]} / ${cut.box[3]}` : "4 / 5" }}>{art}</span>
        </>
      )}
    </span>
  );
}

/** A piece on the rail: no box around it, only the thing itself and its tag on a thread. The admin preview passes asLink={false}. */
export function ProductCard({ product, asLink = true, eager = false }: { product: Product; asLink?: boolean; eager?: boolean }) {
  const open = useOpenPiece();
  const sold = product.status === "sold";
  const tied = middleOf(product.images) * 100;
  const body = (
    <>
      <span className={`relative block aspect-[4/5] ${sold ? "opacity-60 grayscale" : ""}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="rail-text absolute left-[14px] w-[calc(50%-14px)]" style={{ top: `${tied}%`, height: `calc(${100 - tied}% + 1.4rem)` }} fill="none" aria-hidden>
          <path d="M100 0C82 62 6 46 0 100" stroke="rgb(var(--ink))" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        </svg>
        <Hung product={product} eager={eager} />
        {product.status !== "available" && <span className="display absolute left-1/2 top-[38%] -translate-x-1/2 -rotate-6 bg-night px-3 py-1.5 text-[24px] text-panel">{sold ? "Saiu" : "Reservada"}</span>}
      </span>
      <span className="rail-text block">
      <span className="flutter relative mt-2 inline-block"><PriceTag price={product.price} original={sold ? null : product.originalPrice} className="tag-night text-[16px] md:text-[19px]" /></span>
      <span className="mt-2 block text-[17px] font-semibold leading-snug underline-offset-4 group-hover:underline md:text-[18px]">{product.title}</span>
      <span className="mt-0.5 block text-[15px] text-ink/85">{pieceFacts(product)}</span>
      </span>
    </>
  );
  if (!asLink) return <div className="group block">{body}</div>;
  return (
    <div className="relative">
      <Link
        to={`/peca/${product.id}`}
        onClick={open}
        // the piece and its tag swing the way the hand passes
        onPointerEnter={(e) => e.currentTarget.style.setProperty("--push", e.movementX < 0 ? "1" : "-1")}
        className="group block"
      >
        {body}
      </Link>
      <FavoriteButton product={product} className="rail-text absolute -right-1.5 top-2.5" />
    </div>
  );
}

/** An empty hanger, until its piece arrives. */
export function ProductCardSkeleton() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="relative aspect-[4/5]">
        <svg viewBox="0 0 240 64" className="absolute left-[14%] top-[-6px] w-[72%] overflow-visible" fill="none" stroke="rgb(var(--ink) / .45)" strokeLinecap="round" strokeLinejoin="round">
          <path d="M120 34V22C120 16 130 14 130 6C130 -2 112 -2 112 7" strokeWidth="4" />
          <path d="M120 32L32 66Q26 71 34 71H206Q214 71 208 66Z" strokeWidth="5" />
        </svg>
      </div>
      <div className="mt-3 h-6 w-20 bg-ink/15" />
      <div className="mt-3 h-4 w-3/4 bg-ink/15" />
      <div className="mt-2 h-3 w-1/3 bg-ink/15" />
    </div>
  );
}
