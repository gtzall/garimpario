import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useCatalog } from "@/lib/api";
import { sizeBucket } from "@/lib/garimpo";
import { ProductCard, ProductCardSkeleton } from "@/components/ProductCard";
import { Seo } from "@/components/Seo";

const SIZES = ["P", "M", "G", "GG"];

export default function Catalog() {
  const { data, isLoading, isError, refetch } = useCatalog();
  const [params, setParams] = useSearchParams();
  const cat = params.get("categoria") ?? "";
  const size = params.get("tamanho") ?? "";
  const max = Number(params.get("ate")) || 0;
  const q = params.get("busca") ?? "";
  const sort = params.get("ordem") ?? "novas";
  const showSold = params.get("vendidas") === "1";

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const items = (data?.products ?? []).filter(
      (p) =>
        (!cat || p.categoryId === cat) &&
        (!size || sizeBucket(p.size) === size) &&
        (!max || p.price <= max * 100) &&
        (showSold || p.status === "available") &&
        (!term || `${p.title} ${p.brand} ${p.description}`.toLowerCase().includes(term)),
    );
    const by = {
      novas: (a: typeof items[0], b: typeof items[0]) => b.createdAt.localeCompare(a.createdAt),
      barato: (a: typeof items[0], b: typeof items[0]) => a.price - b.price,
      caro: (a: typeof items[0], b: typeof items[0]) => b.price - a.price,
    }[sort] ?? (() => 0);
    // sold pieces always sink to the end
    return items.sort((a, b) => Number(a.status === "sold") - Number(b.status === "sold") || by(a, b));
  }, [data, cat, size, max, q, sort, showSold]);

  const catName = data?.categories.find((c) => c.id === cat)?.name;
  const filtered = Boolean(cat || size || max || q);

  return (
    <div className="container pt-10">
      <Seo
        title={catName ? `${catName} na arara` : "Arara completa"}
        description="Todas as peças do brechó: roupa, acessório, livro e decoração de segunda mão, uma de cada, com estado e defeitos descritos."
        path={cat ? `/arara?categoria=${cat}` : "/arara"}
      />
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="display text-6xl md:text-8xl">{catName ?? "A arara inteira"}</h1>
        <p className="text-[15px] text-ink/70" aria-live="polite">
          {isLoading ? "Contando as peças..." : `${list.length} ${list.length === 1 ? "peça" : "peças"}`}
        </p>
      </div>

      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Categorias">
        {[{ id: "", name: "Tudo" }, ...(data?.categories ?? [])].map((c) => (
          <button
            key={c.id || "tudo"}
            onClick={() => set("categoria", c.id)}
            aria-pressed={cat === c.id}
            className={`min-h-11 rounded-[3px] border px-4 text-[15px] font-semibold transition-colors ${cat === c.id ? "border-ink bg-ink text-paper" : "border-ink/25 hover:border-ink"}`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-y border-ink/15 py-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end">
        <label className="col-span-2 md:col-span-1">
          <span className="label">Buscar</span>
          <input className="field" type="search" value={q} onChange={(e) => set("busca", e.target.value)} placeholder="couro, linho, Levi's..." />
        </label>
        <label>
          <span className="label">Tamanho</span>
          <select className="field" value={size} onChange={(e) => set("tamanho", e.target.value)}>
            <option value="">Qualquer</option>
            {SIZES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Até</span>
          <select className="field" value={max ? String(max) : ""} onChange={(e) => set("ate", e.target.value)}>
            <option value="">Qualquer preço</option>
            {[50, 100, 200, 500].map((v) => (
              <option key={v} value={v}>R$ {v}</option>
            ))}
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
        <label className="col-span-2 flex min-h-11 items-center gap-2 text-[15px] md:col-span-1">
          <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--ink))]" checked={showSold} onChange={(e) => set("vendidas", e.target.checked ? "1" : "")} />
          Mostrar vendidas
        </label>
      </div>

      {isError ? (
        <div className="mt-12 border border-stamp/40 bg-paper p-8">
          <p className="display text-3xl">A arara não abriu.</p>
          <p className="mt-2 text-ink/70">Pode ser a conexão. Tenta de novo em instantes.</p>
          <button className="btn-line mt-5" onClick={() => refetch()}>Tentar de novo</button>
        </div>
      ) : (
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 8 }, (_, i) => (
                <li key={i}>
                  <ProductCardSkeleton />
                </li>
              ))
            : list.map((p, i) => (
                <li key={p.id}>
                  <ProductCard product={p} eager={i < 4} />
                </li>
              ))}
        </ul>
      )}

      {!isLoading && !isError && list.length === 0 && (
        <div className="mt-4 bg-paper px-6 py-14 text-center">
          <p className="display text-4xl">Nada pendurado com esses filtros.</p>
          <p className="mx-auto mt-3 max-w-md text-ink/70">Brechó muda todo dia. Solta um filtro ou deixa a gente garimpar por você.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            {filtered && (
              <button className="btn-line" onClick={() => setParams({}, { replace: true })}>Limpar filtros</button>
            )}
            <Link to="/garimpo" className="btn-ink">Garimpo guiado</Link>
          </div>
        </div>
      )}
    </div>
  );
}
