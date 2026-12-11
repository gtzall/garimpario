import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { formatBRL, type Product } from "@shared/types";
import { useCatalog } from "@/lib/api";
import { ProductCard, ProductCardSkeleton } from "@/components/ProductCard";
import { Seo } from "@/components/Seo";
import { IconPlay } from "@/components/Icons";

const HangingTag = lazy(() => import("@/components/three/HangingTag"));

const EASE = [0.22, 1, 0.36, 1] as const;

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
      <div className="h-[22%] w-px bg-ink/70" />
      <div
        className="relative -mt-1 flex w-[min(62%,260px)] rotate-[4deg] flex-col items-center bg-kraft px-5 pb-8 pt-14 text-center shadow-[0_18px_30px_-18px_rgba(40,25,10,.5)]"
        style={{ clipPath: "polygon(22% 0, 78% 0, 100% 14%, 100% 100%, 0 100%, 0 14%)" }}
      >
        <span className="absolute top-5 h-4 w-4 rounded-full bg-linen ring-[3px] ring-[#a8824a]" />
        <span className="font-display text-lg font-extrabold">garimpário</span>
        <span className="mt-2 h-[2px] w-full bg-ink" />
        <span className="display mt-4 text-6xl">{price}</span>
        <span className="note mt-3 text-lg leading-tight">{title}</span>
      </div>
    </div>
  );
}

function Hero({ tagProduct }: { tagProduct?: Product }) {
  const reduce = useReducedMotion();
  const [webgl, setWebgl] = useState(false);
  useEffect(() => setWebgl(hasWebGL()), []);
  const price = tagProduct ? formatBRL(tagProduct.price).replace(",00", "") : "R$ 69";
  const title = tagProduct?.title ?? "Camisa de sarja vermelha";
  const tagText = useMemo(
    () => ({ price, title, detail: tagProduct ? [tagProduct.size !== "Único" ? `tam. ${tagProduct.size}` : "", "peça única"].filter(Boolean).join(", ") : "peça única" }),
    [price, title, tagProduct],
  );
  const words = ["Uma", "peça", "de", "cada."];

  return (
    <section className="container grid min-h-[calc(100dvh-6rem)] items-center gap-6 pb-10 pt-8 md:grid-cols-12 md:pt-0">
      <div className="md:col-span-7">
        <h1 className="display text-[clamp(4.2rem,13vw,11.5rem)]">
          {words.map((w, i) => (
            <span key={w} className="inline-block overflow-hidden pb-[0.06em] align-bottom">
              <motion.span
                className="inline-block pr-[0.18em]"
                initial={reduce ? false : { y: "105%" }}
                animate={{ y: 0 }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.08 * i }}
              >
                {w}
              </motion.span>
            </span>
          ))}
          <motion.span
            className="note mt-2 block text-[0.42em] font-normal leading-none tracking-normal"
            style={{ fontVariationSettings: "normal" }}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.5 }}
          >
            Quando sai, saiu.
          </motion.span>
        </h1>
        <p className="mt-8 max-w-[34rem] text-[17px] leading-relaxed text-ink/80">
          Brechó online de roupa, acessório, livro e coisa de casa. Cada peça é fotografada do jeito que está, com o defeito anotado na descrição, e vai embora quando alguém leva.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link to="/arara" className="btn-ink">Ver a arara</Link>
          <Link to="/garimpo" className="btn-quiet">
            <IconPlay width={14} height={14} /> Garimpo guiado, em um minuto
          </Link>
        </div>
      </div>
      <div className="relative h-[420px] md:col-span-5 md:h-[min(78dvh,720px)]">
        {webgl && !reduce ? (
          <Suspense fallback={<FlatTag price={price} title={title} />}>
            <HangingTag text={tagText} />
          </Suspense>
        ) : (
          <FlatTag price={price} title={title} />
        )}
        {tagProduct && (
          <p className="absolute bottom-0 left-0 right-0 text-center text-[14px] text-ink/70">
            A etiqueta é de uma peça de verdade:{" "}
            <Link to={`/peca/${tagProduct.id}`} className="font-semibold text-ink underline underline-offset-4">
              {tagProduct.title}
            </Link>
          </p>
        )}
      </div>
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

  return (
    <section className="mt-10" aria-labelledby="mesa-titulo">
      <div className="container mb-6 flex flex-wrap items-end justify-between gap-4">
        <h2 id="mesa-titulo" className="display max-w-[14ch] text-5xl md:text-7xl">Tudo nessa mesa tá à venda.</h2>
        <p className="max-w-sm text-[15px] text-ink/75">Passe o mouse ou toque nos pontos. Cada um leva pra peça, com preço e o estado dela.</p>
      </div>
      <div className="relative mx-auto max-w-[1600px]">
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
                  <span className="tag text-[14px]">
                    {formatBRL(p.price)}
                    <span className="ml-2 font-medium">{p.title}</span>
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

function Strip({ products, loading }: { products: Product[]; loading: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["6%", "-38%"]);
  return (
    <section ref={ref} className="relative mt-28 overflow-hidden py-10" aria-labelledby="arara-titulo">
      <h2 id="arara-titulo" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none text-center">
        <span className="display block text-[34vw] leading-none text-transparent [-webkit-text-stroke:2px_hsl(var(--ink)/0.45)]">arara</span>
        <span className="sr-only">Destaques da arara</span>
      </h2>
      <motion.ul style={{ x }} className="relative flex w-max gap-5 px-5 md:gap-8 md:px-12">
        {loading
          ? Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="w-[62vw] max-w-[300px] sm:w-[260px]">
                <ProductCardSkeleton />
              </li>
            ))
          : products.map((p, i) => (
              <li key={p.id} className={`w-[62vw] max-w-[300px] sm:w-[260px] ${i % 2 ? "md:mt-16" : ""}`}>
                <ProductCard product={p} />
              </li>
            ))}
      </motion.ul>
      <div className="container relative mt-10 flex justify-end">
        <Link to="/arara" className="btn-line">Ver a arara inteira</Link>
      </div>
    </section>
  );
}

