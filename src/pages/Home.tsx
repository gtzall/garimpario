import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { CONDITION_LABEL, formatBRL, type Category, type Product } from "@shared/types";
import { useCatalog } from "@/lib/api";
import { Seo } from "@/components/Seo";
import { HangingPiece, Note, Thread } from "@/components/Rack";

const HangingTag = lazy(() => import("@/components/three/HangingTag"));

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Static stand-in for the 3D tag (reduced motion, no WebGL, or while three.js loads). */
function FlatTag({ price, title }: { price: string; title: string }) {
  return (
    <div className="flex h-full flex-col items-center" aria-hidden>
      <div className="h-[18%] w-px bg-ink/60" />
      <div
        className="relative -mt-1 flex w-[78%] max-w-[230px] rotate-[4deg] flex-col items-center bg-kraft px-5 pb-8 pt-12 text-center shadow-[0_18px_30px_-18px_rgba(40,25,10,.5)]"
        style={{ clipPath: "polygon(22% 0, 78% 0, 100% 14%, 100% 100%, 0 100%, 0 14%)" }}
      >
        <span className="absolute top-4 h-4 w-4 rounded-full bg-linen ring-[3px] ring-[#a8824a]" />
        <span className="display text-lg italic">garimpário</span>
        <span className="mt-2 h-[2px] w-full bg-ink" />
        <span className="typed mt-4 text-5xl font-bold">{price}</span>
        <span className="mt-3 font-display text-lg italic leading-tight">{title}</span>
      </div>
    </div>
  );
}

function TagOnTheLine({ product }: { product?: Product }) {
  const reduce = useReducedMotion();
  const [webgl, setWebgl] = useState(false);
  useEffect(() => setWebgl(hasWebGL()), []);
  const price = product ? formatBRL(product.price).replace(",00", "") : "R$ 69";
  const title = product?.title ?? "Camisa de sarja vermelha";
  const text = useMemo(
    () => ({ price, title, detail: product ? [product.size !== "Único" ? `tam. ${product.size}` : "", "peça única"].filter(Boolean).join(", ") : "peça única" }),
    [price, title, product],
  );
  return (
    <figure className="relative h-[400px] md:h-[470px]">
      {webgl && !reduce ? (
        <Suspense fallback={<FlatTag price={price} title={title} />}>
          <HangingTag text={text} />
        </Suspense>
      ) : (
        <FlatTag price={price} title={title} />
      )}
      {product && (
        <figcaption className="absolute bottom-0 left-0 right-0 text-center text-[13px] leading-snug text-ink/70">
          Etiqueta de verdade:{" "}
          <Link to={`/peca/${product.id}`} className="underline underline-offset-4">
            {product.title}
          </Link>
        </figcaption>
      )}
    </figure>
  );
}

/** The sign hung among the pieces. It carries the page's only H1. */
function Sign({ count }: { count: number | null }) {
  return (
    <div className="relative">
      <span className="absolute left-[14%] top-0 h-7 w-px bg-ink/50" aria-hidden />
      <span className="absolute right-[14%] top-0 h-7 w-px bg-ink/50" aria-hidden />
      <div
        className="relative mt-7 -rotate-[1.5deg] bg-kraft px-6 pb-7 pt-6 shadow-[0_22px_30px_-22px_rgba(40,25,10,.7)] md:px-8"
        style={{ clipPath: "polygon(0 2%, 3% 0, 47% 1.5%, 98% 0, 100% 4%, 99% 97%, 96% 100%, 52% 98.5%, 2% 100%, 0.5% 95%)" }}
      >
        <h1 className="display text-[clamp(2.7rem,4.9vw,5rem)]">
          Uma peça de cada.
          <span className="mt-1 block font-normal italic">Quando sai, saiu.</span>
        </h1>
        <p className="mt-5 max-w-[30rem] text-[16px] leading-relaxed text-ink/85">
          Brechó online de roupa, acessório, livro e coisa de casa. Cada peça é fotografada do jeito que está, com o defeito anotado, e sai da arara quando alguém leva.
        </p>
        <p className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-[16px]">
          <Link to="/arara" className="font-semibold underline decoration-2 underline-offset-[5px] hover:decoration-stamp">
            Ver a arara inteira{count ? `, ${count} peças` : ""}
          </Link>
          <Link to="/garimpo" className="typed text-[15px] underline decoration-ink/40 underline-offset-[5px] hover:decoration-ink">
            ou dá o play no garimpo guiado
          </Link>
        </p>
      </div>
    </div>
  );
}

