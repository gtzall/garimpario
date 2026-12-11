import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import ProductCard from "./ProductCard";

const FeaturedProducts = () => {
  const { data: products } = useQuery({
    queryKey: ["featured-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, categories(name)")
        .eq("status", "available")
        .eq("featured", true)
        .limit(8);
      if (error) throw error;
      return data;
    },
  });

  // Sem destaques cadastrados no painel, a seção não aparece
  if (!products?.length) return null;

  return (
    <section aria-labelledby="destaques-title" className="bg-card py-24 md:py-36">
      <div className="container">
        <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
          <h2 id="destaques-title" className="max-w-[14ch] font-display text-4xl leading-[1.05] tracking-tight md:text-6xl">
            Achados <em className="text-primary">da semana</em>
          </h2>
          <Link to="/produtos" className="link-underline text-sm">
            Ver o acervo inteiro
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:gap-x-6 lg:grid-cols-4 [&>*:nth-child(even)]:mt-12 lg:[&>*:nth-child(even)]:mt-20">
          {products.map((p) => (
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
      </div>
    </section>
  );
};

export default FeaturedProducts;
