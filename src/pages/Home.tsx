import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatBRL, type Category, type Product } from "@shared/types";
import { useCatalog } from "@/lib/api";
import { cutFor } from "@/lib/cutouts";
import { marksFor } from "@/lib/marks";
import { afterOpening } from "@/lib/moments";
import { LINES } from "@/lib/filo";
import { tellFilo, useFiloLine } from "@/lib/filoStore";
import { useSway } from "@/lib/useSway";
import { loosenLetters, type Letters } from "@/lib/letters";
import { afterPaint, can3D, give3DUp } from "@/lib/webgl";
import { OpeningDoors } from "@/components/Doors";
import { topOf } from "@/lib/filo";
import type { TopName } from "@/filo/draw";
import { HangingTag } from "@/components/HangingTag";
import { Hanger, Piece } from "@/components/Piece";
import { PriceTag, shortBRL, useOpenPiece } from "@/components/ProductCard";
import { Seo } from "@/components/Seo";
import { WindowLight } from "@/components/WindowLight";
import { Torch } from "@/components/Torch";

const photoName = (p: Product) => p.images[0]?.match(/^\/seed\/([a-z-]+)\.jpg$/)?.[1] ?? "";
const isCloth = (p: Product) => cutFor(p.images)?.kind === "cloth" || (!cutFor(p.images) && p.categoryId === "roupas");
const label = (p: Product) => `${p.title}, ${formatBRL(p.price)}`;

// ---------- the open wardrobe ----------

function OnHanger({ p, eager }: { p: Product; eager: boolean }) {
  const open = useOpenPiece();
  return (
    <Link data-hook to={`/peca/${p.id}`} onClick={open} aria-label={label(p)} className="group block" draggable={false}>
      <span data-sway data-slide className="block origin-[50%_3%]">
        <span data-art className="sticker block aspect-[264/348]">
          <Piece images={p.images} eager={eager} />
        </span>
        <span data-tag className="absolute bottom-[4%] left-1/2 origin-[0_0]"><span className="block -translate-x-[30%] rotate-[5deg]"><PriceTag price={p.price} className="text-[15px] md:text-[18px]" /></span></span>
      </span>
    </Link>
  );
}

// how wide each object is next to the others, in % of the shelf
const SHELF_WIDTH: Record<string, [string, string]> = {
  "bolsa-carteiro": ["w-[58vw]", "md:w-[29%]"],
  relogio: ["w-[42vw]", "md:w-[17%]"],
  "xicara-azul": ["w-[25vw]", "md:w-[10%]"],
  "oculos-aviador": ["w-[36vw]", "md:w-[15%]"],
  "tigela-creme": ["w-[31vw]", "md:w-[13%]"],
  "livro-capa-escura": ["w-[45vw]", "md:w-[18%]"],
};
const SHELF_ORDER = ["bolsa-carteiro", "xicara-azul", "oculos-aviador", "tigela-creme", "relogio", "livro-capa-escura"];

function OnShelf({ p }: { p: Product }) {
  const open = useOpenPiece();
  const [small, large] = SHELF_WIDTH[photoName(p)] ?? ["w-[28vw]", "md:w-[11%]"];
  const cut = cutFor(p.images);
  return (
    <li className={`relative shrink-0 ${small} ${large} ${photoName(p) === "livro-capa-escura" ? "-mr-5 md:-mr-[3vw]" : ""}`}>
      <Link to={`/peca/${p.id}`} onClick={open} aria-label={label(p)} className="group relative block">
        <span data-art className="sticker block origin-bottom transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:rotate-[-1.5deg]" style={{ aspectRatio: cut?.kind === "object" ? `${cut.box[2]} / ${cut.box[3]}` : "4 / 5" }}>
          <Piece images={p.images} eager />
        </span>
        <span className="absolute -bottom-7 left-1/2 -translate-x-1/2 md:-bottom-9"><span className="flutter block"><PriceTag price={p.price} className="text-[15px] md:text-[18px]" /></span></span>
      </Link>
    </li>
  );
}

/** The headline in loose letters; readers get it whole. */
const Loose = ({ text }: { text: string }) => (
  <>{text.split(" ").map((word, i) => <span key={i} className="inline-block whitespace-nowrap">{i > 0 && <>&nbsp;</>}{[...word].map((c, k) => <span key={k} data-letter className="inline-block origin-[50%_88%]">{c}</span>)}</span>)}</>
);

