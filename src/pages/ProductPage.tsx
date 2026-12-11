import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { CONDITION_LABEL, VIBE_LABEL, formatBRL } from "@shared/types";
import { useCart, useCartMutations, useCatalog, useMe } from "@/lib/api";
import { PriceTag, ProductCard } from "@/components/ProductCard";
import { Seo } from "@/components/Seo";
import NotFound from "./NotFound";

export default function ProductPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useCatalog();
  const me = useMe();
  const cart = useCart(Boolean(me.data?.user));
  const { add } = useCartMutations();
  const [shown, setShown] = useState(0);

  if (isLoading)
    return (
      <div className="container grid gap-10 pt-10 md:grid-cols-2" aria-busy="true">
        <div className="skeleton aspect-[4/5]" />
        <div>
          <div className="skeleton h-16 w-4/5" />
          <div className="skeleton mt-6 h-8 w-32" />
          <div className="skeleton mt-8 h-24 w-full" />
        </div>
      </div>
    );
  if (isError)
    return (
      <div className="container pt-16">
        <p className="display text-4xl">Não deu pra carregar essa peça.</p>
        <button className="btn-line mt-5" onClick={() => refetch()}>Tentar de novo</button>
      </div>
    );

  const product = data?.products.find((p) => p.id === id);
  if (!product) return <NotFound />;

  const sold = product.status === "sold";
  const inCart = cart.data?.items.some((i) => i.product.id === product.id);
  const category = data?.categories.find((c) => c.id === product.categoryId);
  const related = (data?.products ?? []).filter((p) => p.id !== product.id && p.categoryId === product.categoryId && p.status === "available").slice(0, 4);
  const image = product.images[shown] ?? product.images[0];

  const onAdd = () => {
    if (!me.data?.user) {
      navigate(`/entrar?volta=${encodeURIComponent(`/peca/${product.id}`)}`);
      return;
    }
    add.mutate(product.id, {
      onSuccess: () => toast.success("Tá na sacola.", { description: "Peça única: ela segue disponível pra outras pessoas até você fechar o pedido.", action: { label: "Ver sacola", onClick: () => navigate("/sacola") } }),
      onError: (e) => toast.error(e.message),
    });
  };

  return (
    <article className="container pt-8">
      <Seo
        title={product.title}
        description={`${product.title}. ${CONDITION_LABEL[product.condition]}${product.size && product.size !== "Único" ? `, tamanho ${product.size}` : ""}. ${formatBRL(product.price)} no Garimpário.`}
        path={`/peca/${product.id}`}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          description: product.description,
          brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
          image: product.images.filter((u) => u.startsWith("/")).map((u) => `https://brecho-brown.vercel.app${u}`),
          itemCondition: product.condition === "nova" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
          offers: {
            "@type": "Offer",
            priceCurrency: "BRL",
            price: (product.price / 100).toFixed(2),
            availability: sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
          },
        }}
      />
      <nav aria-label="Caminho" className="text-[14px] text-ink/70">
        <Link to="/arara" className="hover:underline">Arara</Link>
        {category && (
          <>
            {" / "}
            <Link to={`/arara?categoria=${category.id}`} className="hover:underline">{category.name}</Link>
          </>
        )}
      </nav>

      <div className="mt-6 grid gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <div className="relative aspect-[4/5] overflow-hidden bg-paper">
            {image ? <img src={image} alt={shown === 0 ? product.title : `${product.title}, foto ${shown + 1}`} className="h-full w-full object-cover" /> : <p className="note p-10 text-xl text-ink/50">Sem foto ainda</p>}
            {sold && (
              <div className="absolute inset-0 flex items-center justify-center bg-linen/30">
                <span className="stamp text-5xl">vendida</span>
              </div>
            )}
          </div>
          {product.images.length > 1 && (
            <ul className="mt-3 flex gap-3" aria-label="Fotos">
              {product.images.map((src, i) => (
                <li key={src + i}>
                  <button
                    onClick={() => setShown(i)}
                    aria-label={`Ver foto ${i + 1}`}
                    aria-current={shown === i}
                    className={`block h-20 w-16 overflow-hidden border-2 ${shown === i ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"}`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="md:col-span-5 md:pt-4">
          {product.test && <p className="note mb-3 text-lg text-stamp">Peça de teste, da loja de demonstração.</p>}
          <h1 className="display text-5xl md:text-6xl">{product.title}</h1>
          <div className="mt-6">
            <PriceTag price={product.price} original={product.originalPrice} className="text-xl" />
          </div>
          {product.originalPrice ? <p className="mt-2 text-[14px] text-ink/65">O valor riscado é quanto uma peça parecida custa nova, uma estimativa nossa.</p> : null}

          <dl className="mt-8 grid grid-cols-2 gap-y-4 border-y border-ink/15 py-5 text-[15px]">
            <dt className="text-ink/65">Estado</dt>
            <dd className="font-semibold">{CONDITION_LABEL[product.condition]}</dd>
            {product.size && (
              <>
                <dt className="text-ink/65">Tamanho</dt>
                <dd className="font-semibold">{product.size}</dd>
              </>
            )}
            {product.brand && (
              <>
                <dt className="text-ink/65">Marca</dt>
                <dd className="font-semibold">{product.brand}</dd>
              </>
            )}
            {product.vibe && (
              <>
                <dt className="text-ink/65">Vibe</dt>
                <dd className="font-semibold">{VIBE_LABEL[product.vibe]}</dd>
              </>
            )}
          </dl>

          {product.description && <p className="mt-6 whitespace-pre-line text-[16px] leading-relaxed text-ink/85">{product.description}</p>}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            {sold ? (
              <p className="text-[15px] font-semibold">Essa já foi. Mas a arara tem outras.</p>
            ) : inCart ? (
              <Link to="/sacola" className="btn-ink">Já tá na sacola, fechar pedido</Link>
            ) : (
              <button className="btn-ink" onClick={onAdd} disabled={add.isPending}>
                {add.isPending ? "Colocando..." : "Pôr na sacola"}
              </button>
            )}
          </div>
          <p className="mt-4 text-[14px] text-ink/65">Pagamento por PIX. Envio combinado depois da confirmação.</p>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-24" aria-labelledby="mais">
          <h2 id="mais" className="display text-4xl md:text-5xl">Na mesma gaveta</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {related.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
