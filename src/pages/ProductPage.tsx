import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { CONDITION_LABEL, formatBRL, type Product } from "@shared/types";
import { ORIGIN, pieceSeo } from "@shared/pages";
import { useCart, useCartMutations, useCatalog } from "@/lib/api";
import { cutFor } from "@/lib/cutouts";
import { dropInBag } from "@/lib/fold";
import { sizeBucket } from "@/lib/filter";
import { flawsOf, marksFor } from "@/lib/marks";
import { LINES, productLine, topOf } from "@/lib/filo";
import { tellFilo, filoCarries, useFiloLine } from "@/lib/filoStore";
import { useItemTint } from "@/lib/useItemTint";
import { Piece } from "@/components/Piece";
import { HangingTag } from "@/components/HangingTag";
import { InHand } from "@/components/InHand";
import { FavoriteButton, PriceTag, ProductCard, shortBRL } from "@/components/ProductCard";
import { TryOn } from "@/components/TryOn";
import { Seo } from "@/components/Seo";
import NotFound from "./NotFound";

export default function ProductPage() {
  const { id = "" } = useParams();
  const { data, isLoading, isError, refetch } = useCatalog();

  if (isLoading)
    return (
      <div className="container grid min-h-dvh content-start gap-10 pt-10 md:grid-cols-12" aria-busy="true">
        <div className="skeleton aspect-[4/5] max-h-[70dvh] md:col-span-7" />
        <div className="md:col-span-5">
          <div className="skeleton h-28 w-4/5" />
          <div className="skeleton mt-6 h-10 w-32" />
          <div className="skeleton mt-8 h-64 w-full" />
        </div>
      </div>
    );
  if (isError)
    return (
      <div className="container pt-16">
        <div className="panel max-w-xl p-8">
          <p className="display text-4xl">Essa peça não carregou.</p>
          <button className="btn-ink mt-5" onClick={() => refetch()}>Tentar de novo</button>
        </div>
      </div>
    );
  const product = data?.products.find((p) => p.id === id);
  if (!product) return <NotFound />;
  // keyed, so the chosen photo and the tint never leak from one piece to the next
  return <Details key={product.id} product={product} />;
}

/** Without a list nobody claims the piece is perfect: that is only said of the states that mean it. */
const noFlaw = (p: Product) => (p.condition === "nova" || p.condition === "otima" ? "Nenhum defeito anotado" : "O uso está na descrição");

