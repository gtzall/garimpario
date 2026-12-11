import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CONDITION_LABEL, ORDER_STATUS_LABEL, VIBE_LABEL, formatBRL, type Category, type Condition, type Order, type OrderStatus, type Product, type Vibe } from "@shared/types";
import { parseReais } from "@/lib/parse";
import { api, useAdminOrders, useAdminSettings, useCatalog, useMe } from "@/lib/api";
import { ProductCard } from "@/components/ProductCard";
import { Seo } from "@/components/Seo";
import { IconClose, IconGrip, IconPlus, IconTrash, IconUpload } from "@/components/Icons";
import { StatusPill } from "./OrderPage";

type ProductInput = Omit<Product, "id" | "createdAt" | "test">;

const toInput = (p: Product): ProductInput => ({
  title: p.title, description: p.description, price: p.price, originalPrice: p.originalPrice, condition: p.condition, size: p.size,
  brand: p.brand, categoryId: p.categoryId, vibe: p.vibe, images: p.images, featured: p.featured, status: p.status,
});

const reais = (cents: number | null) => (cents == null ? "" : (cents / 100).toFixed(2).replace(".", ","));

// ---------- auth gate ----------

function Credentials({ title, intro, endpoint, cta }: { title: string; intro: string; endpoint: string; cta: string }) {
  const qc = useQueryClient();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const setup = endpoint.endsWith("setup");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (setup && f.get("password") !== f.get("confirm")) return setError("As duas senhas não batem.");
    setBusy(true);
    setError("");
    try {
      await api(endpoint, { method: "POST", json: { email: String(f.get("email")), password: String(f.get("password")) } });
      await qc.invalidateQueries();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="container grid min-h-[70dvh] items-center gap-10 py-14 md:grid-cols-2">
      <div>
        <h1 className="display text-6xl md:text-8xl">{title}</h1>
        <p className="mt-5 max-w-md text-[17px] text-ink/75">{intro}</p>
      </div>
      <form onSubmit={submit} className="space-y-5 bg-paper p-6 md:p-10">
        <label className="block">
          <span className="label">E-mail</span>
          <input className="field" name="email" type="email" required autoComplete="username" />
        </label>
        <label className="block">
          <span className="label">Senha</span>
          <input className="field" name="password" type="password" required minLength={setup ? 10 : 1} autoComplete={setup ? "new-password" : "current-password"} />
          {setup && <span className="mt-1.5 block text-[13px] text-ink/60">Pelo menos 10 caracteres. Você escolhe; ninguém mais sabe.</span>}
        </label>
        {setup && (
          <label className="block">
            <span className="label">Repita a senha</span>
            <input className="field" name="confirm" type="password" required autoComplete="new-password" />
          </label>
        )}
        {error && <p role="alert" className="border-l-4 border-stamp bg-stamp/5 px-3 py-2 text-[15px] text-stamp">{error}</p>}
        <button className="btn-ink w-full" disabled={busy}>{busy ? "Um segundo..." : cta}</button>
      </form>
    </div>
  );
}

export default function Admin() {
  const status = useQuery({ queryKey: ["admin-status"], queryFn: () => api<{ adminExists: boolean }>("/admin/status") });
  const me = useMe();
  const seo = <Seo title="Administração" description="Área do administrador." path="/admin" noindex />;

  if (status.isLoading || me.isLoading) return <div className="container pt-16">{seo}<div className="skeleton h-20 w-1/2" /></div>;
  if (status.isError) return <div className="container pt-16">{seo}<p className="display text-4xl">Não deu pra falar com o servidor.</p></div>;
  if (!status.data?.adminExists)
    return (
      <>
        {seo}
        <Credentials title="Criar administrador" intro="Primeira visita. Cria a conta de quem cuida da loja. Depois disso, essa tela fecha pra sempre e só entra com essa senha." endpoint="/admin/setup" cta="Criar administrador" />
      </>
    );
  if (!me.data?.admin)
    return (
      <>
        {seo}
        <Credentials title="Bastidor." intro="Área de quem cuida da loja." endpoint="/admin/login" cta="Entrar" />
      </>
    );
  return (
    <>
      {seo}
      <Dashboard />
    </>
  );
}

// ---------- dashboard ----------

