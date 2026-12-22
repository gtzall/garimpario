import { useEffect, useMemo, useRef, useState } from "react";
import type { Order, Product } from "@shared/types";
import { drawn, figure, smooth, type Pt } from "@/filo/draw";
import { POSES, WALK } from "@/filo/poses";
import { useFavorites } from "@/lib/favorites";
import { NAME } from "@/lib/filo";
import { boughtPieces, keep, stickersFor, useKept, type Sticker } from "@/lib/stickers";
import { Piece } from "./Piece";

// Every sticker is cut by its own tool. Around 100,100, about 88 wide each way.
const wavy = (n: number, deep: number): Pt[] => Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n, r = 86 - (i % 2) * deep; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r]; });
const CUTS: Record<string, { d: string; fill: string }> = {
  casa: { d: smooth([[18, 88, 1], [100, 16, 1], [182, 88, 1], [176, 182, 1], [24, 182, 1]]), fill: "#1f7f86" },
  coracao: { d: smooth([[100, 186, 1], [34, 128], [14, 74], [48, 28], [100, 50, 1], [152, 28], [186, 74], [166, 128]]), fill: "#e2622a" },
  sacola: { d: smooth([[30, 34, 1], [170, 26, 1], [184, 178, 1], [18, 184, 1]]), fill: "#4a1733" },
  pix: { d: smooth(wavy(13, 12)), fill: "#bde4f4" },
  defeito: { d: smooth([[24, 40, 1], [66, 22, 1], [176, 34, 1], [180, 130, 1], [142, 184, 1], [22, 172, 1]]), fill: "#bde4f4" },
  luz: { d: smooth([[100, 14], [172, 50], [184, 120], [140, 180], [64, 182], [18, 126], [28, 52]]), fill: "#33415c" },
  caminho: { d: smooth([[12, 62, 1], [150, 48, 1], [190, 104, 1], [152, 162, 1], [14, 172, 1]]), fill: "#b3261a" },
};
const LEAN = [-4, 3, -2, 5, -5, 2, -3];

/** Filó on her sticker: she stands out over the top edge, and the cut trims what is below. Not earned yet: grey, stitched and asleep. */
function FiloSticker({ s }: { s: Sticker }) {
  const { d, fill } = CUTS[s.id];
  const has = Boolean(s.since);
  const html = useMemo(() => drawn(`st-${s.id}`, () => figure(s.pose === "walk" ? WALK[1] : POSES[s.pose], { top: s.top }, has ? {} : { mood: "dormindo" })), [s.id, s.pose, s.top, has]);
  const fit = s.pose === "walk" ? "translate(53 0) scale(.43)" : s.pose === "sleep" ? "translate(20 -22) scale(.74)" : "translate(24 8) scale(.68)";
  return (
    <svg viewBox="0 0 200 200" className="block w-full overflow-visible" aria-hidden>
      <clipPath id={`cut-${s.id}`}><path d={`M-20 -60H220V96H-20Z${d}`} /></clipPath>
      <g filter={has ? "url(#filo-cut)" : undefined}>
      <path d={d} {...(has ? { fill } : { fill: "rgb(var(--ink) / .07)", stroke: "rgb(var(--ink) / .72)", strokeWidth: 3.4, strokeDasharray: "11 7", strokeLinecap: "round" as const })} />
      <g clipPath={`url(#cut-${s.id})`} style={has ? undefined : { filter: "grayscale(1) contrast(.62) brightness(1.32)" }}>
        <g transform={fit} dangerouslySetInnerHTML={{ __html: html }} />
      </g>
      </g>
    </svg>
  );
}

const day = (since: string | true) => (since === true ? "" : ` Colada em ${new Date(since).toLocaleDateString("pt-BR")}.`);

/** The notebook of the account: what was done is glued, what was not waits in grey. */
export function Stickers({ orders, products }: { orders: Order[]; products: Product[] }) {
  const favorites = useFavorites();
  const kept = useKept();
  const list = stickersFor({ createdOrders: orders, products, favorites, kept });
  const pieces = boughtPieces(orders);
  const [open, setOpen] = useState("casa");
  const shown = list.find((s) => s.id === open);
  const piece = pieces.find((p) => p.productId === open);

  // a sticker is pressed on the page the first time it is seen, and is simply there after that
  const [fresh] = useState(() => new Set([...list.filter((s) => s.since).map((s) => s.id), ...pieces.map((p) => p.productId)].filter((id) => !kept.includes(`vista-${id}`))));
  const sheet = useRef<HTMLUListElement>(null);
  const mine = [...list.filter((s) => s.since).map((s) => s.id), ...pieces.map((p) => p.productId)].join();
  useEffect(() => {
    if (!sheet.current) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      sheet.current?.setAttribute("data-seen", "");
      keep(...mine.split(",").map((id) => `vista-${id}`));
    }, { threshold: 0.25 });
    io.observe(sheet.current);
    return () => io.disconnect();
  }, [mine]);

  // the link of a paid order points here, and the page was not drawn yet when the browser looked
  useEffect(() => {
    if (location.hash === "#figurinhas") document.getElementById("figurinhas")?.scrollIntoView();
  }, []);

  const button = (id: string, name: string, i: number, art: JSX.Element) => (
    <li key={id}>
      <button type="button" aria-pressed={open === id} aria-label={name} onClick={() => setOpen(id)} className={`sticker-spot ${fresh.has(id) ? "is-fresh" : ""}`} style={{ rotate: `${LEAN[i % LEAN.length]}deg`, "--late": `${i * 90}ms` } as React.CSSProperties}>
        {art}
      </button>
    </li>
  );

  return (
    <section id="figurinhas" aria-labelledby="caderno" className="notebook mt-16">
      <h2 id="caderno" className="display text-4xl md:text-5xl">Caderno de figurinhas</h2>
      <p className="mt-2 max-w-lg text-[17px]">Cada uma conta uma coisa que você fez aqui. Não valem nada e não vencem.</p>
      <ul ref={sheet} className="mt-9 grid grid-cols-3 gap-x-3 gap-y-8 md:grid-cols-6 md:gap-x-5">
        {list.map((s, i) => button(s.id, `${s.title}${s.since ? "" : ", ainda não colada"}`, i, <FiloSticker s={s} />))}
        {pieces.map((p, i) => button(p.productId, p.title, i + list.length, <span className="sticker flex aspect-square items-center justify-center p-1"><span className="block max-h-full w-[78%]"><Piece images={p.image ? [p.image] : []} /></span></span>))}
      </ul>
      <p role="status" className="mt-7 min-h-[3.4rem] border-t-2 border-dashed border-ink/40 pt-4 text-[17px]">
        {shown ? <><strong className="display mr-2 text-[22px] font-normal">{shown.title}.</strong>{shown.rule}{shown.since ? day(shown.since) : " Ainda não aconteceu."}</> : piece ? <><strong className="display mr-2 text-[22px] font-normal">{piece.title}.</strong>Essa peça é sua.</> : null}
      </p>
    </section>
  );
}