/** A repair patch sewn on the page: what is wrong, in the words of the shop, and where it is. */
function Flaws({ product, onLook, className }: { product: Product; onLook: (text: string) => void; className: string }) {
  const flaws = flawsOf(product);
  const seen = new Set(marksFor(product).map((m) => m.text.toLowerCase()));
  return (
    <section aria-label="Defeitos" className={`patch ${className}`}>
      <p className="display text-[23px]">{flaws.length ? (flaws.length === 1 ? "O defeito" : "Os defeitos") : `${noFlaw(product)}.`}</p>
      {flaws.length > 0 && (
        <ul className="mt-1.5">
          {flaws.map((f) => (
            <li key={f} className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-[18px]">
              <span className="first-letter:uppercase">{f}</span>
              {seen.has(f.toLowerCase()) && <button type="button" className="btn-quiet" onClick={() => onLook(f)}>Ver onde</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Details({ product }: { product: Product }) {
  const { data } = useCatalog();
  const cart = useCart();
  const { add } = useCartMutations();
  const cut = cutFor(product.images);
  // the cutout is the same art as the first picture, only larger and loose on the page
  const views = cut ? [null, ...product.images.slice(1)] : product.images;
  const [shown, setShown] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  useItemTint(product.images[0]);
  useFiloLine(productLine(product));

  const sold = product.status === "sold";
  const reserved = product.status === "reserved";
  const inCart = cart.data?.items.some((i) => i.product.id === product.id);
  const category = data?.categories.find((c) => c.id === product.categoryId);
  const related = (data?.products ?? []).filter((p) => p.id !== product.id && p.categoryId === product.categoryId && p.status === "available").slice(0, 4);
  const view = views[shown] ?? null;
  const flaws = flawsOf(product);
  const [look, setLook] = useState<{ text: string } | null>(null);
  const showFlaw = (text: string) => {
    setShown(0);
    setLook({ text: text.toLowerCase() });
    const r = stage.current?.getBoundingClientRect();
    if (r && r.top < 0) stage.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  // the button that was pressed turns into a link: whoever is on the keyboard goes on from there
  const pressed = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!inCart || !pressed.current) return;
    pressed.current.querySelector("a")?.focus({ preventScroll: true });
    pressed.current = null;
  }, [inCart]);

  const onAdd = (e: MouseEvent<HTMLButtonElement>) => {
    pressed.current = e.currentTarget.parentElement;
    add.mutate(product.id, {
      onSuccess: () => {
        const art = stage.current?.querySelector("svg[viewBox],img");
        const r = art?.getBoundingClientRect();
        if (art && r) dropInBag(art, r);
        filoCarries(topOf(product.images), LINES.added);
      },
      onError: (e) => {
        pressed.current = null;
        tellFilo({ type: "error", line: LINES.error });
        toast.error(e.message);
      },
    });
  };

  const buy = sold || reserved ? (
    <Link to={`/arara?categoria=${product.categoryId}`} className="btn-ink w-full">Ver o que ficou</Link>
  ) : inCart ? (
    <Link to="/sacola" className="btn-ink w-full">Na sacola, fechar pedido</Link>
  ) : (
    <button className="btn-ink w-full" onClick={onAdd} disabled={add.isPending}>{add.isPending ? "Colocando…" : "Pôr na sacola"}</button>
  );

  const facts: [string, string][] = [
    ["Estado", CONDITION_LABEL[product.condition]],
    ...(product.size ? [["Tamanho", product.size + (Number(product.size) && sizeBucket(product.size) ? `, junto do ${sizeBucket(product.size)}` : "")] as [string, string]] : []),
    ...(product.brand ? [["Marca", product.brand] as [string, string]] : []),
  ];

  return (
    <article className="pb-20 md:pb-0">
      <Seo
        {...pieceSeo(product)}
        path={`/peca/${product.id}`}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          description: product.description,
          brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
          image: product.images.filter((u) => u.startsWith("/")).map((u) => ORIGIN + u),
          itemCondition: product.condition === "nova" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
          offers: {
            "@type": "Offer",
            priceCurrency: "BRL",
            price: (product.price / 100).toFixed(2),
            availability: sold || reserved ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
          },
        }}
      />
      <div className="container relative pt-4">
        <nav aria-label="Caminho" className="text-[16px]">
          <Link to="/arara" className="inline-flex min-h-11 items-center underline underline-offset-4">Arara</Link>
          {category && <> / <Link to={`/arara?categoria=${category.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{category.name}</Link></>}
        </nav>
        <FavoriteButton product={product} className="absolute right-3 top-3 md:hidden" />
        <h1 className="display mt-1 max-w-[15ch] text-[clamp(2.7rem,min(7.6vw,11.5dvh),7.4rem)] leading-[0.88]">{product.title}</h1>
      </div>

      <div className="container mt-2 grid gap-x-10 md:grid-cols-12">
        <div className="md:col-span-7 md:-ml-[3vw]">
          <div ref={stage} data-dye className={`relative flex items-center justify-center ${view ? "aspect-[4/3] md:aspect-auto md:h-[min(72dvh,46rem)]" : cut?.kind === "cloth" ? "h-[108vw] max-h-[70dvh] md:h-[min(80dvh,50rem)] md:max-h-none" : "h-[78vw] md:h-[min(72dvh,46rem)]"}`}>
            {view ? (
              <div className={`h-full w-full py-4 [view-transition-name:piece] md:pl-[3vw] ${sold ? "opacity-60 grayscale" : ""}`}>
                <img src={view} alt={`${product.title}, foto ${product.images.indexOf(view) + 1}`} className="h-full w-full border-[8px] border-panel object-cover" />
              </div>
            ) : (
              <InHand product={product} faded={sold} look={look} />
            )}
            {!view && (
              <div className="pointer-events-none absolute -right-2 -top-1 z-20 h-[34%] md:-right-[3%] md:-top-[4%] md:h-[54%] [&_button]:pointer-events-auto">
                <HangingTag price={shortBRL(product.price)} title={product.title} back={{ title: CONDITION_LABEL[product.condition], notes: flaws.length ? flaws.slice(0, 3) : [noFlaw(product)] }} className="[--w:80px] md:[--w:158px]" />
              </div>
            )}
            {(sold || reserved) && <p className="display absolute bottom-6 left-4 bg-night px-4 py-2 text-5xl text-panel md:left-[3vw] md:text-7xl">{sold ? "Saiu" : "Reservada"}</p>}
          </div>
          {views.length > 1 && (
            <ul className="mt-3 flex gap-2.5 md:pl-[3vw]" aria-label="Fotos">
              {views.map((src, i) => (
                <li key={src ?? "recorte"}>
                  <button
                    onClick={() => setShown(i)}
                    aria-label={src ? `Ver foto ${i + (cut ? 0 : 1)}` : "Ver recorte da peça"}
                    aria-current={shown === i}
                    className={`panel block h-[76px] w-[66px] overflow-hidden rounded-[4px] p-1 ${shown === i ? "outline outline-[3px] outline-offset-2 outline-[rgb(var(--ring))]" : ""}`}
                    style={{ "--ring": "var(--night)" } as React.CSSProperties}
                  >
                    {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <Piece images={product.images} edge={false} />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Flaws product={product} onLook={showFlaw} className="mt-6 md:hidden" />
          {cut?.kind === "cloth" && <p className="mt-3 max-w-md text-[15px] md:pl-[3vw]">Peça de demonstração, desenhada: não é foto. As outras imagens mostram as costas e um detalhe de perto.</p>}
        </div>

        <div className="relative mt-16 md:col-span-5 md:mt-[min(7vw,11dvh)]">
          <div data-perch="0.86" className="panel relative px-5 pb-7 pt-8 md:px-8">
            <FavoriteButton product={product} className="absolute right-3 top-6 max-md:hidden md:right-5" />
            <PriceTag price={product.price} className="tag-night text-[30px] max-md:!hidden" />
            <div className="mt-5 hidden md:block">{buy}</div>
            {inCart && <p className="mb-4 text-[16px] md:mb-0 md:mt-3">Sacola não reserva: ela segue na arara até você fechar o pedido.</p>}
            <Flaws product={product} onLook={showFlaw} className="mt-6 max-md:hidden" />
            {product.test && <p className="font-type text-[15px] font-bold md:mt-5 font-type text-[15px] font-bold">Peça de teste, não está à venda de verdade.</p>}

            {product.description && <p className="mt-5 whitespace-pre-line text-[18px] leading-relaxed">{product.description}</p>}
            <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[17px]">
              {facts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt>{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            {reserved && <p className="mt-6 text-[17px] font-semibold">Está num pedido esperando o PIX. Se não for pago, volta pra arara em até 2 horas.</p>}
            <p className="mt-5 text-[15px]">Pagamento por PIX. Envio combinado depois da confirmação.</p>
            <TryOn images={product.images} available={!sold && !reserved} />
          </div>
        </div>
      </div>

      {/* thumb-reach bar on phones: price and action never scroll away */}
      <div className="panel fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t-[3px] border-night px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:hidden" data-solid>
        <span className="shrink-0 font-type text-[21px] font-bold">{formatBRL(product.price).replace(",00", "")}</span>
        <div className="flex-1">{buy}</div>
      </div>

      {related.length > 0 && (
        <section className="container mt-28 md:mt-36" aria-labelledby="mais">
          <h2 id="mais" className="display text-[clamp(2.4rem,6vw,5.4rem)]">Da mesma gaveta</h2>
          <div data-perch="0.92" className="mt-6" aria-hidden />
          <ul className="railed relative grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-4 md:gap-x-6">
            {related.map((p) => <li key={p.id} data-key={p.id}><ProductCard product={p} /></li>)}
          </ul>
        </section>
      )}
    </article>
  );
}