function RackHero({ pieces, tagProduct, count, loading }: { pieces: Product[]; tagProduct?: Product; count: number | null; loading: boolean }) {
  const [a, b, c, d] = pieces;
  const slot = (p: Product | undefined, drop: number, aspect: string, sway: number, w: string) => (
    <li className={`shrink-0 ${w}`}>
      {p ? <HangingPiece product={p} drop={drop} aspect={aspect} sway={sway} eager /> : loading ? <div className="skeleton mx-auto mt-10" style={{ aspectRatio: aspect }} /> : null}
    </li>
  );
  return (
    <section aria-label="A arara" className="relative pt-4">
      {/* the clothesline everything hangs from */}
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-4 h-6 w-full" aria-hidden>
        <path d="M-1 1 Q50 7 101 1" fill="none" stroke="hsl(var(--ink) / .6)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      </svg>
      <ul className="relative flex snap-x snap-mandatory items-start gap-5 overflow-x-auto px-5 pb-6 pt-5 md:snap-none md:justify-between md:gap-6 md:overflow-visible md:px-8 xl:px-12">
        {slot(a, 34, "3/4", 0, "w-[46vw] snap-center md:w-[14%] md:order-1")}
        <li className="order-first w-[86vw] shrink-0 snap-center md:order-2 md:w-[33%]">
          <Sign count={count} />
        </li>
        {slot(b, 120, "4/5", -1.5, "w-[50vw] snap-center md:w-[16%] md:order-3")}
        <li className="w-[62vw] shrink-0 snap-center md:order-4 md:w-[19%]">
          <TagOnTheLine product={tagProduct} />
        </li>
        {slot(c, 56, "1/1", -3, "w-[44vw] snap-center md:w-[12%] md:order-5")}
        {slot(d, 180, "4/5", -2, "hidden xl:block xl:w-[11%] xl:order-6")}
      </ul>
      <p className="typed px-5 text-[13px] text-ink/60 md:hidden">arraste a arara pro lado</p>
    </section>
  );
}

// Where each seeded crop sits on the full flat-lay photo (percent of width/height).
const SPOTS: Record<string, [number, number]> = {
  "bolsa-carteiro": [30, 27],
  "oculos-aviador": [12, 70],
  "relogio": [41, 62],
  "livro-capa-escura": [90, 7],
  "livro-capa-clara": [86, 25],
  "xicara-azul": [70, 25],
  "tigela-creme": [61, 8],
  "tigela-creme-funda": [24, 92],
  "camisa-vermelha": [84, 39],
  "camisa-verde": [79, 51],
  "polo-roxa": [76, 60],
  "camiseta-laranja": [70, 66],
  "blusa-mostarda": [66, 76],
  "calca-jeans": [66, 89],
};

