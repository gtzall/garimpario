import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const fallback = [
  { name: "Roupas", slug: "roupas" },
  { name: "Acessórios", slug: "acessorios" },
  { name: "Livros", slug: "livros" },
  { name: "Decoração", slug: "decoracao" },
];

const CategorySection = () => {
  // Atualização em tempo real vem do RealtimeProvider
  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("name, slug").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const list = categories?.length ? categories : fallback;

  return (
    <section aria-labelledby="cat-title" className="container py-24 md:py-36">
      <div className="grid grid-cols-12 gap-x-6 gap-y-10">
        <div className="col-span-12 md:col-span-4">
          <h2 id="cat-title" className="font-display text-4xl leading-[1.05] tracking-tight md:text-5xl">
            O que tem <em className="text-primary">na arara</em>
          </h2>
          <p className="mt-5 max-w-[30ch] text-muted-foreground">
            Separado do jeito que a gente arruma a loja. Toca numa seção e vê o que chegou.
          </p>
        </div>

        <ul className="col-span-12 border-t border-foreground/15 md:col-span-8">
          {list.map((cat) => (
            <li key={cat.slug} className="border-b border-foreground/15">
              <Link
                to={`/produtos?categoria=${cat.slug}`}
                className="group flex items-baseline justify-between gap-6 py-5 md:py-7"
              >
                <span className="font-display text-[clamp(2.2rem,5.5vw,4.25rem)] font-light leading-none tracking-[-0.02em] transition-[transform,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-3 group-hover:italic group-hover:text-primary">
                  {cat.name}
                </span>
                <span className="text-sm text-muted-foreground transition-colors group-hover:text-foreground">
                  Ver peças
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default CategorySection;