function Drawers({ products, categories }: { products: Product[]; categories: { id: string; name: string }[] }) {
  const tints = ["bg-kraft", "bg-mustard", "bg-paper", "bg-[hsl(14_40%_62%)]"];
  return (
    <section className="container mt-28" aria-labelledby="gavetas-titulo">
      <h2 id="gavetas-titulo" className="display text-5xl md:text-7xl">Abra uma gaveta.</h2>
      <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-14 md:grid-cols-4 md:gap-x-6">
        {categories.map((c, i) => {
          const items = products.filter((p) => p.categoryId === c.id);
          const available = items.filter((p) => p.status === "available").length;
          return (
            <li key={c.id}>
              <Link to={`/arara?categoria=${c.id}`} className="group relative block aspect-[4/5] overflow-hidden">
                {/* papers peeking out of the folder */}
                {items.slice(0, 3).map((p, j) => (
                  <span key={p.id} className="absolute left-[12%] top-6 w-[62%]" style={{ transform: `rotate(${(j - 1) * 6}deg) translateX(${j * 14}%)` }}>
                    <img
                      src={p.images[0]}
                      alt=""
                      loading="lazy"
                      className="aspect-[4/5] w-full object-cover shadow-md transition-transform duration-500 ease-out group-hover:-translate-y-6"
                      style={{ transitionDelay: `${j * 40}ms` }}
                    />
                  </span>
                ))}
                <div className={`absolute inset-x-0 bottom-0 h-[52%] ${tints[i % tints.length]} px-4 pb-5 pt-6 shadow-[0_-6px_14px_-8px_rgba(40,25,10,.35)]`}>
                  <span className={`absolute -top-6 left-0 h-6 w-[55%] ${tints[i % tints.length]}`} style={{ clipPath: "polygon(0 0, 85% 0, 100% 100%, 0 100%)" }} />
                  <span className="display block text-3xl md:text-4xl">{c.name}</span>
                  <span className="mt-1 block text-[14px] text-ink/75">
                    {available === 0 ? "Vazia por enquanto" : `${available} ${available === 1 ? "peça disponível" : "peças disponíveis"}`}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function GarimpoTeaser() {
  const reduce = useReducedMotion();
  const lines = ["Roupa.", "Tamanho M.", "Até R$ 100.", "Anos 70."];
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % lines.length), 1600);
    return () => clearInterval(t);
  }, [reduce, lines.length]);
  return (
    <section className="mt-28 bg-bottle text-linen" aria-labelledby="garimpo-titulo">
      <div className="container grid items-center gap-10 py-20 md:grid-cols-2 md:py-28">
        <div>
          <h2 id="garimpo-titulo" className="display text-5xl md:text-7xl">Não sabe o que procura? A gente garimpa junto.</h2>
          <p className="mt-6 max-w-md text-[17px] text-linen/80">
            Quatro perguntas, menos de um minuto. No fim abre uma arara montada só com o que serve em você e cabe no bolso.
          </p>
          <Link to="/garimpo" className="btn mt-8 bg-linen text-ink hover:bg-mustard">
            <IconPlay width={16} height={16} /> Dar o play
          </Link>
        </div>
        <div className="relative aspect-video overflow-hidden bg-ink" aria-hidden>
          <div className="absolute inset-0 flex items-center justify-center">
            <motion.span
              key={i}
              className="display text-[clamp(2.5rem,6vw,5rem)] text-mustard"
              initial={reduce ? false : { y: 30, opacity: 0, fontVariationSettings: '"wdth" 150' }}
              animate={{ y: 0, opacity: 1, fontVariationSettings: '"wdth" 62' }}
              transition={{ duration: 0.7, ease: EASE }}
            >
              {lines[i]}
            </motion.span>
          </div>
          <div className="absolute inset-x-5 bottom-5 flex items-center gap-3 text-[13px] text-linen/70">
            <span>0:{String(8 + i * 9).padStart(2, "0")}</span>
            <span className="relative h-[3px] flex-1 bg-linen/20">
              <span className="absolute inset-y-0 left-0 bg-mustard transition-[width] duration-700 ease-out" style={{ width: `${((i + 1) / lines.length) * 100}%` }} />
            </span>
            <span>0:45</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Honest() {
  const items = [
    { t: "Uma de cada", d: "Não tem estoque nem grade de tamanho. Se a peça tá na arara, é porque ainda ninguém levou." },
    { t: "Defeito anotado", d: "Fio puxado, lasca na borda, dedicatória a lápis: vai escrito na descrição, antes de você pagar." },
    { t: "PIX direto", d: "Você fecha o pedido, paga pelo QR code e a gente confere no banco. Sem cartão guardado, sem intermediário." },
  ];
  return (
    <section className="container mt-28 grid gap-10 border-t border-ink/15 pt-12 md:grid-cols-3" aria-label="Como a loja funciona">
      {items.map((it) => (
        <div key={it.t}>
          <h3 className="display text-3xl">{it.t}</h3>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-ink/75">{it.d}</p>
        </div>
      ))}
    </section>
  );
}

export default function Home() {
  const { data, isLoading, isError, refetch } = useCatalog();
  const products = data?.products ?? [];
  const featured = products.filter((p) => p.featured && p.status === "available");
  const strip = (featured.length >= 4 ? featured : products.filter((p) => p.status === "available")).slice(0, 8);

  return (
    <>
      <Seo title="Brechó online, uma peça de cada" description="Brechó online com roupa, acessório, livro e coisa de casa. Uma peça de cada, fotografada como é, com defeito anotado e pagamento por PIX." path="/" />
      <Hero tagProduct={featured[0]} />
      {isError ? (
        <div className="container mt-10 border border-stamp/40 bg-paper p-6">
          <p className="font-semibold">Não deu pra carregar a arara agora.</p>
          <button className="btn-line mt-4" onClick={() => refetch()}>Tentar de novo</button>
        </div>
      ) : (
        <>
          <Table products={products} />
          <Strip products={strip} loading={isLoading} />
          {data && <Drawers products={products} categories={data.categories} />}
        </>
      )}
      <GarimpoTeaser />
      <Honest />
    </>
  );
}
