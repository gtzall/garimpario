import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api, useMe } from "@/lib/api";
import { Seo } from "@/components/Seo";
import { safeReturn } from "@/lib/parse";


export default function AuthPage() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<"entrar" | "criar">(params.get("modo") === "criar" ? "criar" : "entrar");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useMe();
  const back = safeReturn(params.get("volta"));

  if (me.data?.user) return <Navigate to={back} replace />;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const payload = { email: String(form.get("email")), password: String(form.get("password")) };
      if (mode === "criar") await api("/auth/signup", { method: "POST", json: { ...payload, name: String(form.get("name")) } });
      else await api("/auth/login", { method: "POST", json: payload });
      await qc.invalidateQueries();
      navigate(back, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container grid min-h-[70dvh] items-center gap-12 py-14 md:grid-cols-2">
      <Seo title={mode === "criar" ? "Criar conta" : "Entrar"} description="Entre ou crie sua conta no Garimpário pra usar a sacola e acompanhar pedidos." path="/entrar" noindex />
      <div>
        <h1 className="display text-6xl md:text-8xl">{mode === "criar" ? "Cria tua conta." : "Oi de novo."}</h1>
        <p className="mt-5 max-w-md text-[17px] text-ink/75">
          A conta guarda sua sacola e seus pedidos. A gente pede só nome, e-mail e senha. Endereço só na hora de fechar o pedido.
        </p>
      </div>
      <div className="bg-paper p-6 md:p-10">
        <div className="mb-8 flex gap-6" role="tablist" aria-label="Entrar ou criar conta">
          {(["entrar", "criar"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setError("");
              }}
              className={`min-h-11 text-lg font-semibold underline-offset-8 decoration-2 ${mode === m ? "underline" : "text-ink/55 hover:text-ink"}`}
            >
              {m === "entrar" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-5" noValidate={false}>
          {mode === "criar" && (
            <label className="block">
              <span className="label">Nome</span>
              <input className="field" name="name" autoComplete="name" required minLength={2} maxLength={80} />
            </label>
          )}
          <label className="block">
            <span className="label">E-mail</span>
            <input className="field" name="email" type="email" autoComplete="email" required maxLength={120} />
          </label>
          <label className="block">
            <span className="label">Senha</span>
            <input className="field" name="password" type="password" autoComplete={mode === "criar" ? "new-password" : "current-password"} required minLength={mode === "criar" ? 8 : 1} />
            {mode === "criar" && <span className="mt-1.5 block text-[13px] text-ink/60">Pelo menos 8 caracteres.</span>}
          </label>
          {error && (
            <p role="alert" className="border-l-4 border-stamp bg-stamp/5 px-3 py-2 text-[15px] text-stamp">
              {error}
            </p>
          )}
          <button className="btn-ink w-full" disabled={busy}>
            {busy ? "Um segundo..." : mode === "criar" ? "Criar conta" : "Entrar"}
          </button>
        </form>
        <p className="mt-6 text-[13px] text-ink/60">
          Ao criar conta você concorda com os <Link to="/termos" className="underline">termos</Link> e a <Link to="/privacidade" className="underline">política de privacidade</Link>.
        </p>
      </div>
    </div>
  );
}