const TABS = [
  { id: "pecas", label: "Peças" },
  { id: "pedidos", label: "Pedidos" },
  { id: "categorias", label: "Categorias" },
  { id: "pix", label: "PIX" },
] as const;

function Dashboard() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("pecas");
  const qc = useQueryClient();
  const logout = async () => {
    await api("/admin/logout", { method: "POST" });
    await qc.invalidateQueries();
  };
  return (
    <div className="container pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-5xl md:text-7xl">Bastidor</h1>
        <button className="btn-quiet" onClick={logout}>Sair do admin</button>
      </div>
      <div role="tablist" aria-label="Seções" className="mt-6 flex gap-6 overflow-x-auto border-b border-ink/15">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`painel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`-mb-px min-h-11 border-b-[3px] text-lg font-semibold ${tab === t.id ? "border-ink" : "border-transparent text-ink/55 hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`painel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-8">
        {tab === "pecas" && <ProductsPanel />}
        {tab === "pedidos" && <OrdersPanel />}
        {tab === "categorias" && <CategoriesPanel />}
        {tab === "pix" && <PixPanel />}
      </div>
    </div>
  );
}

// ---------- products ----------

function useSaveProduct() {
  const qc = useQueryClient();
  return async (id: string | null, input: ProductInput) => {
    const saved = await api<Product>(id ? `/admin/products/${id}` : "/admin/products", { method: id ? "PUT" : "POST", json: input });
    await qc.invalidateQueries({ queryKey: ["catalog"] });
    return saved;
  };
}

function InlineText({ value, label, onSave, className = "" }: { value: string; label: string; onSave: (v: string) => Promise<void>; className?: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = async () => {
    if (v.trim() === value) return;
    try {
      await onSave(v.trim());
    } catch (e) {
      toast.error((e as Error).message);
      setV(value);
    }
  };
  return (
    <input
      aria-label={label}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setV(value);
      }}
      className={`w-full rounded-[2px] border border-transparent bg-transparent px-2 py-1.5 hover:border-ink/20 focus:border-ink focus:bg-paper focus:outline-none ${className}`}
    />
  );
}

