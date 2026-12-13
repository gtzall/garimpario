import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import QRCode from "qrcode";
import { toast } from "sonner";
import { ORDER_STATUS_LABEL, formatBRL } from "@shared/types";
import { ApiError, api, useMe, useOrder } from "@/lib/api";
import { LINES } from "@/lib/traca";
import { tellTraca, useTracaLine } from "@/lib/tracaStore";
import { Seo } from "@/components/Seo";
import { IconCopy } from "@/components/Icons";

export function StatusPill({ status }: { status: keyof typeof ORDER_STATUS_LABEL }) {
  const tone = { aguardando: "bg-blue text-night", pago: "bg-[#1c6b45] text-panel", enviado: "bg-night text-panel", cancelado: "bg-[#8e1c10] text-panel", expirado: "bg-[#5b4a55] text-panel" }[status];
  return <span className={`inline-block rounded-[4px] px-2 py-0.5 text-[15px] font-semibold ${tone}`}>{ORDER_STATUS_LABEL[status]}</span>;
}

function Pix({ payload }: { payload: string }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    QRCode.toDataURL(payload, { margin: 1, width: 560, color: { dark: "#260a1c", light: "#f6fafc" } }).then(setQr).catch(() => setQr(""));
  }, [payload]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      toast.success("Código PIX copiado.");
    } catch {
      toast.error("Não deu pra copiar. Selecione o texto e copie na mão.");
    }
  };
  return (
    <div className="grid gap-6 md:grid-cols-[240px_1fr] md:items-start">
      {qr ? <img src={qr} alt="QR code PIX do pedido" className="w-full max-w-[240px] panel" /> : <div className="skeleton aspect-square w-[240px]" />}
      <div>
        <p className="label">PIX copia e cola</p>
        <textarea readOnly value={payload} className="field h-28 break-all font-type text-[15px]" onFocus={(e) => e.currentTarget.select()} aria-label="Código PIX copia e cola" />
        <button className="btn-ink mt-3" onClick={copy}>
          <IconCopy width={18} height={18} /> Copiar código
        </button>
      </div>
    </div>
  );
}

