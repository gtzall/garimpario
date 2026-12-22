import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatBRL, type Order } from "@shared/types";
import { PAGES } from "@shared/pages";
import { ApiError, api, mergeBag, useCart, useCartMutations, useMe } from "@/lib/api";
import { draft } from "@/lib/draft";
import { Seo } from "@/components/Seo";
import { IconTrash } from "@/components/Icons";
import { Piece } from "@/components/Piece";
import { PriceTag } from "@/components/ProductCard";
import { Sewing } from "@/components/Sewing";
import { hangBackUp, knockBag } from "@/lib/fold";
import { useRailFlip } from "@/lib/railFlip";
import { LINES } from "@/lib/filo";
import { tellFilo, useFiloLine } from "@/lib/filoStore";

const typed = draft("garimpario:entrega", ["name", "phone", "address", "email"]);

export default function CartPage() {
  const me = useMe();
  const cart = useCart();
  const { remove } = useCartMutations();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState("");
  const [known, setKnown] = useState(false);
  const [start] = useState(typed.read);
  const [busy, setBusy] = useState(false);
  // decided once, when the bag opens: what happens in it afterwards has its own lines
  const [opened, setOpened] = useState<string | null>(null);
  if (cart.data && !opened) setOpened(cart.data.items.length ? LINES.cartFull : LINES.cartEmpty);
  useFiloLine(opened, Boolean(opened));

  const list = useRef<HTMLUListElement>(null);
  useRailFlip(list, (cart.data?.items ?? []).map((i) => i.product.id).join(), false);

  // every field that is ready pulls the thread a bit further
  const form = useRef<HTMLFormElement>(null);
  const [sewn, setSewn] = useState(0);
  const measure = () => {
    const fields = [...(form.current?.elements ?? [])].filter((f): f is HTMLInputElement => f.matches("input,textarea"));
    setSewn(fields.length ? (fields.filter((f) => f.validity.valid).length / fields.length) * 0.92 : 0);
  };
  const open = Boolean(cart.data?.items.length);
  useEffect(measure, [open]);

  if (me.isLoading) return <div className="container min-h-dvh pt-16"><div className="skeleton h-16 w-2/3" /></div>;
  const items = cart.data?.items ?? [];
  const unavailable = items.filter((i) => !i.available);

  const takeOut = (id: string, button: HTMLElement) => {
    const art = button.closest("li")?.querySelector("svg,img");
    const box = art?.getBoundingClientRect();
    remove.mutate(id, {
      onSuccess: () => {
        if (art && box) hangBackUp(art, box);
        knockBag(150);
        // once the list is drawn again: the edge she stands behind may have left with the last piece
        setTimeout(() => tellFilo({ type: "removed", line: LINES.removed }), 60);
      },
      onError: (e) => toast.error(e.message),
    });
  };

  const checkout = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setKnown(false);
    const field = (k: string) => String(f.get(k) ?? "");
    try {
      if (!me.data?.user) {
        // one form does both: the account first, then the bag of this browser goes into it
        await api("/auth/signup", { method: "POST", json: { name: field("name"), email: field("email"), password: field("password") } }).catch((e) => {
          setKnown(e instanceof ApiError && e.status === 409);
          throw e;
        });
        await mergeBag(qc);
      }
      const order = await api<Order>("/orders", {
        method: "POST",
        json: { name: field("name"), phone: field("phone"), address: field("address") },
      });
      typed.forget();
      await qc.invalidateQueries();
      navigate(`/pedido/${order.id}`, { state: { fresh: true } });
    } catch (err) {
      tellFilo({ type: "error", line: LINES.error });
      setError((err as Error).message);
      // the account may exist by now even if the order does not
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["cart"] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container pt-8 md:pt-12">
      <Seo {...PAGES["/sacola"]} path="/sacola" />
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
        <div data-perch="0.14" data-perch-first className="panel mt-24 max-w-2xl px-6 py-9 md:px-10 md:py-12">
          <p className="display text-[2.4rem] md:text-5xl">Nada aqui ainda.</p>
          <p className="mt-4 max-w-sm text-[17px]">Cada peça é única, então quem chega primeiro leva.</p>
          <Link to="/arara" className="btn-ink mt-6">Ver a arara</Link>
        </div>
      ) : (
        <>
        <Sewing at={busy ? 1 : sewn} />
        <div className="mt-20 grid items-start gap-10 md:mt-16 md:grid-cols-12 md:gap-8">
          <section className="md:col-span-7" aria-label="Peças na sacola">
            <ul ref={list} data-perch="0.9" className="panel relative divide-y-2 divide-dashed divide-ink/30 overflow-x-clip px-4 md:px-6">
              {items.map(({ product, available }) => (
                <li key={product.id} data-key={product.id}><div className="flex gap-4 py-4">
                  <Link to={`/peca/${product.id}`} className={`block h-28 w-24 shrink-0 md:h-36 md:w-32 ${available ? "" : "opacity-50 grayscale"}`} tabIndex={-1} aria-hidden>
                    <Piece images={product.images} edge={false} />
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <Link to={`/peca/${product.id}`} className="text-[18px] font-semibold leading-snug hover:underline">{product.title}</Link>
                    <span className="text-[15px] text-ink/80">{product.size === "Único" ? "Tamanho único" : `Tam. ${product.size}`}</span>
                    {!available && <span className="mt-1 text-[15px] font-semibold text-alert">Está em outro pedido. Não entra no seu.</span>}
                    <span className="mt-auto pt-2"><PriceTag price={product.price} className="tag-night text-[17px]" /></span>
                  </div>
                  <button
                    className="inline-flex h-11 w-11 items-center justify-center self-start text-ink/80 hover:text-alert"
                    aria-label={`Tirar ${product.title} da sacola`}
                    disabled={remove.isPending}
                    onClick={(e) => takeOut(product.id, e.currentTarget)}
                  >
                    <IconTrash />
                  </button>
                </div></li>
              ))}
            </ul>
            <p className="mt-4 text-[15px] text-ink/80">
              Peças na sacola não ficam reservadas. Ao fechar o pedido, elas ficam guardadas por 2 horas esperando o PIX.
            </p>
          </section>

          <section className="md:col-span-5" aria-labelledby="fechar">
            <div className="night p-6 md:p-8">
              <h2 id="fechar" className="display text-4xl">Fechar pedido</h2>
              <p className="mt-4 flex items-baseline justify-between border-b border-ink/40 pb-4 text-lg">
                <span>Total</span>
                <span className="font-bold">{formatBRL(cart.data?.total ?? 0)}</span>
              </p>
              {unavailable.length > 0 && <p className="mt-3 text-[15px] text-alert">O total já não conta as peças que saíram.</p>}
              <p className="mt-3 text-[15px] text-ink/80">Frete combinado por mensagem depois do pagamento.</p>
              {!me.data?.user && <Link to="/entrar?volta=/sacola" className="btn-quiet mt-2">Já tenho conta</Link>}
              <form ref={form} onSubmit={checkout} onInput={(e) => { measure(); typed.onInput(e); }} className="mt-4 space-y-4">
                <label className="block">
                  <span className="label">Quem recebe</span>
                  <input className="field" name="name" required minLength={2} maxLength={80} autoComplete="name" defaultValue={start.name ?? me.data?.user?.name} />
                </label>
                <label className="block">
                  <span className="label">Telefone ou WhatsApp</span>
                  <input className="field" name="phone" required inputMode="tel" autoComplete="tel" pattern="[0-9\(\)+\-\s]{8,20}" title="Só números, com DDD" placeholder="11 90000-0000" defaultValue={start.phone} />
                </label>
                <label className="block">
                  <span className="label">Endereço completo, com CEP</span>
                  <textarea className="field min-h-24" name="address" required minLength={10} maxLength={300} autoComplete="street-address" defaultValue={start.address} />
                </label>
                {!me.data?.user && (
                  <fieldset className="space-y-4 border-t-2 border-dashed border-ink/40 pt-4">
                    <legend className="sr-only">Sua conta</legend>
                    <p className="text-[16px]">Com e-mail e senha você acompanha o pedido e volta quando quiser.</p>
                    <label className="block">
                      <span className="label">E-mail</span>
                      <input className="field" name="email" type="email" required maxLength={120} autoComplete="email" defaultValue={start.email} />
                    </label>
                    <label className="block">
                      <span className="label">Crie uma senha, 8 letras ou mais</span>
                      <input className="field" name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" />
                    </label>
                  </fieldset>
                )}
                {error && <p role="alert" className="error-note">{known ? <>Esse e-mail já tem conta. <Link to="/entrar?volta=/sacola" className="underline underline-offset-4">Entre com ele</Link>: a sacola e a entrega continuam aqui.</> : error}</p>}
                <button className="btn-ink w-full" disabled={busy || items.every((i) => !i.available)}>
                  {busy ? "Fechando…" : "Fechar e pagar com PIX"}
                </button>
              </form>
            </div>
          </section>
        </div>
        </>
      )}
    </div>
  );
}
