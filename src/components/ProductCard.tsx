import { Link } from "react-router-dom";
import { CONDITION_LABEL, formatBRL, type Product } from "@shared/types";

export function PriceTag({ price, original, className = "" }: { price: number; original?: number | null; className?: string }) {
  return (
    <span className={`tag text-[15px] ${className}`}>
      {formatBRL(price)}
      {original ? (
        <s className="ml-2 text-[12px] font-medium text-ink/60" aria-label={`novo custava ${formatBRL(original)}`}>
          {formatBRL(original)}
        </s>
      ) : null}
    </span>
  );
}

/** Card used in the rack, the home strip and the admin live preview (pass asLink={false}). */
export function ProductCard({ product, asLink = true, eager = false }: { product: Product; asLink?: boolean; eager?: boolean }) {
  const sold = product.status === "sold";
  const [first, second] = product.images;
  const body = (
    <>
      <div className="relative aspect-[4/5] overflow-hidden bg-paper">
        {first ? (
          <>
            <img
              src={first}
              alt={product.title}
              loading={eager ? "eager" : "lazy"}
              className={`absolute inset-0 h-full w-full object-cover transition-[transform,opacity] duration-700 ease-out group-hover:scale-[1.04] ${second ? "group-hover:opacity-0" : ""} ${sold ? "grayscale-[60%]" : ""}`}
            />
            {second && <img src={second} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 ease-out group-hover:opacity-100" />}
          </>
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center">
            <span className="note text-lg text-ink/50">Sem foto ainda</span>
          </div>
        )}
        <div className="absolute bottom-3 left-0">
          <PriceTag price={product.price} original={product.originalPrice} />
        </div>
        {sold && (
          <div className="absolute inset-0 flex items-center justify-center bg-linen/30">
            <span className="stamp text-2xl">vendida</span>
          </div>
        )}
      </div>
      <h3 className="mt-3 text-[16px] font-semibold leading-snug">{product.title}</h3>
      <p className="mt-0.5 text-[14px] text-ink/65">
        {[product.size && product.size !== "Único" ? `Tam. ${product.size}` : null, CONDITION_LABEL[product.condition]].filter(Boolean).join(", ")}
      </p>
    </>
  );
  return asLink ? (
    <Link to={`/peca/${product.id}`} className="group block">
      {body}
    </Link>
  ) : (
    <div className="group block">{body}</div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-[4/5]" />
      <div className="skeleton mt-3 h-4 w-3/4" />
      <div className="skeleton mt-2 h-3 w-1/3" />
    </div>
  );
}
