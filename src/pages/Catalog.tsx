import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { CONDITION_LABEL, type Condition } from "@shared/types";
import { PAGES } from "@shared/pages";
import { useCatalog } from "@/lib/api";
import { SIZES, ceilingsFor, filterProducts, sizeBucket, spell, type Filters } from "@/lib/filter";
import { useHeldHeight, useRailFlip } from "@/lib/railFlip";
import { noResultsLine } from "@/lib/filo";
import { tellFilo, useFiloLine } from "@/lib/filoStore";
import { ProductCard, ProductCardSkeleton } from "@/components/ProductCard";
import { flatTop } from "@/filo/draw";
import { Seo } from "@/components/Seo";
import { IconClose } from "@/components/Icons";

/** Plastic size divider hooked on the rail, the kind shops slide between the clothes. */
function SizeRing({ size, on, count, onClick }: { size: string; on: boolean; count: number | null; onClick: () => void }) {
  const none = count === 0 && !on;
  return (
    <button type="button" aria-pressed={on} aria-label={`Tamanho ${size}${count === null ? "" : `, ${pieces(count)}`}`} disabled={none} onClick={onClick} className="group relative -mt-[9px] h-[80px] w-[64px] shrink-0 md:h-[84px] md:w-[70px]">
      <svg viewBox="0 0 66 78" className={`h-full w-full overflow-visible transition-transform duration-150 ease-out ${on ? "translate-y-1.5" : none ? "" : "group-hover:translate-y-1"}`} aria-hidden>
        <path d="M33 12A33 33 0 1 0 33.1 12M33 12m-7 -4a8 8 0 0 1 16 0" fill={on ? "rgb(var(--night))" : none ? "rgb(var(--ground))" : "rgb(var(--panel))"} stroke="rgb(var(--ring, var(--night)))" strokeWidth="3" strokeDasharray={none ? "5 5" : undefined} />
        <text x="33" y={count === null ? 54 : 47} textAnchor="middle" fontFamily="Caprasimo" fontSize="24" fill={on ? "rgb(var(--tangerine))" : none ? "rgb(var(--ink))" : "rgb(var(--night))"}>{size}</text>
        {count !== null && <text x="33" y="65" textAnchor="middle" fontFamily="Literata Variable" fontWeight="600" fontSize="15.5" fill={on ? "rgb(255 226 200)" : none ? "rgb(var(--ink))" : "rgb(var(--night))"}>{count}</text>}
      </svg>
    </button>
  );
}

/** A price limit is a price tag: turn it over and the rail keeps only what costs that or less. */
function PriceLimit({ max, on, count, onClick }: { max: number; on: boolean; count: number; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={`Até R$ ${max}, ${pieces(count)}`} disabled={count === 0 && !on} onClick={onClick} className="group flex min-h-12 shrink-0 items-center transition-transform duration-150 ease-out active:scale-[0.96] disabled:opacity-55">
      <span className={`flutter tag text-[17px] ${on ? "tag-night" : ""}`}>até R$ {max}<span className="ml-2.5 border-l-2 border-dashed border-current pl-2 font-body text-[15px] font-semibold">{count}</span></span>
    </button>
  );
}

const pieces = (n: number) => `${n} ${n === 1 ? "peça" : "peças"}`;

/** What Filó throws out while she looks behind the edge: up, over, and down behind it again. */
function FlyingOut() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full h-24 overflow-hidden" aria-hidden>
      {(["tee", "polo", "blouse"] as const).map((top, i) => (
        <svg key={top} viewBox="-60 0 120 104" className="flung absolute left-[14%] top-full h-12 w-14" style={{ "--far": `${90 + i * 75}px`, animationDelay: `${500 + i * 240}ms` } as CSSProperties} dangerouslySetInnerHTML={{ __html: flatTop(top) }} />
      ))}
    </div>
  );
}

