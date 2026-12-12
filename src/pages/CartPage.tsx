import { type FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatBRL, type Order } from "@shared/types";
import { api, useCart, useCartMutations, useMe } from "@/lib/api";
import { Seo } from "@/components/Seo";
import { IconTrash } from "@/components/Icons";
import { Piece } from "@/components/Piece";
import { PriceTag } from "@/components/ProductCard";
import { LINES } from "@/lib/traca";
import { useTracaLine } from "@/lib/tracaStore";

export default function CartPage() {
  const me = useMe();
  const cart = useCart(Boolean(me.data?.user));
  const { remove } = useCartMutations();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useTracaLine(cart.data?.items.length ? LINES.cartFull : LINES.cartEmpty, Boolean(cart.data));

  if (me.isLoading) return <div className="container pt-16"><div className="skeleton h-16 w-2/3" /></div>;
  if (!me.data?.user) return <Navigate to="/entrar?volta=/sacola" replace />;

  const items = cart.data?.items ?? [];
  const unavailable = items.filter((i) => !i.available);

  const checkout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const order = await api<Order>("/orders", {
        method: "POST",
        json: { name: String(f.get("name")), phone: String(f.get("phone")), address: String(f.get("address")) },
      });
      await qc.invalidateQueries();
      navigate(`/pedido/${order.id}`);
    } catch (err) {
      setError((err as Error).message);
      qc.invalidateQueries({ queryKey: ["cart"] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container pt-10">
      <Seo title="Sacola" description="Sua sacola no Garimpário." path="/sacola" noindex />
      <h1 className="display text-[clamp(3.2rem,13vw,9rem)]">Sacola</h1>

      {cart.isLoading ? (
        <div className="mt-10 space-y-4" aria-busy="true">
          {[0, 1].map((i) => <div key={i} className="skeleton h-28" />)}
        </div>
      ) : cart.isError ? (
        <div className="mt-10 panel p-8">
          <p className="font-semibold">Não deu pra abrir a sacola.</p>
          <button className="btn-line mt-4" onClick={() => cart.refetch()}>Tentar de novo</button>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 panel px-6 py-16 text-center">
          <p className="display text-4xl">Nada aqui ainda.</p>
          <p className="mx-auto mt-3 max-w-sm text-ink/80">Cada peça é única, então quem chega primeiro leva. Dá uma volta pela arara.</p>
          <Link to="/arara" className="btn-ink mt-6">Ver a arara</Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-12 md:grid-cols-12">
          <section className="md:col-span-7" aria-label="Peças na sacola">
            <ul className="divide-y divide-ink/30 border-y border-ink/40">
              {items.map(({ product, available }) => (
                <li key={product.id} className="flex gap-4 py-4">
                  <Link to={`/peca/${product.id}`} className="block h-28 w-22 shrink-0 overflow-hidden panel" style={{ width: 88 }}>
                    {product.images[0] && <img src={product.images[0]} alt="" className={`h-full w-full object-cover ${available ? "" : "grayscale"}`} />}
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <Link to={`/peca/${product.id}`} className="font-semibold hover:underline">{product.title}</Link>
                    <span className="text-[15px] text-ink/80">{product.size}</span>
                    {!available && <span className="mt-1 text-[15px] font-semibold text-alert">Alguém levou antes. Ela sai do pedido.</span>}
                    <span className="mt-auto font-bold">{formatBRL(product.price)}</span>
                  </div>
                  <button
                    className="inline-flex h-11 w-11 items-center justify-center self-start text-ink/80 hover:text-alert"
                    aria-label={`Tirar ${product.title} da sacola`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(product.id, { onError: (e) => toast.error(e.message) })}
                  >
                    <IconTrash />
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[15px] text-ink/80">
              Peças na sacola não ficam reservadas. Elas saem da arara quando o pedido é fechado.
            </p>
          </section>

          <section className="md:col-span-5" aria-labelledby="fechar">
            <div className="panel p-6 md:p-8">
              <h2 id="fechar" className="display text-4xl">Fechar pedido</h2>
              <p className="mt-4 flex items-baseline justify-between border-b border-ink/40 pb-4 text-lg">
                <span>Total</span>
                <span className="font-bold">{formatBRL(cart.data?.total ?? 0)}</span>
              </p>
              {unavailable.length > 0 && <p className="mt-3 text-[15px] text-alert">O total já não conta as peças que foram vendidas.</p>}
              <p className="mt-3 text-[15px] text-ink/80">Frete combinado por mensagem depois do pagamento. Preço calculado no servidor, não dá pra mudar daqui.</p>
              <form onSubmit={checkout} className="mt-6 space-y-4">
                <label className="block">
                  <span className="label">Quem recebe</span>
                  <input className="field" name="name" required minLength={2} maxLength={80} autoComplete="name" defaultValue={me.data.user.name} />
                </label>
                <label className="block">
                  <span className="label">Telefone ou WhatsApp</span>
                  <input className="field" name="phone" required inputMode="tel" autoComplete="tel" pattern="[0-9()+\-\s]{8,20}" />
                </label>
                <label className="block">
                  <span className="label">Endereço completo, com CEP</span>
                  <textarea className="field min-h-24" name="address" required minLength={10} maxLength={300} autoComplete="street-address" />
                </label>
                {error && <p role="alert" className="error-note">{error}</p>}
                <button className="btn-ink w-full" disabled={busy || items.every((i) => !i.available)}>
                  {busy ? "Fechando..." : "Fechar e pagar com PIX"}
                </button>
              </form>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