function ProductsPanel() {
  const { data, isLoading, isError, refetch } = useCatalog();
  const save = useSaveProduct();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [q, setQ] = useState("");

  if (isLoading) return <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-20" />)}</div>;
  if (isError || !data) return <div className="bg-paper p-6"><p className="font-semibold">Não deu pra carregar as peças.</p><button className="btn-line mt-4" onClick={() => refetch()}>Tentar de novo</button></div>;

  const list = data.products.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()));
  const patch = (p: Product, change: Partial<ProductInput>) => save(p.id, { ...toInput(p), ...change }).then(() => undefined);
  const remove = async (p: Product) => {
    try {
      await api(`/admin/products/${p.id}`, { method: "DELETE" });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      toast.success(`"${p.title}" apagada.`);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setConfirmDelete(null);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-ink" onClick={() => setEditing("new")}><IconPlus width={18} height={18} /> Nova peça</button>
        <input className="field max-w-xs" type="search" placeholder="Achar peça pelo nome" aria-label="Achar peça pelo nome" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-[14px] text-ink/65">{data.products.length} peças, {data.products.filter((p) => p.status === "available").length} disponíveis</span>
      </div>
      <p className="mt-3 text-[14px] text-ink/65">Clique no nome ou no preço pra mudar ali mesmo. Enter salva, Esc desfaz.</p>

      {data.products.length === 0 ? (
        <div className="mt-6 bg-paper px-6 py-14 text-center">
          <p className="display text-4xl">Arara vazia.</p>
          <p className="mx-auto mt-2 max-w-sm text-ink/70">Cadastre a primeira peça. Dá pra subir várias fotos e arrastar pra escolher a capa.</p>
          <button className="btn-ink mt-6" onClick={() => setEditing("new")}>Cadastrar peça</button>
        </div>
      ) : list.length === 0 ? (
        <p className="mt-6 bg-paper p-6">Nenhuma peça com esse nome.</p>
      ) : (
        <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/15">
          {list.map((p) => (
            <li key={p.id} className="grid grid-cols-[56px_1fr_auto] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[56px_1fr_140px_150px_110px_auto]">
              <button onClick={() => setEditing(p)} className="h-[70px] w-14 overflow-hidden bg-paper" aria-label={`Editar ${p.title}`}>
                {p.images[0] ? <img src={p.images[0]} alt="" className="h-full w-full object-cover" /> : <span className="text-[11px] text-ink/50">sem foto</span>}
              </button>
              <div className="min-w-0">
                <InlineText value={p.title} label={`Nome de ${p.title}`} className="font-semibold" onSave={(v) => patch(p, { title: v })} />
                <span className="px-2 text-[13px] text-ink/60">{data.categories.find((c) => c.id === p.categoryId)?.name}{p.size ? `, ${p.size}` : ""}{p.test ? ", teste" : ""}</span>
              </div>
              <div className="col-start-2 flex items-center md:col-start-auto">
                <span className="text-[14px] text-ink/60">R$</span>
                <InlineText
                  value={reais(p.price)}
                  label={`Preço de ${p.title}`}
                  className="font-bold tabular-nums"
                  onSave={async (v) => {
                    const cents = parseReais(v);
                    if (Number.isNaN(cents)) throw new Error("Preço inválido. Use algo como 69,90.");
                    await patch(p, { price: cents });
                  }}
                />
              </div>
              <button
                onClick={() => patch(p, { status: p.status === "available" ? "sold" : "available" }).catch((e) => toast.error(e.message))}
                className={`col-start-2 min-h-10 w-fit rounded-[2px] px-3 text-[14px] font-semibold md:col-start-auto ${p.status === "available" ? "bg-bottle text-linen" : "bg-stamp/15 text-stamp"}`}
                aria-label={`${p.title}: ${p.status === "available" ? "disponível" : "vendida"}. Clique pra trocar.`}
              >
                {p.status === "available" ? "Disponível" : "Vendida"}
              </button>
              <label className="col-start-2 flex min-h-10 items-center gap-2 text-[14px] md:col-start-auto">
                <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--ink))]" checked={p.featured} onChange={(e) => patch(p, { featured: e.target.checked }).catch((er) => toast.error(er.message))} />
                Destaque
              </label>
              <div className="col-start-3 row-start-1 flex items-center gap-1 md:col-start-auto md:row-start-auto">
                {confirmDelete === p.id ? (
                  <span className="flex items-center gap-2 text-[14px]">
                    Apagar?
                    <button className="min-h-10 px-2 font-semibold text-stamp underline" onClick={() => remove(p)}>Sim</button>
                    <button className="min-h-10 px-2 underline" onClick={() => setConfirmDelete(null)}>Não</button>
                  </span>
                ) : (
                  <>
                    <button className="btn-line min-h-10 px-3 py-1 text-[14px]" onClick={() => setEditing(p)}>Editar</button>
                    <button className="inline-flex h-10 w-10 items-center justify-center text-ink/60 hover:text-stamp" aria-label={`Apagar ${p.title}`} onClick={() => setConfirmDelete(p.id)}>
                      <IconTrash width={18} height={18} />
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Editor
          product={editing === "new" ? null : editing}
          categories={data.categories}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            await save(editing === "new" ? null : editing.id, input);
            toast.success(editing === "new" ? "Peça cadastrada." : "Peça salva.");
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

/** Downscales on the client so uploads stay well under the 4 MB function limit. */
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
  if (!blob || blob.type !== "image/webp") return new Promise((r, j) => canvas.toBlob((b) => (b ? r(b) : j(new Error("Não deu pra ler a foto."))), "image/jpeg", 0.86));
  return blob;
}

function Photos({ images, onChange }: { images: string[]; onChange: (next: string[]) => void }) {
  const [uploading, setUploading] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    setUploading(list.length);
    const urls: string[] = [];
    for (const f of list) {
      try {
        const blob = await compress(f);
        const { url } = await api<{ url: string }>("/admin/upload", { method: "POST", headers: { "content-type": blob.type }, body: blob });
        urls.push(url);
      } catch (e) {
        toast.error(`${f.name}: ${(e as Error).message}`);
      }
      setUploading((n) => n - 1);
    }
    onChange([...images, ...urls]);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    onChange(next);
  };

  return (
    <div>
      <span className="label">Fotos</span>
      <ul className="flex flex-wrap gap-3">
        {images.map((src, i) => (
          <li
            key={src + i}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag !== null) move(drag, i);
              setDrag(null);
            }}
            onDragEnd={() => setDrag(null)}
            className={`group relative w-24 cursor-grab bg-paper active:cursor-grabbing ${drag === i ? "opacity-40" : ""}`}
          >
            <img src={src} alt={`Foto ${i + 1}`} className="aspect-[4/5] w-full object-cover" draggable={false} />
            {i === 0 && <span className="absolute left-0 top-0 bg-ink px-1.5 text-[11px] font-semibold text-paper">capa</span>}
            <span className="absolute right-0 top-0 bg-paper/90 p-0.5" aria-hidden><IconGrip width={16} height={16} /></span>
            <div className="flex justify-between text-[12px]">
              <button type="button" className="min-h-8 px-1 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Mover foto ${i + 1} pra antes`}>antes</button>
              <button type="button" className="min-h-8 px-1 text-stamp" onClick={() => onChange(images.filter((_, j) => j !== i))} aria-label={`Tirar foto ${i + 1}`}>tirar</button>
              <button type="button" className="min-h-8 px-1 disabled:opacity-30" disabled={i === images.length - 1} onClick={() => move(i, i + 1)} aria-label={`Mover foto ${i + 1} pra depois`}>depois</button>
            </div>
          </li>
        ))}
        {Array.from({ length: uploading }, (_, i) => <li key={`u${i}`} className="skeleton aspect-[4/5] w-24" aria-label="Enviando foto" />)}
        <li>
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files);
            }}
            className="flex aspect-[4/5] w-24 flex-col items-center justify-center gap-1 border-2 border-dashed border-ink/30 text-[13px] hover:border-ink"
          >
            <IconUpload />
            Subir fotos
          </button>
        </li>
      </ul>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
      <p className="mt-2 text-[13px] text-ink/60">Arraste pra reordenar. A primeira é a capa. JPG, PNG ou WebP; a gente reduz antes de enviar.</p>
    </div>
  );
}

