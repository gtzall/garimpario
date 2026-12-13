import { Link } from "react-router-dom";
import { useCatalog } from "@/lib/api";
import { useRef } from "react";
import { useFavorites } from "@/lib/favorites";
import { useRailFlip } from "@/lib/railFlip";
import { LINES } from "@/lib/traca";
import { useTracaLine } from "@/lib/tracaStore";
import { ProductCard, ProductCardSkeleton } from "@/components/ProductCard";
import { Seo } from "@/components/Seo";

export default function Favorites() {
  const ids = useFavorites();
  const { data, isLoading, isError, refetch } = useCatalog();
  // newest favourite first; pieces the shop deleted simply drop out
  const pieces = ids.flatMap((id) => data?.products.find((p) => p.id === id) ?? []);
  const empty = Boolean(data) && pieces.length === 0;
  const rail = useRef<HTMLUListElement>(null);
  useRailFlip(rail, pieces.map((p) => p.id).join());
  useTracaLine(empty ? LINES.favoritesEmpty : null, Boolean(data));

  return (
    <div className="container pt-10 md:pt-14">
      <Seo title="Favoritas" description="As peças que você marcou no Garimpário." path="/favoritas" noindex />
      <h1 className="display text-[clamp(3.4rem,14vw,10rem)]">Favoritas</h1>
      {isError ? (
        <div className="panel mt-16 max-w-xl p-8">
          <p className="text-lg font-semibold">Não deu pra carregar as peças.</p>
          <button className="btn-ink mt-4" onClick={() => refetch()}>Tentar de novo</button>
        </div>
      ) : empty ? (
        <div className="pt-24">
          <div data-perch="0.14" className="panel max-w-2xl px-6 py-9 md:px-10 md:py-12">
            <p className="display text-[2.4rem] md:text-5xl">Nenhuma ainda.</p>
            <p className="mt-4 max-w-md text-[17px]">As favoritas ficam guardadas neste navegador, sem precisar de conta.</p>
            <Link to="/arara" className="btn-ink mt-6">Ver a arara</Link>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-5 max-w-lg text-[17px]">Guardadas neste navegador. Favoritar não reserva, e peça única some rápido.</p>
          <div data-perch="0.93" className="mt-12" aria-hidden />
          <ul ref={rail} className="railed relative grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
            {isLoading ? ids.slice(0, 8).map((id) => <li key={id} data-key={`vazio-${id}`}><ProductCardSkeleton /></li>) : pieces.map((p) => <li key={p.id} data-key={p.id}><ProductCard product={p} /></li>)}
          </ul>
        </>
      )}
    </div>
  );
}
