import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatBRL } from "@shared/types";
import { PAGES } from "@shared/pages";
import { api, useCatalog, useMe, useOrders } from "@/lib/api";
import { Piece } from "@/components/Piece";
import { Stickers } from "@/components/Stickers";
import { Seo } from "@/components/Seo";
import { useFiloLine } from "@/lib/filoStore";
import { StatusPill } from "./OrderPage";

/** Closed until asked for, and the password is the last question: nothing here can be undone. */
function DeleteAccount() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    setBusy(true);
    setError("");
    try {
      await api("/account/delete", { method: "POST", json: { password } });
      qc.clear();
      navigate("/");
      toast.success("Conta apagada.", { description: "Cadastro, sacola e pedidos não existem mais." });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <details className="mt-10 max-w-2xl border-t-2 border-dashed border-ink/40 pt-3">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center text-[17px] font-semibold underline underline-offset-[6px]">Apagar a conta</summary>
      <form onSubmit={submit} className="panel mt-3 p-6 md:p-8">
        <p className="text-[17px]">Somem o cadastro, a sacola e todos os pedidos. O que está esperando PIX volta pra arara. Não dá pra desfazer.</p>
        <label className="mt-5 block max-w-sm">
          <span className="label">Sua senha</span>
          <input className="field" name="password" type="password" required autoComplete="current-password" />
        </label>
        {error && <p role="alert" className="error-note mt-4">{error}</p>}
        <button className="btn-line mt-5" disabled={busy}>{busy ? "Apagando…" : "Apagar tudo"}</button>
      </form>
    </details>
  );
}

export default function AccountPage() {
  const me = useMe();
  const orders = useOrders(Boolean(me.data?.user));
  const catalog = useCatalog();
  const qc = useQueryClient();
  const navigate = useNavigate();
  useFiloLine(null, Boolean(orders.data));

  if (me.isLoading) return <div className="container min-h-dvh pt-16"><div className="skeleton h-16 w-1/2" /></div>;
  if (!me.data?.user) return <Navigate to="/entrar?volta=/minha-conta" replace />;

  const logout = async () => {
    await api("/auth/logout", { method: "POST" });
    qc.clear();
    navigate("/");
  };

  return (
    <div className="container pt-8 md:pt-12">
      <Seo {...PAGES["/minha-conta"]} path="/minha-conta" />
      <h1 className="display text-[clamp(3.2rem,13vw,9rem)]">Oi, {me.data.user.name.split(" ")[0]}.</h1>

      <section className="mt-10 md:mt-14" aria-labelledby="pedidos">
        <h2 id="pedidos" className="display text-4xl">Pedidos</h2>
        {orders.isLoading ? (
          <div className="mt-6 space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="skeleton h-20" />)}</div>
        ) : orders.isError ? (
          <div className="mt-6 panel p-6">
            <p className="font-semibold">Não deu pra carregar seus pedidos.</p>
            <button className="btn-line mt-4" onClick={() => orders.refetch()}>Tentar de novo</button>
          </div>
        ) : !orders.data?.length ? (
          <div className="mt-6 panel max-w-2xl px-6 py-10 md:px-10">
            <p className="display text-3xl">Nenhum pedido ainda.</p>
            <p className="mt-2 text-ink/80">Quando você fechar uma sacola, o pedido e o PIX ficam aqui.</p>
            <Link to="/arara" className="btn-ink mt-6">Ver a arara</Link>
          </div>
        ) : (
          <ul data-perch="0.92" className="panel mt-6 divide-y-2 divide-dashed divide-ink/30 px-4 md:px-6">
            {orders.data.map((o) => (
              <li key={o.id}>
                <Link to={`/pedido/${o.id}`} className="group flex flex-wrap items-center gap-x-5 gap-y-3 py-5">
                  {/* an order is recognised by what is in it, not by its code */}
                  <span className="flex -space-x-4" aria-hidden>
                    {o.items.slice(0, 3).map((i) => <span key={i.productId} className="flex h-[84px] w-[68px] items-center justify-center"><span className="block max-h-full w-full [&>svg]:max-h-[84px]"><Piece images={i.image ? [i.image] : []} edge={false} /></span></span>)}
                  </span>
                  <span className="min-w-[11rem] flex-1">
                    <span className="block text-[18px] font-semibold leading-snug underline-offset-4 group-hover:underline">{o.items[0]?.title}{o.items.length > 1 && ` e mais ${o.items.length - 1}`}</span>
                    <span className="mt-0.5 block text-[15px]">Pedido {o.code}, {new Date(o.createdAt).toLocaleDateString("pt-BR")}</span>
                  </span>
                  <span className="flex items-center gap-4 max-md:w-full max-md:justify-between"><StatusPill status={o.status} /><span className="font-type text-[19px] font-bold">{formatBRL(o.total)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {/* what comes below waits for the notebook, so nothing is pushed down */}
      {orders.isLoading || catalog.isLoading ? null : <>
      {orders.data && <Stickers orders={orders.data} products={catalog.data?.products ?? []} />}
      <section className="mt-16" aria-labelledby="conta">
        <h2 id="conta" className="display text-4xl">Sua conta</h2>
        <p className="mt-3 text-[17px]">Você entra com <strong className="break-all">{me.data.user.email}</strong>. Ao sair, a sessão fecha nos outros aparelhos também.</p>
        <button className="btn-line mt-5" onClick={logout}>Sair</button>
      </section>
      <DeleteAccount />
      </>}
    </div>
  );
}