export default function OrderPage() {
  const { id = "" } = useParams();
  const me = useMe();
  const order = useOrder(id);
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const status = order.data?.status;
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh === true;
  useTracaLine(fresh ? null : status === "aguardando" ? LINES.orderWaiting : status === "pago" ? LINES.orderPaid : null, Boolean(status));
  const printed = fresh && Boolean(status);
  useEffect(() => {
    if (printed) tellTraca({ type: "orderDone", line: LINES.orderDone });
  }, [printed]);

  const giveUp = async () => {
    try {
      qc.setQueryData(["order", id], await api(`/orders/${encodeURIComponent(id)}/cancel`, { method: "POST" }));
      qc.invalidateQueries({ queryKey: ["catalog"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      toast.success("Pedido cancelado. As peças voltaram pra arara.");
    } catch (e) {
      toast.error((e as Error).message);
      order.refetch();
    }
    setAsking(false);
  };

  if (!me.isLoading && !me.data?.user) return <Navigate to={`/entrar?volta=/pedido/${encodeURIComponent(id)}`} replace />;

  return (
    <div className="container pt-8 md:pt-12">
      <Seo title="Pedido" description="Detalhes e pagamento do seu pedido." path={`/pedido/${id}`} noindex />
      {order.isLoading ? (
        <div aria-busy="true">
          <div className="skeleton h-16 w-2/3" />
          <div className="skeleton mt-8 h-60" />
        </div>
      ) : order.isError ? (
        <div className="panel p-8">
          <h1 className="display text-5xl">{order.error instanceof ApiError && order.error.status === 404 ? "Pedido não encontrado." : "Não deu pra abrir o pedido."}</h1>
          <Link to="/minha-conta" className="btn-line mt-6">Ver meus pedidos</Link>
        </div>
      ) : order.data ? (
        <>
          <p className="text-[18px] font-semibold">Pedido {order.data.code}</p>
          <h1 className="display mt-2 text-[clamp(2.9rem,11vw,9rem)] leading-[0.86]">
            {order.data.status === "aguardando" ? "Falta só o PIX." : order.data.status === "cancelado" ? "Pedido cancelado." : order.data.status === "expirado" ? "O prazo acabou." : order.data.status === "enviado" ? "Está a caminho." : "Está pago."}
          </h1>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <StatusPill status={order.data.status} />
            <span className="text-[15px] text-ink/80">{new Date(order.data.createdAt).toLocaleString("pt-BR")}</span>
          </div>

          {order.data.status === "expirado" && (
            <div className="panel mt-12 max-w-2xl p-6 md:p-8">
              <p className="text-[17px]">Passaram 2 horas sem PIX e as peças voltaram pra arara. Se você já pagou, fale com a loja antes de pagar de novo: o pedido ainda pode ser confirmado se ninguém levou as peças.</p>
              <Link to="/arara" className="btn-ink mt-5">Ver se ainda estão lá</Link>
            </div>
          )}

          {order.data.status === "aguardando" && (
            <section data-perch="0.92" className="panel mt-20 max-w-5xl p-6 md:p-8" aria-labelledby="pagar">
              <h2 id="pagar" className="display text-3xl">Pague {formatBRL(order.data.total)} com PIX</h2>
              {order.data.pix ? (
                <>
                  <p className="mb-6 mt-3 max-w-xl text-[15px] text-ink/80">
                    Abra o app do banco, escaneie o QR ou cole o código. Depois a gente confere o depósito no banco e marca o pedido como pago aqui. As peças ficam guardadas até {new Date(order.data.expiresAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.
                  </p>
                  <Pix payload={order.data.pix.payload} />
                  <p className="mt-6 text-[15px] text-ink/80">Loja de demonstração: não pague esse código. Ele é gerado com a chave de teste cadastrada pelo administrador.</p>
                </>
              ) : (
                <p className="mt-3 text-[15px] text-ink/80">A loja ainda não cadastrou a chave PIX, então não há o que pagar. As peças ficam guardadas até {new Date(order.data.expiresAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} e depois voltam pra arara.</p>
              )}
              <div className="mt-6 flex min-h-11 flex-wrap items-center gap-x-5 border-t-2 border-dashed border-ink/30 pt-4">
                {asking ? (
                  <>
                    <span className="text-[17px] font-semibold">Cancelar e devolver as peças?</span>
                    <button className="btn-quiet" onClick={giveUp}>Sim, cancelar</button>
                    <button className="btn-quiet" onClick={() => setAsking(false)}>Não</button>
                  </>
                ) : (
                  <button className="btn-quiet" onClick={() => setAsking(true)}>Desistir do pedido</button>
                )}
              </div>
            </section>
          )}

          <section className="mt-14 max-w-5xl" aria-labelledby="itens">
            <h2 id="itens" className="display text-3xl">{["cancelado", "expirado"].includes(order.data.status) ? "O que tinha" : "O que vai"}</h2>
            <ul className="mt-4 divide-y-2 divide-dashed divide-ink/40 border-y-2 border-ink">
              {order.data.items.map((i) => (
                <li key={i.productId} className="flex items-center gap-4 py-3">
                  {i.image && <img src={i.image} alt="" className="h-16 w-13 object-cover" style={{ width: 52 }} />}
                  <span className="flex-1">{i.title}</span>
                  <span className="font-semibold">{formatBRL(i.price)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between text-lg font-bold"><span>Total</span><span>{formatBRL(order.data.total)}</span></p>
            <p className="mt-6 text-[15px] text-ink/80">
              Entrega para {order.data.shipping.name}, {order.data.shipping.address}. Telefone {order.data.shipping.phone}.
            </p>
          </section>
        </>
      ) : null}
    </div>
  );
}
