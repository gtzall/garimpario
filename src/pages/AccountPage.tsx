import { Link, Navigate, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { formatBRL } from "@shared/types";
import { api, useMe, useOrders } from "@/lib/api";
import { Seo } from "@/components/Seo";
import { StatusPill } from "./OrderPage";

export default function AccountPage() {
  const me = useMe();
  const orders = useOrders(Boolean(me.data?.user));
  const qc = useQueryClient();
  const navigate = useNavigate();

  if (me.isLoading) return <div className="container pt-16"><div className="skeleton h-16 w-1/2" /></div>;
  if (!me.data?.user) return <Navigate to="/entrar?volta=/minha-conta" replace />;

  const logout = async () => {
    await api("/auth/logout", { method: "POST" });
    qc.clear();
    navigate("/");
  };

  return (
    <div className="container pt-10">
      <Seo title="Minha conta" description="Seus pedidos no Garimpário." path="/minha-conta" noindex />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-[clamp(3.2rem,13vw,9rem)]">Oi, {me.data.user.name.split(" ")[0]}.</h1>
        <button className="btn-line" onClick={logout}>Sair</button>
      </div>
      <p className="mt-3 text-ink/80">{me.data.user.email}</p>

      <section className="mt-14" aria-labelledby="pedidos">
        <h2 id="pedidos" className="display text-4xl">Pedidos</h2>
        {orders.isLoading ? (
          <div className="mt-6 space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="skeleton h-20" />)}</div>
        ) : orders.isError ? (
          <div className="mt-6 panel p-6">
            <p className="font-semibold">Não deu pra carregar seus pedidos.</p>
            <button className="btn-line mt-4" onClick={() => orders.refetch()}>Tentar de novo</button>
          </div>
        ) : !orders.data?.length ? (
          <div className="mt-6 panel px-6 py-12">
            <p className="display text-3xl">Nenhum pedido ainda.</p>
            <p className="mt-2 text-ink/80">Quando você fechar uma sacola, o pedido e o PIX ficam aqui.</p>
            <Link to="/arara" className="btn-ink mt-6">Ver a arara</Link>
          </div>
        ) : (
          <ul className="mt-6 divide-y divide-ink/30 border-y border-ink/40">
            {orders.data.map((o) => (
              <li key={o.id}>
                <Link to={`/pedido/${o.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-4 hover:panel">
                  <span className="font-semibold">{o.code}</span>
                  <StatusPill status={o.status} />
                  <span className="text-[15px] text-ink/80">{new Date(o.createdAt).toLocaleDateString("pt-BR")}</span>
                  <span className="text-[15px] text-ink/80">{o.items.length} {o.items.length === 1 ? "peça" : "peças"}</span>
                  <span className="ml-auto font-bold">{formatBRL(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
