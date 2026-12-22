import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import QRCode from "qrcode";
import { toast } from "sonner";
import { ORDER_STATUS_LABEL, formatBRL, type Order, type OrderStatus } from "@shared/types";
import { ORDER_PAGE } from "@shared/pages";
import { ApiError, api, useMe, useOrder } from "@/lib/api";
import { LINES, NAME, topOf } from "@/lib/filo";
import { STAMP } from "@/lib/moments";
import { FiloScene, walkOff, type Cue } from "@/components/FiloScene";
import type { TopName } from "@/filo/draw";

/** At the PIX: her phone up at the code, and a foot tapping. She never hurries anyone with words. */
const PAYING: Cue[] = [{ at: 0, pose: { ...POSES.phone, flip: true } }, ...Array.from({ length: 70 }, (_, i) => ({ at: 900 + i * 430, pose: { ...POSES[i % 2 ? "phone" : "tap"], flip: true } }))];

/** Paid: she lifts the stamp, slams it with the stamp of the receipt, then walks off with the bag in a piece she bought. */
const paid = (top: TopName): Cue[] => [
  { at: 0, pose: "perch" },
  { at: STAMP.wait - 120, pose: "stampUp" },
  { at: STAMP.wait + STAMP.raise + STAMP.fall - 70, pose: "stampDown", feel: { stiffness: 900, damping: 30 } },
  { at: STAMP.wait + STAMP.raise + STAMP.fall + 700, pose: "receipt", top },
  ...walkOff(STAMP.wait + STAMP.raise + STAMP.fall + 1300, 0, 740, 16, 120),
];
import { tellFilo, useFiloLine } from "@/lib/filoStore";
import { Seo } from "@/components/Seo";
import { IconCopy } from "@/components/Icons";
import { Receipt } from "@/components/Receipt";
import { Sewing } from "@/components/Sewing";
import { POSES } from "@/filo/poses";

export function StatusPill({ status }: { status: keyof typeof ORDER_STATUS_LABEL }) {
  const tone = { aguardando: "bg-blue text-night", pago: "bg-[#1c6b45] text-panel", enviado: "bg-night text-panel", cancelado: "bg-[#8e1c10] text-panel", expirado: "bg-[#5b4a55] text-panel" }[status];
  return <span className={`inline-block rounded-[4px] px-2 py-0.5 text-[15px] font-semibold ${tone}`}>{ORDER_STATUS_LABEL[status]}</span>;
}

function Pix({ payload }: { payload: string }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    QRCode.toDataURL(payload, { margin: 1, width: 560, color: { dark: "#260a1c", light: "#f6fafc" } }).then(setQr).catch(() => setQr(""));
  }, [payload]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 4000);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
    } catch {
      toast.error("Não deu pra copiar. Selecione o texto e copie na mão.");
    }
  };
  return (
    <div className="flex flex-col gap-6 md:grid md:grid-cols-[300px_1fr] md:items-start">
      {/* a phone cannot scan its own screen: there the code to paste comes first */}
      <div className="flex items-end gap-1 max-md:order-last">
        {qr ? <img src={qr} alt="QR code PIX do pedido" className="w-[min(100%,200px)] min-w-0 panel md:w-[200px]" /> : <div className="skeleton aspect-square w-[200px]" />}
        <FiloScene script={PAYING} className="w-[88px] shrink-0" label={`A ${NAME} aponta o celular para o QR code`} still={0} />
      </div>
      <div>
        <button className="btn-ink w-full md:w-auto" onClick={copy}>
          <IconCopy width={18} height={18} /> {copied ? "Copiado, cole no banco" : "Copiar código PIX"}
        </button>
        <span className="sr-only" role="status">{copied ? "Código PIX copiado." : ""}</span>
        <textarea readOnly value={payload} className="field mt-3 h-[4.6rem] break-all font-type text-[15px] md:h-28" onFocus={(e) => e.currentTarget.select()} aria-label="Código PIX copia e cola" />
        <p className="mt-5 text-[16px] font-semibold md:hidden">Vai pagar por outro aparelho? Aponte a câmera:</p>
      </div>
    </div>
  );
}

