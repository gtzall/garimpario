import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { formatBRL } from "@/lib/utils";

interface ProductCardProps {
  id: string;
  title: string;
  price: number;
  originalPrice?: number | null;
  image: string;
  condition: string;
  category?: string;
}

export const conditionLabels: Record<string, string> = {
  novo: "Nunca usado",
  excelente: "Excelente estado",
  bom: "Bom estado",
  usado: "Com marcas de uso",
};

const ProductCard = ({ id, title, price, originalPrice, image, condition, category }: ProductCardProps) => {
  const { addItem } = useCart();

  return (
    <article className="group relative">
      <Link to={`/produto/${id}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-muted">
          <img
            src={image || "/placeholder.svg"}
            alt={title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
          />
          <span className="price-tag absolute bottom-3 left-3 text-sm transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-3">
            {formatBRL(price)}
          </span>
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg leading-snug">{title}</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {[category, conditionLabels[condition] ?? condition].filter(Boolean).join(", ")}
            </p>
          </div>
          {originalPrice ? (
            <s className="shrink-0 pt-1 text-sm tabular-nums text-muted-foreground" aria-label={`Preço original ${formatBRL(originalPrice)}`}>
              {formatBRL(originalPrice)}
            </s>
          ) : null}
        </div>
      </Link>

      <button
        type="button"
        onClick={() => addItem({ id, title, price, image })}
        aria-label={`Pôr ${title} na sacola`}
        className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-background/90 text-foreground backdrop-blur transition-all duration-300 hover:bg-foreground hover:text-background focus-visible:opacity-100 active:scale-95 sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
      >
        <ShoppingBag size={16} />
      </button>
    </article>
  );
};

export default ProductCard;