function Wardrobe({ products, loading }: { products: Product[]; loading: boolean }) {
  const rail = useRef<HTMLUListElement>(null);
  const host = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [cloth, setCloth] = useState(false);
  const available = products.filter((p) => p.status === "available");
  const clothes = available.filter(isCloth).slice(0, 6);
  const rank = (p: Product) => (SHELF_ORDER.indexOf(photoName(p)) + 1 || 99);
  const things = available.filter((p) => !isCloth(p)).sort((a, b) => rank(a) - rank(b)).slice(0, 6);
  const [doors] = useState(() => {
    try {
      const first = !sessionStorage.getItem("garimpario:aberto");
      sessionStorage.setItem("garimpario:aberto", "1");
      return first;
    } catch {
      return false;
    }
  });
  const letters = useRef<Letters | null>(null);
  useSway(rail, !loading && !cloth, (...hem) => letters.current?.hit(...hem), host);

  useEffect(() => {
    if (!heading.current || !host.current) return;
    const l = (letters.current = loosenLetters(heading.current, host.current));
    const ro = new ResizeObserver(l.measure);
    ro.observe(host.current);
    void document.fonts?.ready.then(l.measure);
    return () => {
      ro.disconnect();
      l.stop();
      letters.current = null;
    };
  }, []);

  // the same clothes as cloth, once the page is up; the drawings stay underneath as the plan B
  const pieces = JSON.stringify(clothes.map((p) => p.images));
  useEffect(() => {
    const images = JSON.parse(pieces) as string[][];
    if (!images.length) return;
    let on = true;
    let undo = () => {};
    let off = () => {};
    const wait = afterOpening(() => (off = afterPaint(async () => {
      if (!(await can3D()) || !on) return;
      const { mountRail } = await import("@/three/rail");
      if (!on || !host.current || !bar.current || !rail.current) return;
      const stop = await mountRail({
        host: host.current, bar: bar.current, list: rail.current, pieces: [...images, null],
        onHem: (...hem) => letters.current?.hit(...hem),
        onLost: () => {
          give3DUp();
          undo();
          setCloth(false);
        },
      });
      undo = () => {
        undo = () => {};
        stop();
      };
      if (!on) undo();
      else setCloth(true);
    })));
    return () => {
      on = false;
      wait();
      off();
      undo();
      setCloth(false);
    };
  }, [pieces]);

  return (
    <section ref={host} aria-label="O armário" data-cloth={cloth} className="relative flex min-h-[min(calc(100dvh-5.8rem),58rem)] flex-col overflow-hidden [perspective:1600px]">
      {doors && <OpeningDoors tops={clothes.map((p) => topOf(p.images)).filter((t): t is TopName => Boolean(t))} />}
      <WindowLight />

      {/* the rail, with room above it for whoever wants to sit there */}
      <div ref={bar} data-perch="0.9" className="rail relative z-[5] mt-[68px] h-2.5 md:mt-[84px] md:h-3" aria-hidden />

      <h1 ref={heading} data-behind aria-label="Uma peça de cada." className="display absolute inset-x-0 top-[37%] z-0 whitespace-nowrap px-[4vw] text-[19.4vw] leading-[0.86] tracking-[-0.035em] md:top-[27%] md:px-[3vw] md:text-[min(18.4vw,37dvh)]">
        <span aria-hidden><Loose text="Uma peça" /><span className="block md:text-right"><Loose text="de cada." /></span></span>
      </h1>

      <ul ref={rail} className="relative z-10 -mt-[18px] flex snap-x items-start gap-1 overflow-x-auto overflow-y-hidden px-3 pb-4 [scrollbar-width:none] md:-mt-[22px] md:justify-end md:gap-0 md:overflow-visible md:px-[3vw] [&::-webkit-scrollbar]:hidden">
        {loading && Array.from({ length: 6 }, (_, i) => <li key={i} className="w-[33vw] shrink-0 md:w-[min(14.5%,30dvh)]"><Hanger className="mx-[4%] mt-1 w-[92%] animate-pulse opacity-60" /></li>)}
        {clothes.map((p, i) => (
          <li key={p.id} className="relative w-[33vw] shrink-0 snap-center md:w-[min(14.5%,30dvh)]">
            <OnHanger p={p} eager={i < 4} />
          </li>
        ))}
        {!loading && (
          <li className="relative w-[33vw] shrink-0 snap-center md:w-[min(14.5%,30dvh)]">
            <span data-sway data-slide className="block origin-[50%_5%]">
              <Hanger className="mx-[4%] mt-1 w-[92%]" />
              <span className="panel mx-auto -mt-2 block w-fit rotate-[-3deg] px-3 py-2 text-center font-type text-[14px] font-bold leading-tight md:text-[17px]">Quando sai,<br />saiu.</span>
            </span>
          </li>
        )}
      </ul>

      <div className="relative z-10 mt-auto pt-[22vw] md:pt-0">
        {/* as tall as the bag, the biggest thing here, so nothing jumps when the catalog arrives */}
        <ul className="flex min-h-[calc(34.8vw+44px)] items-end gap-4 overflow-x-auto overflow-y-hidden px-5 pb-7 pt-4 md:min-h-[calc(16.36vw+52px)] [scrollbar-width:none] md:justify-between md:gap-[1.5%] md:overflow-visible md:px-[3vw] md:pb-9 [&::-webkit-scrollbar]:hidden">
          {things.map((p) => <OnShelf key={p.id} p={p} />)}
        </ul>
        <div className="night relative -mt-7 pt-10 md:-mt-9 md:pt-11">
          <div className="container flex flex-wrap items-baseline justify-between gap-x-10 gap-y-1 pb-5">
            <p className="max-w-[52rem] text-[16px] md:text-[18px]">Brechó de roupa, acessório, livro e coisa de casa. Defeito vem anotado, pagamento é por PIX.</p>
            <Link to="/arara" className="inline-flex min-h-11 items-center text-[17px] font-semibold text-tangerine underline decoration-2 underline-offset-[6px] hover:text-panel md:text-[19px]">
              Ver a arara inteira{available.length ? `, ${available.length} peças` : ""}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- the mirror on the door: defects are written down ----------

function Mirror({ product }: { product: Product }) {
  const open = useOpenPiece();
  const marks = marksFor(product);
  const cut = cutFor(product.images);
  return (
    <section aria-labelledby="espelho" className="relative pt-24 md:pt-40">
      <div className="blue relative ml-[7vw] min-h-[38rem] border-y-[10px] border-l-[10px] border-night md:ml-[24vw] md:min-h-[max(44rem,54vw)]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <path d="M58 0L74 0L34 100L18 100ZM79 0L83 0L43 100L39 100Z" fill="rgb(var(--panel))" opacity=".55" />
        </svg>
        <div data-perch="0.72" className="absolute inset-x-0 -top-[10px]" aria-hidden />
        <h2 id="espelho" className="display relative px-6 pt-8 text-[13.5vw] md:pl-[3vw] md:pt-9 md:text-[min(7.4vw,7.6rem)]">O defeito vem escrito.</h2>
        <div className="absolute right-[2%] top-[31%] hidden h-[27rem] w-[17rem] lg:block"><HangingTag price={shortBRL(product.price)} title={product.title} /></div>
        <div className="relative -ml-[9vw] mt-10 w-[98vw] md:absolute md:bottom-[3%] md:left-[-21vw] md:ml-0 md:mt-0 md:w-[min(55vw,52rem)]">
          <Link to={`/peca/${product.id}`} onClick={open} aria-label={label(product)} className="group block">
            <span data-art className="sticker block transition-transform duration-500 ease-out group-hover:-rotate-1" style={{ aspectRatio: cut?.kind === "object" ? `${cut.box[2]} / ${cut.box[3]}` : "4 / 5" }}>
              <Piece images={product.images} />
            </span>
          </Link>
          {marks.length > 0 && (
            <ul className="hidden md:block" aria-label="Anotações da peça">
              {marks.map((m) => (
                <li key={m.text}>
                  <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                    <path d={`M${m.nx + 6} ${m.ny + 3}Q${(m.nx + 6 + m.x) / 2 + 4} ${(m.ny + m.y) / 2} ${m.x} ${m.y}`} fill="none" stroke="rgb(var(--panel))" strokeWidth="6" vectorEffect="non-scaling-stroke" />
                    <path d={`M${m.nx + 6} ${m.ny + 3}Q${(m.nx + 6 + m.x) / 2 + 4} ${(m.ny + m.y) / 2} ${m.x} ${m.y}`} fill="none" stroke="rgb(var(--night))" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <span className="panel absolute block whitespace-nowrap px-3 py-1.5 font-type first-letter:uppercase text-[17px] font-bold" style={{ left: `${m.nx}%`, top: `${m.ny}%` }}>{m.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="relative px-6 pb-8 pt-4 md:absolute md:bottom-0 md:right-[1%] md:max-w-[15rem] md:pb-8 lg:right-[21rem]">
          {marks.length > 0 && (
            <ul className="mb-4 space-y-1 font-type text-[16px] font-bold md:hidden">
              {marks.map((m) => <li key={m.text} className="first-letter:uppercase">{m.text}</li>)}
            </ul>
          )}
          <p className="text-[17px]">Fio puxado, lasca, dedicatória a lápis: a gente conta antes de você pagar.</p>
          <Link to={`/peca/${product.id}`} className="btn-quiet mt-2">{product.title}, {shortBRL(product.price)}</Link>
        </div>
      </div>
    </section>
  );
}

// ---------- the chest of drawers: categories ----------

const LINING = ["gingham", "floral", "stripes", "gingham"];

function Drawer({ category, pieces, wide, lining }: { category: Category; pieces: Product[]; wide: boolean; lining: string }) {
  const shown = pieces.slice(0, wide ? 6 : 3);
  return (
    <li className={`min-w-0 ${wide ? "md:col-span-2" : ""}`}>
      <Link to={`/arara?categoria=${category.id}`} className="group relative block overflow-hidden pt-[30vw] md:pt-[min(15vw,13rem)]">
        <span className={`${lining} lining absolute inset-x-[2.5%] bottom-[5rem] top-[38%] md:top-[42%]`} aria-hidden />
        <span className="absolute inset-x-[5%] bottom-[6.6rem] flex items-end justify-around gap-2 md:bottom-[8.4rem]" aria-hidden>
          {shown.map((p, i) => {
            const cut = cutFor(p.images);
            const cloth = cut?.kind === "cloth";
            return (
              <span
                key={p.id}
                className={`sticker block translate-y-[16%] transition-transform duration-500 ease-out group-hover:-translate-y-[6%] group-focus-visible:-translate-y-[6%] ${wide ? (i > 2 ? "hidden w-[15%] md:block" : "w-[31%] md:w-[15%]") : "w-[31%]"}`}
                style={{ transitionDelay: `${i * 35}ms`, rotate: `${[-4, 3, -2, 5, -3, 2][i]}deg`, aspectRatio: cloth ? "264 / 348" : cut?.kind === "object" ? `${cut.box[2]} / ${cut.box[3]}` : "4 / 5" }}
              >
                <Piece images={p.images} />
              </span>
            );
          })}
        </span>
        <span className="night relative flex min-h-[7.5rem] items-center justify-between gap-4 rounded-[4px] px-5 py-4 transition-transform duration-500 ease-out group-hover:translate-y-1 md:min-h-[9.5rem] md:px-8">
          <span className="display text-[9.4vw] text-tangerine md:text-[min(5.6vw,5.4rem)]">{category.name}</span>
          <span className="absolute left-1/2 top-4 h-3 w-24 -translate-x-1/2 rounded-full bg-blue md:w-32" aria-hidden />
          <span className="tag shrink-0 text-[15px] md:text-[19px]">{pieces.length} {pieces.length === 1 ? "peça" : "peças"}</span>
        </span>
      </Link>
    </li>
  );
}

function Drawers({ products, categories }: { products: Product[]; categories: Category[] }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      // let her find an edge here first
      setTimeout(() => tellFilo({ type: "point", line: LINES.drawers }), 1500);
    }, { threshold: 0.3 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const filled = categories
    .map((c) => ({ c, pieces: products.filter((p) => p.categoryId === c.id && p.status === "available") }))
    .sort((a, b) => a.pieces.length - b.pieces.length);
  return (
    <section ref={ref} aria-labelledby="gavetas" className="container pt-24 md:pt-36">
      <h2 id="gavetas" className="display w-fit text-[15vw] md:text-[min(9vw,9rem)]">Nas gavetas</h2>
      <div data-perch="0.9" className="mt-10 h-5 rounded-t-[4px] bg-night md:-mx-5 md:mt-4" aria-hidden />
      <ul className="grid gap-x-3 gap-y-2 md:grid-cols-2">
        {filled.map(({ c, pieces }, i) => <Drawer key={c.id} category={c} pieces={pieces} wide={i > 1} lining={LINING[i % LINING.length]} />)}
      </ul>
    </section>
  );
}

// ---------- the care label ----------

const CARE = [
  { icon: "M4 8l3 16h18l3-16M4 8q6 5 12 0t12 0", t: "Uma de cada", d: "Não tem outra no estoque nem em outro tamanho." },
  { icon: "M5 5h22v22H5zM8 8l16 16M24 8L8 24", t: "Sacola não reserva", d: "A peça sai da arara quando o pedido é fechado." },
  { icon: "M16 4l12 12-12 12L4 16zM16 10v12M10 16h12", t: "Só PIX", d: "Você paga pelo QR e a loja confere no banco. Nenhum cartão fica guardado." },
  { icon: "M16 4a12 12 0 1 0 .1 0M16 9v7l5 4", t: "Sete dias", d: "Dá pra desistir até 7 dias depois de receber, como manda o Código do Consumidor." },
];

function CareLabel({ garment }: { garment?: Product }) {
  const open = useOpenPiece();
  return (
    <section aria-labelledby="cuidado" className="relative -mb-24 mt-24 overflow-hidden md:mt-36 md:h-[min(64vw,58rem)]">
      <div className="md:grid md:h-full md:grid-cols-12 md:items-start">
        {garment && (
          <Link to={`/peca/${garment.id}`} onClick={open} aria-label={label(garment)} className="group -ml-[16vw] block w-[120vw] md:col-span-7 md:ml-[-9vw] md:w-[68vw]">
            <span data-art className="sticker block aspect-[264/348] transition-transform duration-500 ease-out group-hover:rotate-1"><Piece images={garment.images} /></span>
          </Link>
        )}
        <div className={`relative z-10 mx-auto w-[min(88vw,25rem)] pb-14 md:col-span-4 md:self-center ${garment ? "-mt-[46vw] md:-ml-[3vw] md:mt-0" : ""}`}>
          <div data-perch="0.85" aria-hidden />
          <div className="panel relative px-6 pb-10 pt-9 shadow-[0_18px_24px_-12px_rgb(var(--night)/.55)] md:px-8">
            <span className="seam absolute inset-x-3 top-3" aria-hidden />
            <h2 id="cuidado" className="display text-[2.6rem] md:text-[3rem]">Modo de usar</h2>
            <dl className="mt-6 space-y-5">
              {CARE.map((c) => (
                <div key={c.t} className="grid grid-cols-[2.6rem_1fr] gap-x-3">
                  <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" className="row-span-2 mt-0.5" aria-hidden><path d={c.icon} /></svg>
                  <dt className="text-[18px] font-bold leading-tight">{c.t}</dt>
                  <dd className="text-[16px] leading-snug">{c.d}</dd>
                </div>
              ))}
            </dl>
            <span className="seam absolute inset-x-3 bottom-3" aria-hidden />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { data, isLoading, isError, refetch } = useCatalog();
  useFiloLine(LINES.home, Boolean(data) || isError);
  const products = data?.products ?? [];
  const available = products.filter((p) => p.status === "available");
  const mirror = available.find((p) => photoName(p) === "bolsa-carteiro") ?? available.find((p) => p.featured && !isCloth(p)) ?? available.find((p) => !isCloth(p));
  // not the first one on the rail, which is already on screen at the top
  const back = available.filter((p) => p !== mirror).sort((a, b) => Number(a.featured) - Number(b.featured)).filter((p, i, all) => all.filter(isCloth).indexOf(p) < 3 || !isCloth(p)).slice(0, 6);
  const garment = available.filter(isCloth).slice(0, 5).pop();

  return (
    <>
      <Seo title="Brechó online, uma peça de cada" description="Brechó online com roupa, acessório, livro e coisa de casa. Uma peça de cada, com defeito anotado e pagamento por PIX." path="/" />
      <Wardrobe products={products} loading={isLoading} />
      {isError ? (
        <div className="container mt-16">
          <div className="panel max-w-md p-6">
            <p className="text-lg font-semibold">O armário não abriu. Pode ser a conexão.</p>
            <button className="btn-ink mt-4" onClick={() => refetch()}>Tentar de novo</button>
          </div>
        </div>
      ) : (
        data && (
          <>
            {mirror && <Mirror product={mirror} />}
            <Drawers products={products} categories={data.categories} />
            <Torch products={back} />
            <CareLabel garment={garment} />
          </>
        )
      )}
    </>
  );
}