const WHEN: Record<OrderStatus, string> = { aguardando: "Pedido reaberto", pago: "PIX conferido pela loja", enviado: "Saiu da loja", cancelado: "Pedido cancelado", expirado: "Prazo do PIX acabou" };
const at = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Everything that happened to the order, newest first. Only what was recorded: older orders show less. */
function Diary({ order }: { order: Order }) {
  const moves = [{ text: "Pedido fechado, peças guardadas", at: order.createdAt }, ...(order.moves ?? []).map((m) => ({ text: WHEN[m.to], at: m.at })), ...(order.status === "expirado" ? [{ text: WHEN.expirado, at: order.expiresAt }] : [])].reverse();
  return (
    <section aria-labelledby="andamento" className="mt-10">
      <h2 id="andamento" className="display text-3xl">Andamento</h2>
      <ol className="diary mt-5">
        {moves.map((m, i) => (
          <li key={m.at + m.text} className="relative pb-6 pl-10 text-[17px] last:pb-0">
            <span className={i ? "" : "font-bold"}>{m.text}</span>
            <time dateTime={m.at} className="block text-[15px] text-ink/85">{at(m.at)}</time>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** How to reach the shop, as it should be read in a sentence. While it is empty no page promises a contact. */
const CONTACT: string = import.meta.env.VITE_STORE_CONTACT?.trim() ?? "";

const stampKey = (id: string) => `garimpario:carimbo:${id}`;
function wasStamped(id: string): boolean {
  try {
    return sessionStorage.getItem(stampKey(id)) === "1";
  } catch {
    return true; // storage blocked: the ink is simply dry already
  }
}
function markStamped(id: string) {
  try {
    sessionStorage.setItem(stampKey(id), "1");
  } catch {
    // storage blocked: nothing to remember
  }
}

/** Where the thread of the checkout is: at the PIX, at the parcel, or past it. */
const SEWN = { aguardando: 2, pago: 3, enviado: 3.5 };

export default function OrderPage() {
  const { id = "" } = useParams();
  const me = useMe();
  const order = useOrder(id);
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const status = order.data?.status;
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh === true;
  // the stamp falls once: when the PIX is confirmed while the page is open, or on the first look after that
  const [strike, setStrike] = useState<boolean | null>(null);
  if (strike === null && status) setStrike(status === "pago" && !wasStamped(id));
  if (strike === false && status === "pago" && !wasStamped(id)) setStrike(true);
  // the receipt or the stamp has the stage; Filó speaks when it is over
  const [over, setOver] = useState(false);
  const staged = fresh || strike === true;
  useFiloLine(status === "aguardando" && !fresh ? LINES.orderWaiting : status === "pago" ? LINES.orderPaid : null, Boolean(status) && (!staged || over));
  // she gets out of the way, and takes the line of the last page with her
  useEffect(() => {
    if (staged) tellFilo({ type: "page", line: null });
  }, [staged]);
  // the peak of the whole purchase is never left below the fold
  useEffect(() => {
    if (strike) document.querySelector(".stamp")?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [strike]);
  const done = useCallback(() => {
    setOver(true);
    if (status === "pago") markStamped(id);
    else if (fresh) tellFilo({ type: "orderDone", line: LINES.orderDone });
  }, [status, fresh, id]);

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
      <Seo {...ORDER_PAGE} path={`/pedido/${id}`} />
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

          {order.data.status in SEWN && <Sewing at={SEWN[order.data.status as keyof typeof SEWN]} />}

          <div className="mt-14 grid items-start gap-x-10 gap-y-14 md:grid-cols-12">
          <div className="min-w-0 md:col-span-7">
          {order.data.status === "expirado" && (
            <div className="panel p-6 md:p-8">
              <p className="text-[17px]">Passaram 2 horas sem PIX e as peças voltaram pra arara. Se você já pagou, o pedido ainda pode ser confirmado se ninguém levou as peças.{CONTACT && ` Fale com a loja antes de pagar de novo: ${CONTACT}.`}</p>
              <Link to="/arara" className="btn-ink mt-5">Ver se ainda estão lá</Link>
            </div>
          )}

          {order.data.status === "aguardando" && (
            <section data-perch="0.92" className="panel mt-6 p-6 md:p-8" aria-labelledby="pagar">
              <h2 id="pagar" className="display text-3xl">Pague {formatBRL(order.data.total)} com PIX</h2>
              {order.data.pix ? (
                <>
                  <p className="mb-6 mt-3 max-w-xl text-[17px]">
                    Pague no app do banco. A loja confere o depósito na mão e esta página muda sozinha. As peças ficam guardadas até {at(order.data.expiresAt)}.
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

          {["pago", "enviado"].includes(order.data.status) && (
            <div className="panel p-6 md:p-8">
              <p className="text-[17px]">{order.data.status === "pago" ? "A loja achou o seu PIX no extrato. Agora embrulha e combina o frete com você pelo telefone do pedido." : "As peças já saíram da loja. Se alguma coisa não servir, dá pra desistir até 7 dias depois de receber."}</p>
              {order.data.tracking && <p className="mt-4 border-y-2 border-dashed border-ink/30 py-3 text-[17px]">Código de rastreio: <strong className="font-type text-[19px]">{order.data.tracking}</strong></p>}
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
                <Link to="/arara" className="btn-ink">Voltar pra arara</Link>
                <Link to="/minha-conta#figurinhas" className="btn-quiet">Ver no caderno de figurinhas</Link>
              </div>
            </div>
          )}
          {order.data.status === "cancelado" && (
            <div className="panel p-6 md:p-8">
              <p className="text-[17px]">As peças voltaram pra arara. Se foi sem querer, elas ainda podem estar lá.</p>
              <Link to="/arara" className="btn-ink mt-5">Ver a arara</Link>
            </div>
          )}
          <Diary order={order.data} />
          </div>
          {/* on a phone the stamp falls where the visitor is looking */}
          <div className={`min-w-0 md:col-span-5 ${status === "pago" ? "max-md:order-first" : ""}`}>
            <Receipt key={order.data.id} order={order.data} print={fresh && order.data.status === "aguardando"} strike={strike === true} onDone={done} />
            {strike === true && (
              <div className="relative mx-auto mt-2 h-[150px] w-full max-w-[20rem] overflow-hidden" aria-hidden>
                <FiloScene script={paid(order.data.items.map((i) => topOf(i.image ? [i.image] : [])).find(Boolean) ?? "tee")} className="absolute bottom-0 left-[30%] h-full" still={3} />
              </div>
            )}
          </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
