import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { ShoppingBag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { conditionLabels } from "@/components/ProductCard";
import { useCart } from "@/hooks/useCart";
import { formatBRL } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

const ProductDetail = () => {
  const { id } = useParams();
  const { addItem } = useCart();
  const reduce = useReducedMotion();

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, categories(name, slug)")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <>
        <Header />
        <main id="conteudo" className="container grid gap-10 py-10 lg:grid-cols-12" aria-busy="true">
          <div className="aspect-[4/5] animate-pulse bg-muted lg:col-span-7" />
          <div className="space-y-4 lg:col-span-4 lg:col-start-9 lg:pt-10">
            <div className="h-12 w-3/4 animate-pulse bg-muted" />
            <div className="h-6 w-1/3 animate-pulse bg-muted" />
          </div>
        </main>
      </>
    );
  }

  if (!product) {
    return (
      <>
        <Header />
        <main id="conteudo" className="container py-32 text-center">
          <h1 className="font-display text-5xl font-light">Essa peça já foi embora.</h1>
          <p className="mt-4 text-muted-foreground">Alguém levou antes, ou o link está errado.</p>
          <Link to="/produtos" className="btn-ink mt-10">Voltar ao acervo</Link>
        </main>
        <Footer />
      </>
    );
  }

  const details = [
    ["Estado", conditionLabels[product.condition] ?? product.condition],
    ["Tamanho", product.size],
    ["Marca", product.brand],
    ["Cor", product.color],
  ].filter(([, v]) => v);

  const images: string[] = product.images?.length ? product.images : ["/placeholder.svg"];

  return (
    <>
      <Header />
      <main id="conteudo" className="container pb-24 pt-8">
        <nav aria-label="Trilha" className="mb-8 text-sm text-muted-foreground">
          <Link to="/produtos" className="link-underline">Acervo</Link>
          {product.categories && (
            <>
              <span className="mx-2" aria-hidden="true">/</span>
              <Link to={`/produtos?categoria=${product.categories.slug}`} className="link-underline">{product.categories.name}</Link>
            </>
          )}
        </nav>

        <div className="grid gap-x-6 gap-y-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {images.map((src, i) => (
              <motion.div
                key={src + i}
                className="aspect-[4/5] overflow-hidden bg-muted"
                initial={reduce || i > 0 ? false : { clipPath: "inset(0 0 100% 0)" }}
                animate={{ clipPath: "inset(0 0 0% 0)" }}
                transition={{ duration: 1.1, ease }}
              >
                <img src={src} alt={i === 0 ? product.title : `${product.title}, foto ${i + 1}`} className="h-full w-full object-cover" loading={i === 0 ? "eager" : "lazy"} />
              </motion.div>
            ))}
          </div>

          <motion.div
            className="lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9 lg:self-start"
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease }}
          >
            <h1 className="font-display text-[clamp(2.4rem,4.5vw,3.75rem)] font-light leading-[1] tracking-[-0.025em]">
              {product.title}
            </h1>

            <div className="mt-6 flex items-center gap-4">
              <span className="price-tag text-xl">{formatBRL(product.price)}</span>
              {product.original_price && (
                <s className="tabular-nums text-muted-foreground">
                  <span className="sr-only">Preço original </span>{formatBRL(product.original_price)}
                </s>
              )}
            </div>

            {product.description && (
              <p className="mt-8 max-w-[52ch] leading-relaxed text-muted-foreground">{product.description}</p>
            )}

            <dl className="mt-8 divide-y divide-foreground/10 border-y border-foreground/10">
              {details.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 py-3 text-sm">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>

            <button
              type="button"
              onClick={() =>
                addItem({
                  id: product.id,
                  title: product.title,
                  price: Number(product.price),
                  image: images[0],
                })
              }
              className="btn-ink mt-8 w-full py-4"
            >
              <ShoppingBag size={18} aria-hidden="true" />
              Pôr na sacola
            </button>
            <p className="mt-3 text-center text-sm text-muted-foreground">Só existe uma. Quem fechar o pedido primeiro leva.</p>
          </motion.div>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default ProductDetail;
