import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";

const chip =
  "rounded-full border px-4 py-1.5 text-sm transition-colors aria-[current=true]:border-foreground aria-[current=true]:bg-foreground aria-[current=true]:text-background";

const Products = () => {
  const [searchParams] = useSearchParams();
  const categoria = searchParams.get("categoria");

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("name, slug").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: products = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, categories(name, slug)")
        .eq("status", "available")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtered = categoria ? products.filter((p) => p.categories?.slug === categoria) : products;
  const current = categories.find((c) => c.slug === categoria);

  return (
    <>
      <Header />
      <main id="conteudo" className="container pb-24 pt-14 md:pt-20">
        <div className="grid grid-cols-12 gap-x-6 gap-y-6 border-b border-foreground/15 pb-10">
          <h1 className="col-span-12 font-display text-[clamp(3rem,8vw,7rem)] font-light leading-[0.92] tracking-[-0.03em] md:col-span-8">
            {current ? <em className="text-primary">{current.name}</em> : <>O acervo</>}
          </h1>
          <p className="col-span-12 self-end text-muted-foreground md:col-span-4 md:text-right">
            {isLoading ? "Contando as peças…" : `${filtered.length} ${filtered.length === 1 ? "peça disponível" : "peças disponíveis"}`}
          </p>
        </div>

        {categories.length > 0 && (
          <nav aria-label="Filtrar por categoria" className="-mx-5 overflow-x-auto px-5 py-6">
            <ul className="flex w-max gap-2">
              <li><Link to="/produtos" aria-current={!categoria} className={chip}>Tudo</Link></li>
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link to={`/produtos?categoria=${c.slug}`} aria-current={categoria === c.slug} className={chip}>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {isLoading ? (
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-12 md:gap-x-6 lg:grid-cols-4" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i}>
                <div className="aspect-[4/5] animate-pulse bg-muted" />
                <div className="mt-3 h-5 w-2/3 animate-pulse bg-muted" />
                <div className="mt-2 h-4 w-1/3 animate-pulse bg-muted" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="py-24 text-center">
            <p className="font-display text-3xl">Não deu pra carregar o acervo.</p>
            <button type="button" onClick={() => refetch()} className="btn-ink mt-8">Tentar de novo</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-display text-3xl">{categoria ? "Essa arara está vazia por enquanto." : "O acervo está vazio por enquanto."}</p>
            <p className="mt-3 text-muted-foreground">Peça nova entra toda semana.</p>
            {categoria && <Link to="/produtos" className="btn-ink mt-8">Ver todas as peças</Link>}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-12 md:gap-x-6 lg:grid-cols-4">
            {filtered.map((p) => (
              <ProductCard
                key={p.id}
                id={p.id}
                title={p.title}
                price={Number(p.price)}
                originalPrice={p.original_price ? Number(p.original_price) : null}
                image={p.images?.[0] || "/placeholder.svg"}
                condition={p.condition}
                category={p.categories?.name}
              />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
};

export default Products;