function Editor({ product, categories, onClose, onSave }: { product: Product | null; categories: Category[]; onClose: () => void; onSave: (i: ProductInput) => Promise<void> }) {
  const [f, setF] = useState<ProductInput>(
    product
      ? toInput(product)
      : { title: "", description: "", price: 0, originalPrice: null, condition: "boa", size: "", brand: "", categoryId: categories[0]?.id ?? "", vibe: null, images: [], featured: false, status: "available" },
  );
  const [price, setPrice] = useState(product ? reais(product.price) : "");
  const [original, setOriginal] = useState(product ? reais(product.originalPrice) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const cents = parseReais(price);
  const originalCents = original.trim() ? parseReais(original) : null;
  const preview: Product = { ...f, price: Number.isNaN(cents) ? 0 : cents, originalPrice: originalCents && !Number.isNaN(originalCents) ? originalCents : null, id: "preview", createdAt: "", title: f.title || "Nome da peça" };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (Number.isNaN(cents)) return setError("Preço inválido. Use algo como 69,90.");
    if (originalCents !== null && Number.isNaN(originalCents)) return setError("Preço de novo inválido.");
    setBusy(true);
    setError("");
    try {
      await onSave({ ...f, price: cents, originalPrice: originalCents });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="editor-titulo" className="flex h-dvh w-full max-w-5xl flex-col overflow-y-auto bg-linen" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ink/15 bg-linen px-5 py-3 md:px-8">
          <h2 id="editor-titulo" className="display text-3xl">{product ? "Editar peça" : "Nova peça"}</h2>
          <button className="inline-flex h-11 w-11 items-center justify-center" onClick={onClose} aria-label="Fechar" autoFocus><IconClose /></button>
        </div>
        <form onSubmit={submit} className="grid flex-1 gap-8 px-5 py-6 md:grid-cols-[1fr_260px] md:px-8">
          <div className="space-y-5">
            <label className="block">
              <span className="label">Nome</span>
              <input className="field" required maxLength={120} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Camisa de linho mostarda" />
            </label>
            <label className="block">
              <span className="label">Descrição, com os defeitos</span>
              <textarea className="field min-h-28" maxLength={2000} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Tecido, caimento, e o que tiver de marca de uso." />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="label">Preço (R$)</span>
                <input className="field" required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="69,90" aria-invalid={price !== "" && Number.isNaN(cents)} />
              </label>
              <label className="block">
                <span className="label">Quanto custa nova (R$)</span>
                <input className="field" inputMode="decimal" value={original} onChange={(e) => setOriginal(e.target.value)} placeholder="opcional" />
              </label>
              <label className="block">
                <span className="label">Categoria</span>
                <select className="field" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="label">Estado</span>
                <select className="field" value={f.condition} onChange={(e) => set("condition", e.target.value as Condition)}>
                  {Object.entries(CONDITION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="label">Tamanho</span>
                <input className="field" maxLength={20} value={f.size} onChange={(e) => set("size", e.target.value)} placeholder="M, 40, Único" />
              </label>
              <label className="block">
                <span className="label">Marca</span>
                <input className="field" maxLength={60} value={f.brand} onChange={(e) => set("brand", e.target.value)} placeholder="Sem etiqueta" />
              </label>
              <label className="block">
                <span className="label">Vibe (usada no garimpo guiado)</span>
                <select className="field" value={f.vibe ?? ""} onChange={(e) => set("vibe", (e.target.value || null) as Vibe | null)}>
                  <option value="">Nenhuma</option>
                  {Object.entries(VIBE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="label">Situação</span>
                <select className="field" value={f.status} onChange={(e) => set("status", e.target.value as Product["status"])}>
                  <option value="available">Disponível</option>
                  <option value="sold">Vendida</option>
                </select>
              </label>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-[15px]">
              <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--ink))]" checked={f.featured} onChange={(e) => set("featured", e.target.checked)} />
              Destaque na página inicial
            </label>
            <Photos images={f.images} onChange={(images) => set("images", images)} />
            {error && <p role="alert" className="border-l-4 border-stamp bg-stamp/5 px-3 py-2 text-[15px] text-stamp">{error}</p>}
            <div className="flex gap-3 pb-6">
              <button className="btn-ink" disabled={busy}>{busy ? "Salvando..." : product ? "Salvar" : "Cadastrar"}</button>
              <button type="button" className="btn-line" onClick={onClose}>Cancelar</button>
            </div>
          </div>
          <aside aria-label="Prévia" className="md:sticky md:top-20 md:self-start">
            <p className="label">Como aparece na arara</p>
            <ProductCard product={preview} asLink={false} />
          </aside>
        </form>
      </div>
    </div>
  );
}

// ---------- orders ----------

function OrdersPanel() {
  const orders = useAdminOrders();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const setStatus = async (o: Order, status: OrderStatus) => {
    setBusy(o.id);
    try {
      await api(`/admin/orders/${o.id}`, { method: "PATCH", json: { status } });
      await qc.invalidateQueries({ queryKey: ["admin-orders"] });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      toast.success(`Pedido ${o.code}: ${ORDER_STATUS_LABEL[status].toLowerCase()}.`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (orders.isLoading) return <div className="space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="skeleton h-32" />)}</div>;
  if (orders.isError) return <div className="bg-paper p-6"><p className="font-semibold">Não deu pra carregar os pedidos.</p><button className="btn-line mt-4" onClick={() => orders.refetch()}>Tentar de novo</button></div>;
  if (!orders.data?.length)
    return (
      <div className="bg-paper px-6 py-14 text-center">
        <p className="display text-4xl">Nenhum pedido ainda.</p>
        <p className="mx-auto mt-2 max-w-sm text-ink/70">Quando alguém fechar uma sacola, o pedido aparece aqui pra você conferir o PIX e marcar como pago.</p>
      </div>
    );

  return (
    <ul className="space-y-4">
      {orders.data.map((o) => (
        <li key={o.id} className="bg-paper p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-lg font-bold">{o.code}</span>
            <StatusPill status={o.status} />
            <span className="text-[14px] text-ink/65">{new Date(o.createdAt).toLocaleString("pt-BR")}</span>
            <span className="ml-auto text-lg font-bold">{formatBRL(o.total)}</span>
          </div>
          <p className="mt-2 text-[15px]">{o.items.map((i) => i.title).join(", ")}</p>
          <p className="mt-1 text-[14px] text-ink/70">{o.shipping.name}, {o.shipping.phone}. {o.shipping.address}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {o.status === "aguardando" && (
              <>
                <button className="btn-ink min-h-10 py-2" disabled={busy === o.id} onClick={() => setStatus(o, "pago")}>PIX caiu, marcar pago</button>
                <button className="btn-line min-h-10 py-2" disabled={busy === o.id} onClick={() => setStatus(o, "cancelado")}>Cancelar e devolver peças</button>
              </>
            )}
            {o.status === "pago" && <button className="btn-ink min-h-10 py-2" disabled={busy === o.id} onClick={() => setStatus(o, "enviado")}>Marcar enviado</button>}
            {o.status === "cancelado" && <button className="btn-line min-h-10 py-2" disabled={busy === o.id} onClick={() => setStatus(o, "aguardando")}>Reabrir</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ---------- categories ----------

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

function CategoriesPanel() {
  const { data } = useCatalog();
  const qc = useQueryClient();
  const [list, setList] = useState<Category[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const cats = list ?? data?.categories ?? [];
  const dirty = list !== null;

  const persist = async () => {
    setBusy(true);
    try {
      await api("/admin/categories", { method: "PUT", json: { categories: cats } });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      setList(null);
      toast.success("Categorias salvas.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl">
      <ul className="divide-y divide-ink/10 border-y border-ink/15">
        {cats.map((c, i) => (
          <li key={c.id} className="flex items-center gap-3 py-2">
            <input className="field" aria-label={`Nome da categoria ${c.name}`} value={c.name} onChange={(e) => setList(cats.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <span className="w-14 text-right text-[13px] text-ink/60">{data?.products.filter((p) => p.categoryId === c.id).length ?? 0} peças</span>
            <button className="inline-flex h-11 w-11 items-center justify-center text-ink/60 hover:text-stamp" aria-label={`Apagar categoria ${c.name}`} onClick={() => setList(cats.filter((_, j) => j !== i))}>
              <IconTrash width={18} height={18} />
            </button>
          </li>
        ))}
        {cats.length === 0 && <li className="py-6 text-ink/70">Nenhuma categoria. Crie a primeira abaixo.</li>}
      </ul>
      <form
        className="mt-4 flex gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const id = slug(name);
          if (!id || cats.some((c) => c.id === id)) return toast.error("Nome vazio ou repetido.");
          setList([...cats, { id, name: name.trim() }]);
          setName("");
        }}
      >
        <input className="field" placeholder="Nova categoria" aria-label="Nova categoria" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <button className="btn-line">Adicionar</button>
      </form>
      <p className="mt-3 text-[13px] text-ink/60">Categoria com peça dentro não pode ser apagada; mude as peças de gaveta antes.</p>
      {dirty && (
        <div className="mt-6 flex gap-3">
          <button className="btn-ink" onClick={persist} disabled={busy}>{busy ? "Salvando..." : "Salvar categorias"}</button>
          <button className="btn-quiet" onClick={() => setList(null)}>Descartar</button>
        </div>
      )}
    </div>
  );
}

// ---------- pix ----------

function PixPanel() {
  const settings = useAdminSettings();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (settings.isLoading) return <div className="skeleton h-60 max-w-xl" />;
  if (settings.isError || !settings.data) return <p className="bg-paper p-6">Não deu pra carregar a configuração.</p>;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await api("/admin/settings", { method: "PUT", json: { pixKey: String(f.get("pixKey")), pixName: String(f.get("pixName")), pixCity: String(f.get("pixCity")) } });
      await qc.invalidateQueries({ queryKey: ["admin-settings"] });
      toast.success("PIX salvo. Os próximos pedidos já usam essa chave.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="max-w-xl space-y-5">
      <label className="block">
        <span className="label">Chave PIX</span>
        <input className="field" name="pixKey" defaultValue={settings.data.pixKey} maxLength={77} placeholder="e-mail, CPF, CNPJ, +55 celular ou chave aleatória" />
        <span className="mt-1.5 block text-[13px] text-ink/60">Celular: escreva com +55 na frente, pra não confundir com CPF.</span>
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="label">Nome do recebedor</span>
          <input className="field" name="pixName" required defaultValue={settings.data.pixName} maxLength={25} />
        </label>
        <label className="block">
          <span className="label">Cidade</span>
          <input className="field" name="pixCity" required defaultValue={settings.data.pixCity} maxLength={15} />
        </label>
      </div>
      <button className="btn-ink" disabled={busy}>{busy ? "Salvando..." : "Salvar PIX"}</button>
      <p className="text-[13px] text-ink/60">
        A chave vai dentro do código PIX que o cliente vê no pedido. Pedidos antigos continuam com a chave de quando foram feitos. <Link to="/termos" className="underline">Termos</Link>
      </p>
    </form>
  );
}