export default function Catalog() {
  const { data, isLoading, isError, refetch } = useCatalog();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const search = useRef<HTMLInputElement>(null);
  const [more, setMore] = useState(false);
  const category = params.get("categoria") ?? "";
  const size = params.get("tamanho") ?? "";
  const condition = params.get("estado") ?? "";
  const max = Number(params.get("ate")) || 0;
  const query = params.get("busca") ?? "";
  const sort = params.get("ordem") ?? "novas";
  const showSold = params.get("vendidas") === "1";

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (location.hash === "#buscar") search.current?.focus();
  }, [location]);

  const products = useMemo(() => data?.products ?? [], [data]);
  // a typing error never empties the rail when a listing has a word that close
  const read = useMemo(() => spell(query, products), [query, products]);
  const filters = useMemo<Filters>(() => ({ category, size, condition, max, query: read, sort, showSold }), [category, size, condition, max, read, sort, showSold]);
  const list = useMemo(() => filterProducts(products, filters), [products, filters]);
  /** what the rail would hold if this one filter changed */
  const count = (change: Partial<Filters>) => filterProducts(products, { ...filters, ...change }).length;
  const ceilings = useMemo(() => ceilingsFor(filterProducts(products, { category, size: "", condition: "", max: 0, query: "", sort: "", showSold: false }), max), [products, category, max]);
  const name = data?.categories.find((c) => c.id === category)?.name;

  // what is narrowing the rail right now, so each one can be lifted alone
  const active: Active[] = [
    query && { key: "busca", label: `"${query}"`, said: "a busca", without: { query: "" } },
    size && { key: "tamanho", label: `Tamanho ${size}`, said: "o tamanho", without: { size: "" } },
    condition && { key: "estado", label: CONDITION_LABEL[condition as Condition] ?? condition, said: "o estado", without: { condition: "" } },
    max > 0 && { key: "ate", label: `Até R$ ${max}`, said: "o limite de preço", without: { max: 0 } },
  ].filter((f) => f !== false && f !== "");
  // rings only where something is sold by size
  const sized = !category || Boolean(size) || products.some((p) => p.categoryId === category && sizeBucket(p.size));
  const hiddenOn = Number(Boolean(condition)) + Number(showSold) + Number(sort !== "novas");
  const empty = Boolean(data) && list.length === 0;
  const clear = () => setParams(category ? { categoria: category } : {}, { replace: true });

  useFiloLine(null, Boolean(data));
  const sadLine = empty ? noResultsLine(active.map((a) => a.said)) : null;
  useEffect(() => {
    if (!sadLine) return tellFilo({ type: "results" });
    // wait for the typing to pause
    const t = setTimeout(() => tellFilo({ type: "noResults", line: sadLine }), 700);
    return () => clearTimeout(t);
  }, [sadLine]);

  // on a phone the names run off the side: the one in use is brought into sight
  const shelf = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = shelf.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on && shelf.current) shelf.current.scrollLeft = on.offsetLeft - (shelf.current.clientWidth - on.offsetWidth) / 2;
  }, [category, data]);

  const rail = useRef<HTMLUListElement>(null);
  const keys = list.map((p) => p.id).join();
  useRailFlip(rail, keys);
  const results = useRef<HTMLDivElement>(null);
  useHeldHeight(results, keys);

  const items = list.map((p, i) => <li key={p.id} data-key={p.id}><ProductCard product={p} eager={i < 4} /></li>);
  if (active.length === 0 && !category && items.length > 6)
    items.splice(5, 0, (
      <li key="nota" data-key="nota">
        <div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mx-auto block h-16 w-2/3 md:h-24" fill="none" stroke="rgb(var(--ink))" strokeWidth="2" aria-hidden>
            <path d="M50 4L4 100M50 4L96 100" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="panel -mt-2 rotate-[-1.5deg] px-5 py-6 outline-dashed outline-1 -outline-offset-8 outline-ink/50">
            <p className="display text-[28px] md:text-[34px]">Coração guarda.</p>
            <p className="mt-2 text-[16px] leading-snug">Favorita fica neste navegador, sem conta. Mas não reserva: a peça continua na arara pra todo mundo.</p>
          </div>
        </div>
      </li>
    ));

  return (
    <div>
      <Seo
        {...PAGES["/arara"]}
        {...(name ? { title: `${name} na arara` } : {})}
        path={category ? `/arara?categoria=${category}` : "/arara"}
      />
      <div className="container flex flex-wrap items-end gap-x-5 pt-7 md:gap-x-8 md:pt-12">
        <h1 className="display pb-5 text-[clamp(3.4rem,16vw,11rem)] leading-[0.8]">{name ?? "Arara"}</h1>
        <p className="pb-5 pr-16 text-[18px] font-semibold md:pb-6 md:pr-40 md:text-[21px]" aria-live="polite">{isLoading ? <><span className="sr-only">Contando</span><span className="invisible" aria-hidden>{pieces(14)}</span></> : isError ? "" : pieces(list.length)}</p>
      </div>

      {/* the rail carries the size dividers */}
      <div data-perch="0.97" className="rail h-3" aria-hidden />
      <div className="container max-md:max-w-none max-md:px-0 md:flex md:items-center md:gap-6 lg:gap-12">
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${sized ? "grid-rows-[1fr]" : "grid-rows-[0fr] md:hidden"}`} {...(sized ? {} : { inert: "" })}>
        <div className={`min-h-0 ${sized ? "" : "overflow-hidden"}`}>
          <div className="flex items-start gap-3 px-5 md:gap-4 md:px-0" role="group" aria-label="Tamanho da roupa">
            {SIZES.map((s) => <SizeRing key={s} size={s} on={size === s} count={data ? count({ size: s }) : null} onClick={() => set("tamanho", size === s ? "" : s)} />)}
          </div>
        </div>
      </div>
      {/* its height is kept while the prices are on their way */}
      <div className={`mt-3 ${data && !ceilings.length ? "" : "min-h-12"} overflow-x-auto [scrollbar-width:none] md:mt-2 [&::-webkit-scrollbar]:hidden`}>
        <div className="flex w-max gap-3 px-5 md:px-0" role="group" aria-label="Limite de preço">
          {ceilings.map((v) => <PriceLimit key={v} max={v} on={max === v} count={count({ max: v })} onClick={() => set("ate", max === v ? "" : String(v))} />)}
        </div>
      </div>
      </div>

      <div className="container mt-4 flex-wrap md:mt-5 md:flex md:items-end md:gap-x-8 md:gap-y-4">
        <div className="flex items-end gap-3">
        <label className="block min-w-0 flex-1 md:w-[20rem]">
          <span className="label max-md:sr-only">Buscar</span>
          <input ref={search} id="buscar" className="field text-[18px]" type="search" value={query} onChange={(e) => set("busca", e.target.value)} placeholder="couro, linho" enterKeyHint="search" />
        </label>
        <button type="button" className="btn-line shrink-0 px-4 md:hidden" aria-expanded={more} aria-controls="mais-filtros" onClick={() => setMore(!more)}>
          Estado e ordem{hiddenOn ? ` (${hiddenOn})` : ""}
        </button>
        </div>
        <div id="mais-filtros" className={`mt-3 grid-cols-2 gap-3 md:mt-0 md:flex md:items-end md:gap-4 ${more ? "grid" : "hidden"}`}>
        <label>
          <span className="label">Estado</span>
          <select className="field" value={condition} onChange={(e) => set("estado", e.target.value)}>
            <option value="">Qualquer um</option>
            {Object.entries(CONDITION_LABEL).map(([k, v]) => {
              const n = count({ condition: k });
              return <option key={k} value={k} disabled={n === 0 && condition !== k}>{v} ({n})</option>;
            })}
          </select>
        </label>
        <label>
          <span className="label">Ordem</span>
          <select className="field" value={sort} onChange={(e) => set("ordem", e.target.value === "novas" ? "" : e.target.value)}>
            <option value="novas">Chegou agora</option>
            <option value="barato">Menor preço</option>
            <option value="caro">Maior preço</option>
          </select>
        </label>
        <label className="col-span-2 flex min-h-12 items-center gap-2.5 self-end text-[16px] font-semibold">
          <input type="checkbox" className="h-6 w-6 shrink-0 accent-[rgb(var(--night))]" checked={showSold} onChange={(e) => set("vendidas", e.target.checked ? "1" : "")} />
          Mostrar vendidas
        </label>
        </div>
        <div ref={shelf} className="relative -mx-5 mt-2 flex gap-x-5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:mt-0 md:px-0 md:flex-wrap md:basis-full [&::-webkit-scrollbar]:hidden" role="group" aria-label="Categorias">
          {[{ id: "", name: "Tudo" }, ...(data?.categories ?? [])].map((c) => (
            <button
              key={c.id || "tudo"}
              onClick={() => set("categoria", c.id)}
              aria-pressed={category === c.id}
              className={`min-h-12 shrink-0 text-[18px] font-semibold underline-offset-[7px] decoration-[3px] ${category === c.id ? "underline" : "text-ink/85 hover:underline"}`}
            >
              {c.name}
              {data && <span className="ml-1.5 inline-block text-[15px] font-normal">{count({ category: c.id })}</span>}
            </button>
          ))}
        </div>
      </div>
      {read !== query && !empty && <p className="container mt-5 text-[17px]">Nenhuma peça tem "{query}" escrito. Estas têm <strong>{read}</strong>.</p>}
      {/* sizes, prices and words show by themselves that they are on; the state is folded away on a phone */}
      {condition && !empty && !more && <p className="container mt-4 md:hidden"><LiftFilter label={CONDITION_LABEL[condition as Condition] ?? condition} onClick={() => set("estado", "")} /></p>}

      <div ref={results} className="container [overflow-anchor:none]">
        {isError ? (
          <div className="panel mt-16 max-w-xl p-8">
            <p className="display text-4xl">A arara não abriu.</p>
            <p className="mt-3">Pode ser a conexão. Tente de novo em instantes.</p>
            <button className="btn-ink mt-5" onClick={() => refetch()}>Tentar de novo</button>
          </div>
        ) : empty ? (
          <div className="pt-24">
            <div data-perch="0.14" data-perch-first className="panel relative max-w-2xl px-6 py-9 md:px-10 md:py-12">
              <FlyingOut />
              <p className="display text-[2.6rem] md:text-6xl">Nada pendurado assim.</p>
              <p className="mt-4 max-w-md text-[17px]">{active.length ? "Tire um filtro e veja o que aparece:" : "Essa gaveta está vazia agora."}</p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {active.map((a) => <LiftFilter key={a.key} label={a.label} back={count(a.without)} onClick={() => set(a.key, "")} />)}
                <button className="btn-quiet ml-1" onClick={active.length ? clear : () => setParams({}, { replace: true })}>{active.length > 1 ? "Tirar todos" : "Ver a arara inteira"}</button>
              </div>
            </div>
          </div>
        ) : (
          <ul ref={rail} className="railed relative mt-7 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-8 md:gap-y-14 xl:grid-cols-4">
            {isLoading ? Array.from({ length: 8 }, (_, i) => <li key={i} data-key={`vazio-${i}`}><ProductCardSkeleton /></li>) : items}
          </ul>
        )}
      </div>
    </div>
  );
}

interface Active {
  key: string;
  label: string;
  said: string;
  without: Partial<Filters>;
}

/** `back` is how many pieces return with this filter gone. */
function LiftFilter({ label, back, onClick }: { label: string; back?: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Tirar filtro ${label}${back === undefined ? "" : `, ${back ? `voltam ${pieces(back)}` : "continua sem peças"}`}`} className="night inline-flex min-h-11 items-center gap-2 rounded-[6px] px-3.5 text-[16px] font-semibold">
      {label}
      {back !== undefined && <span className="font-normal">{back ? `volta${back === 1 ? "" : "m"} ${back}` : "não basta"}</span>}
      <IconClose width={16} height={16} strokeWidth={2.4} />
    </button>
  );
}