function Table({ products }: { products: Product[] }) {
  const spots = products
    .map((p) => {
      const name = p.images[0]?.match(/^\/seed\/([a-z-]+)\.jpg$/)?.[1];
      return name && SPOTS[name] ? { p, pos: SPOTS[name] } : null;
    })
    .filter((s): s is { p: Product; pos: [number, number] } => Boolean(s));
  if (!spots.length) return null;

  return (
    <section className="relative mx-auto max-w-[1500px] md:pl-[8%]" aria-labelledby="mesa-titulo">
      <Note rotate={-2.5} className="relative z-10 mx-5 mb-[-2.5rem] w-fit max-w-[19rem] md:absolute md:left-[2%] md:top-[-3rem] md:mx-0 md:mb-0">
        <h2 id="mesa-titulo" className="display text-3xl md:text-4xl">Tudo nessa mesa tá à venda.</h2>
        <p className="typed mt-3 text-[14px]">toque num ponto pra ver a peça</p>
      </Note>
      <div className="relative">
        <img src="/seed/mesa.jpg" alt="Mesa forrada de linho com bolsa de couro, óculos, relógio, livros antigos, tigelas de cerâmica e uma pilha de camisas coloridas" className="aspect-[16/9] w-full object-cover" loading="lazy" />
        <ul>
          {spots.map(({ p, pos }) => (
            <li key={p.id} className="absolute" style={{ left: `${pos[0]}%`, top: `${pos[1]}%` }}>
              <Link
                to={`/peca/${p.id}`}
                className="group/spot relative -ml-[22px] -mt-[22px] flex h-11 w-11 items-center justify-center"
                aria-label={`${p.title}, ${formatBRL(p.price)}${p.status === "sold" ? ", vendida" : ""}`}
              >
                <span className={`h-3.5 w-3.5 rounded-full ring-[5px] transition-transform duration-300 ease-out group-hover/spot:scale-125 ${p.status === "sold" ? "bg-stamp ring-stamp/30" : "bg-paper ring-ink/35"}`} />
                <span className="pointer-events-none absolute left-9 top-1/2 hidden -translate-y-1/2 whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover/spot:opacity-100 group-focus-visible/spot:opacity-100 md:block">
                  <span className="tag text-[13px]">
                    {formatBRL(p.price)}
                    <span className="ml-2 font-body font-medium">{p.title}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Collage rhythm: big, small, offset, narrow... spans and nudges repeat every six pieces.
const LAYOUT = [
  { span: "col-span-2 md:col-span-5", nudge: "", aspect: "4/5", rot: -1 },
  { span: "col-span-1 md:col-span-3", nudge: "md:mt-28", aspect: "1/1", rot: 1.5 },
  { span: "col-span-1 md:col-span-3 md:col-start-10", nudge: "md:-mt-4", aspect: "3/4", rot: -0.5 },
  { span: "col-span-1 md:col-span-3 md:col-start-2", nudge: "md:-mt-10", aspect: "1/1", rot: 2 },
  { span: "col-span-1 md:col-span-4", nudge: "md:mt-16", aspect: "4/5", rot: -1.5 },
  { span: "col-span-2 md:col-span-4", nudge: "md:mt-4", aspect: "3/2", rot: 0.5 },
];

function CollagePiece({ p, i }: { p: Product; i: number }) {
  const l = LAYOUT[i % LAYOUT.length];
  const sold = p.status === "sold";
  return (
    <li className={`${l.span} ${l.nudge}`}>
      <Link to={`/peca/${p.id}`} className="group block" style={{ transform: `rotate(${l.rot}deg)` }}>
        <span className="relative block overflow-hidden bg-paper shadow-[0_16px_24px_-18px_rgba(40,25,10,.6)]" style={{ aspectRatio: l.aspect }}>
          {p.images[0] && <img src={p.images[0]} alt="" loading="lazy" className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] ${sold ? "grayscale-[60%]" : ""}`} />}
          <span className="absolute left-0 top-3">
            <span className="tag text-[13px]">{formatBRL(p.price).replace(",00", "")}</span>
          </span>
          {sold && (
            <span className="absolute inset-0 flex items-center justify-center bg-linen/30">
              <span className="stamp text-xl">vendida</span>
            </span>
          )}
        </span>
        <span className={`mt-2 block leading-snug ${i % LAYOUT.length === 0 ? "display text-2xl" : "text-[15px]"} group-hover:underline`}>{p.title}</span>
        <span className="block text-[13px] text-ink/65">
          {[p.size && p.size !== "Único" ? `tam. ${p.size}` : null, CONDITION_LABEL[p.condition].toLowerCase()].filter(Boolean).join(", ")}
        </span>
      </Link>
    </li>
  );
}

function Drawers({ products, categories }: { products: Product[]; categories: Category[] }) {
  return (
    <Note tone="paper" rotate={1.2} className="max-w-[17rem]">
      <h2 className="display text-2xl">As gavetas</h2>
      <ul className="typed mt-3 text-[15px]">
        {categories.map((c) => {
          const n = products.filter((p) => p.categoryId === c.id && p.status === "available").length;
          return (
            <li key={c.id} className="border-b border-dashed border-ink/25 last:border-0">
              <Link to={`/arara?categoria=${c.id}`} className="flex min-h-11 items-center justify-between gap-4 hover:underline">
                <span>{c.name}</span>
                <span className="text-ink/60">{n}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Note>
  );
}

function GarimpoTicket() {
  return (
    <Link to="/garimpo" className="group block">
      <Note tone="mustard" rotate={-2} className="max-w-[18rem] transition-transform duration-300 ease-out group-hover:-translate-y-1">
        <p className="display text-3xl leading-tight">Não sabe o que procura?</p>
        <p className="mt-2 text-[15px]">Quatro perguntas e a gente monta uma arara só sua, com o que serve e cabe no bolso.</p>
        <p className="typed mt-4 text-[15px] font-bold underline underline-offset-4">dar o play, menos de 1 min</p>
      </Note>
    </Link>
  );
}

const TYPED_NOTES = [
  { t: "uma de cada", d: "Não tem estoque nem grade. Se tá pendurada, ninguém levou ainda." },
  { t: "defeito anotado", d: "Fio puxado, lasca, dedicatória a lápis: vai escrito antes de você pagar." },
  { t: "pix direto", d: "Fecha o pedido, paga pelo QR e a gente confere no banco. Sem cartão guardado." },
];

function TypedNote({ i }: { i: number }) {
  const n = TYPED_NOTES[i];
  return (
    <Note tone="paper" rotate={[1.5, -1, 2][i]} className="max-w-[15rem]">
      <p className="typed text-[15px] font-bold">{n.t}</p>
      <p className="typed mt-2 text-[14px] leading-relaxed text-ink/80">{n.d}</p>
    </Note>
  );
}

function Collage({ products, categories }: { products: Product[]; categories: Category[] }) {
  // notes are slotted between pieces so the collage never reads as a grid of equal cards
  const items: JSX.Element[] = [];
  products.forEach((p, i) => {
    items.push(<CollagePiece key={p.id} p={p} i={i} />);
    if (i === 1) items.push(<li key="garimpo" className="col-span-2 flex justify-center md:col-span-3 md:mt-40"><GarimpoTicket /></li>);
    if (i === 3) items.push(<li key="n0" className="col-span-1 md:col-span-2 md:mt-24"><TypedNote i={0} /></li>);
    if (i === 4) items.push(<li key="gavetas" className="col-span-2 flex justify-center md:col-span-3 md:mt-6"><Drawers products={products} categories={categories} /></li>);
    if (i === 6) items.push(<li key="n1" className="col-span-1 md:col-span-2 md:col-start-11 md:-mt-20"><TypedNote i={1} /></li>);
    if (i === 8) items.push(<li key="n2" className="col-span-2 md:col-span-3 md:mt-12"><TypedNote i={2} /></li>);
  });
  return (
    <section aria-label="Mais peças da arara" className="container">
      <ul className="grid grid-cols-2 items-start gap-x-5 gap-y-12 md:grid-cols-12 md:gap-x-8">{items}</ul>
      <p className="mt-16 text-center md:ml-[58%] md:text-left">
        <Link to="/arara" className="display text-3xl underline decoration-2 underline-offset-8 hover:decoration-stamp md:text-4xl">
          A arara inteira, com filtro
        </Link>
      </p>
    </section>
  );
}

export default function Home() {
  const { data, isLoading, isError, refetch } = useCatalog();
  const products = data?.products ?? [];
  const available = products.filter((p) => p.status === "available");
  const featured = available.filter((p) => p.featured);
  const tagProduct = featured[0];
  const rack = [...featured.slice(1), ...available.filter((p) => !p.featured)].slice(0, 4);
  const rest = available.filter((p) => p !== tagProduct && !rack.includes(p));

  return (
    <>
      <Seo title="Brechó online, uma peça de cada" description="Brechó online com roupa, acessório, livro e coisa de casa. Uma peça de cada, fotografada como é, com defeito anotado e pagamento por PIX." path="/" />
      <RackHero pieces={rack} tagProduct={tagProduct} count={data ? available.length : null} loading={isLoading} />
      {isError ? (
        <div className="container mt-10">
          <Note rotate={-1} className="max-w-md">
            <p className="font-semibold">Não deu pra carregar a arara agora.</p>
            <button className="btn-line mt-4" onClick={() => refetch()}>Tentar de novo</button>
          </Note>
        </div>
      ) : (
        <>
          <Thread className="mt-16" pins={[9, 63]} />
          <div className="mt-16">
            <Table products={products} />
          </div>
          <Thread className="mt-20" pins={[30, 52, 88]} />
          <div className="mt-14">
            {data && <Collage products={rest} categories={data.categories} />}
          </div>
        </>
      )}
    </>
  );
}
