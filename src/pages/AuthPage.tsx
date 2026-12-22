import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { PAGES } from "@shared/pages";
import { api, guestBag, mergeBag, useMe } from "@/lib/api";
import { Seo } from "@/components/Seo";
import { safeReturn } from "@/lib/parse";
import { LINES } from "@/lib/filo";
import { tellFilo, useFiloLine } from "@/lib/filoStore";

export default function AuthPage() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<"entrar" | "criar">(params.get("modo") === "criar" ? "criar" : "entrar");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useMe();
  useFiloLine(LINES.login);
  const waiting = guestBag.use().length;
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
      // before the next page is drawn, so the bag is already full there; if it fails, Layout tries again
      await mergeBag(qc).catch(() => undefined);
      await qc.invalidateQueries();
      navigate(back, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container pb-4 pt-8 md:pt-12">
      <Seo {...PAGES["/entrar"]} title={mode === "criar" ? "Criar conta" : "Entrar"} path="/entrar" />
      <h1 data-behind className="display whitespace-nowrap text-[clamp(3.1rem,15.4vw,15.5rem)] leading-[0.86]">{mode === "criar" ? "Conta nova." : "Oi de novo."}</h1>
      <div className="mt-20 md:relative md:z-10 md:mt-[4.75rem] md:ml-[38%] md:max-w-[34rem]">
      <div data-perch="0.88" className="panel p-6 shadow-[0_24px_30px_-18px_rgb(var(--night)/.6)] md:p-10">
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
              className={`min-h-11 text-lg font-semibold underline-offset-8 decoration-2 ${mode === m ? "underline" : "text-ink/80 hover:text-ink"}`}
            >
              {m === "entrar" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>
        {waiting > 0 && <p className="-mt-3 mb-6 text-[17px]">{waiting === 1 ? "A peça da sua sacola entra" : `As ${waiting} peças da sua sacola entram`} na conta com você.</p>}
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
            <input className="field" name="password" type="password" onFocus={() => tellFilo({ type: "idle" })} onBlur={() => tellFilo({ type: "wake" })} autoComplete={mode === "criar" ? "new-password" : "current-password"} required minLength={mode === "criar" ? 8 : 1} />
            {mode === "criar" && <span className="mt-1.5 block text-[15px] text-ink/80">Pelo menos 8 caracteres.</span>}
          </label>
          {error && (
            <p role="alert" className="error-note">
              {error}
            </p>
          )}
          <button className="btn-ink w-full" disabled={busy}>
            {busy ? "Um segundo…" : mode === "criar" ? "Criar conta" : "Entrar"}
          </button>
        </form>
        <p className="mt-6 text-[15px]">
          A conta guarda sua sacola e seus pedidos. Endereço só na hora de fechar. Ao criar conta você concorda com os <Link to="/termos" className="underline">termos</Link> e a <Link to="/privacidade" className="underline">política de privacidade</Link>.
        </p>
      </div>
      </div>
    </div>
  );
}
