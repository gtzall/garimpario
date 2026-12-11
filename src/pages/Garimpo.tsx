import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { formatBRL, type Product, type Vibe } from "@shared/types";
import { useCatalog } from "@/lib/api";
import { pickRack, type Answers, type Budget, type SizeAnswer, type Want } from "@/lib/garimpo";
import { IconClose } from "@/components/Icons";
import { PriceTag } from "@/components/ProductCard";
import { Seo } from "@/components/Seo";

const EASE = [0.22, 1, 0.36, 1] as const;
/** Line drawings used as moving props in the guided onboarding. */
const PROPS: Record<string, JSX.Element> = {
  roupas: <path d="M12 8.6V7.4a2 2 0 1 0-2-2M12 8.6 2.8 15.6c-.6.5-.3 1.4.5 1.4h17.4c.8 0 1.1-.9.5-1.4z" />,
  acessorios: <><path d="M4.5 9.5h15l-1 10h-13z" /><path d="M8.5 9.5c0-3 1.5-5 3.5-5s3.5 2 3.5 5" /></>,
  livros: <><path d="M4 5.5c3-.8 5.5-.5 8 1.2 2.5-1.7 5-2 8-1.2v13c-3-.8-5.5-.5-8 1.2-2.5-1.7-5-2-8-1.2z" /><path d="M12 6.7v13.2" /></>,
  decoracao: <><path d="M9 3.5h6M9.8 3.5c0 2.6-3.8 4-3.8 9 0 4.5 2.6 8 6 8s6-3.5 6-8c0-5-3.8-6.4-3.8-9" /></>,
  tudo: <><circle cx="12" cy="12" r="7.5" /><path d="M12 7.5v4.5l3 2" /></>,
};

const STORE_KEY = "gp-garimpo-v1";

type SceneId = "intro" | "want" | "size" | "budget" | "vibe" | "final";

interface Option<T> {
  value: T;
  label: string;
  reaction: string;
}

const WANT: Option<Want>[] = [
  { value: "roupas", label: "Roupa", reaction: "Roupa. A gaveta mais cheia da casa." },
  { value: "acessorios", label: "Acessório", reaction: "Acessório. Coisa pequena que muda a roupa inteira." },
  { value: "livros", label: "Livro", reaction: "Livro. Cheiro de sebo incluso." },
  { value: "decoracao", label: "Coisa pra casa", reaction: "Casa. Tem tigela, tem xícara, tem história." },
  { value: "tudo", label: "Um pouco de tudo", reaction: "Um pouco de tudo. Garimpeiro de verdade." },
];

const SIZE: Option<SizeAnswer>[] = [
  { value: "P", label: "P", reaction: "P anotado. Peça única não tem grade, então a gente filtra por você." },
  { value: "M", label: "M", reaction: "M anotado. Peça única não tem grade, então a gente filtra por você." },
  { value: "G", label: "G", reaction: "G anotado. Peça única não tem grade, então a gente filtra por você." },
  { value: "GG", label: "GG", reaction: "GG anotado. Peça única não tem grade, então a gente filtra por você." },
  { value: "tanto", label: "Tanto faz", reaction: "Tanto faz. Você é de levar na costureira." },
];

const BUDGET: Option<Budget>[] = [
  { value: 5000, label: "Até R$ 50", reaction: "Dá pra sair com coisa boa." },
  { value: 10000, label: "Até R$ 100", reaction: "Folga boa pra garimpar." },
  { value: 20000, label: "Até R$ 200", reaction: "Agora entra couro e relógio." },
  { value: null, label: "Sem teto", reaction: "Sem teto. Gostei de você." },
];

const VIBE: Option<Vibe | "tanto">[] = [
  { value: "setentinha", label: "Anos 70", reaction: "Anos 70. Laranja, mostarda e muito jeans." },
  { value: "classico", label: "Clássico", reaction: "Clássico. Couro, linho, coisa que não sai de moda." },
  { value: "rua", label: "Rua", reaction: "Rua. Cor forte e peça que aguenta o dia." },
  { value: "delicado", label: "Delicado", reaction: "Delicado. Porcelana, linho claro, pouca pressa." },
  { value: "tanto", label: "Me surpreende", reaction: "Combinado. A gente escolhe pelo que tá mais bonito." },
];

// ---------- look: every answer changes palette, props and type ----------

interface Look {
  bg: string;
  fg: string;
  accent: string;
  wdth: number;
  wght: number;
  serif: boolean;
}

const PALETTE: Record<Want | "none", Pick<Look, "bg" | "fg" | "accent">> = {
  none: { bg: "hsl(39 32% 89%)", fg: "hsl(24 16% 10%)", accent: "hsl(6 64% 40%)" },
  roupas: { bg: "hsl(160 42% 18%)", fg: "hsl(39 32% 89%)", accent: "hsl(42 70% 58%)" },
  acessorios: { bg: "hsl(22 38% 20%)", fg: "hsl(36 50% 86%)", accent: "hsl(33 44% 62%)" },
  livros: { bg: "hsl(40 38% 93%)", fg: "hsl(24 16% 10%)", accent: "hsl(6 64% 40%)" },
  decoracao: { bg: "hsl(42 70% 54%)", fg: "hsl(24 16% 10%)", accent: "hsl(160 42% 18%)" },
  tudo: { bg: "hsl(24 16% 10%)", fg: "hsl(39 32% 89%)", accent: "hsl(33 44% 68%)" },
};

const TYPE: Record<Vibe | "tanto" | "none", Pick<Look, "wdth" | "wght" | "serif">> = {
  none: { wdth: 62, wght: 800, serif: false },
  tanto: { wdth: 62, wght: 800, serif: false },
  setentinha: { wdth: 150, wght: 900, serif: false },
  classico: { wdth: 75, wght: 500, serif: false },
  rua: { wdth: 112, wght: 900, serif: false },
  delicado: { wdth: 100, wght: 400, serif: true },
};

function lookFor(a: Answers, preview: Partial<Answers>): Look {
  const want = preview.want ?? a.want ?? "none";
  const vibe = preview.vibe ?? a.vibe ?? "none";
  return { ...PALETTE[want], ...TYPE[vibe] };
}

// ---------- pieces ----------

function KineticLine({ text, look, reduce, as = "h1", id }: { text: string; look: Look; reduce: boolean; as?: "h1" | "p"; id?: string }) {
  const Tag = as === "h1" ? motion.h1 : motion.p;
  const words = text.split(" ");
  return (
    <Tag
      id={id}
      tabIndex={-1}
      className={`max-w-[16ch] text-[clamp(3rem,10.5vw,9.5rem)] leading-[0.9] outline-none ${look.serif ? "font-note italic" : "font-display"}`}
      style={{ fontVariationSettings: look.serif ? "normal" : `"wdth" ${look.wdth}`, fontWeight: look.wght, transition: "font-variation-settings .6s cubic-bezier(.22,1,.36,1), font-weight .6s" }}
    >
      {words.map((w, i) => (
        <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <motion.span
            className="inline-block pr-[0.22em]"
            initial={reduce ? { opacity: 0 } : { y: "110%", rotate: 4 }}
            animate={reduce ? { opacity: 1 } : { y: 0, rotate: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "-110%", rotate: -3 }}
            transition={{ duration: reduce ? 0.2 : 0.75, ease: EASE, delay: reduce ? 0 : i * 0.06 }}
          >
            {w}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}

/** Line-drawn objects drifting behind the type; which objects depends on what you are hunting. */
function Props({ want, count, color, reduce }: { want: Want | "none"; count: number; color: string; reduce: boolean }) {
  const items = useMemo(
    () => {
      const kinds: string[] = want === "none" || want === "tudo" ? ["roupas", "livros", "decoracao", "acessorios"] : [want];
      return Array.from({ length: count }, (_, i) => ({
        kind: kinds[i % kinds.length],
        left: (i * 37 + 11) % 92,
        top: (i * 53 + 7) % 86,
        size: 70 + ((i * 29) % 90),
        rot: ((i * 47) % 50) - 25,
        dur: 9 + (i % 5) * 2,
      }));
    },
    [count, want],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <AnimatePresence>
        {items.map((it, i) => (
          <motion.svg
            key={`${want}-${i}`}
            viewBox="0 0 24 24"
            width={it.size}
            height={it.size}
            fill="none"
            stroke={color}
            strokeWidth={0.7}
            className="absolute"
            style={{ left: `${it.left}%`, top: `${it.top}%` }}
            initial={{ opacity: 0, scale: 0.6, rotate: it.rot - 30 }}
            animate={reduce ? { opacity: 0.22, scale: 1, rotate: it.rot } : { opacity: 0.22, scale: 1, rotate: [it.rot, it.rot + 8, it.rot], y: [0, -24, 0] }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={reduce ? { duration: 0.3 } : { duration: it.dur, repeat: Infinity, ease: "easeInOut", opacity: { duration: 0.8 }, scale: { duration: 0.8, ease: EASE } }}
          >
            {PROPS[it.kind]}
          </motion.svg>
        ))}
      </AnimatePresence>
    </div>
  );
}

function CountUp({ to, reduce }: { to: number; reduce: boolean }) {
  const v = useMotionValue(reduce ? to : 0);
  const text = useTransform(v, (n) => formatBRL(Math.round(n / 100) * 100).replace(",00", ""));
  useEffect(() => {
    if (reduce) return;
    const c = animate(v, to, { duration: 0.9, ease: EASE });
    return () => c.stop();
  }, [to, v, reduce]);
  return <motion.span>{text}</motion.span>;
}

// ---------- finale ----------

function Rack({ answers, products, look, reduce, onRestart }: { answers: Answers; products: Product[]; look: Look; reduce: boolean; onRestart: () => void }) {
  const rack = pickRack(products, answers);
  const summary = [
    WANT.find((o) => o.value === answers.want)?.label,
    answers.want === "roupas" && answers.size && answers.size !== "tanto" ? `tamanho ${answers.size}` : null,
    answers.budget !== undefined ? BUDGET.find((o) => o.value === answers.budget)?.label.toLowerCase() : null,
    answers.vibe && answers.vibe !== "tanto" ? VIBE.find((o) => o.value === answers.vibe)?.label : null,
  ].filter(Boolean);
  const params = new URLSearchParams();
  if (answers.want && answers.want !== "tudo") params.set("categoria", answers.want);
  if (answers.want === "roupas" && answers.size && answers.size !== "tanto") params.set("tamanho", answers.size);
  if (answers.budget) params.set("ate", String(answers.budget / 100));

  return (
    <div className="relative flex min-h-dvh flex-col pt-24">
      {/* the curtain opens on the rack */}
      {!reduce && (
        <>
          <motion.div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2" style={{ background: look.accent }} initial={{ x: 0 }} animate={{ x: "-101%" }} transition={{ duration: 1.1, ease: [0.76, 0, 0.24, 1], delay: 0.25 }} />
          <motion.div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-1/2" style={{ background: look.accent }} initial={{ x: 0 }} animate={{ x: "101%" }} transition={{ duration: 1.1, ease: [0.76, 0, 0.24, 1], delay: 0.25 }} />
        </>
      )}
      <div className="px-5 md:px-12">
        <h1
          tabIndex={-1}
          id="cena"
          className={`text-[clamp(3rem,9vw,8rem)] leading-[0.9] outline-none ${look.serif ? "font-note italic" : "font-display"}`}
          style={{ fontVariationSettings: look.serif ? "normal" : `"wdth" ${look.wdth}`, fontWeight: look.wght }}
        >
          {rack.items.length ? "Sua arara tá pronta." : "A arara tá vazia agora."}
        </h1>
        {summary.length > 0 && <p className="mt-4 text-lg opacity-80">Garimpado pra: {summary.join(", ")}.</p>}
        {rack.relaxed.length > 0 && rack.items.length > 0 && (
          <p className="note mt-2 text-lg opacity-80">
            Não tinha nada com tudo isso junto, então soltamos {rack.relaxed.join(" e ")}. É o que chega mais perto hoje.
          </p>
        )}
      </div>

      {rack.items.length > 0 && (
        <div className="relative mt-10 overflow-x-auto pb-6" style={{ scrollbarColor: `${look.accent} transparent` }}>
          <div className="relative w-max px-5 md:px-12">
            <div className="absolute left-0 right-0 top-[18px] h-[6px]" style={{ background: look.fg, opacity: 0.85 }} aria-hidden />
            <ul className="flex gap-5 md:gap-7">
              {rack.items.map((p, i) => (
                <motion.li
                  key={p.id}
                  className="w-[64vw] max-w-[260px] origin-top sm:w-[230px]"
                  initial={reduce ? false : { rotate: i % 2 ? 14 : -14, y: -30, opacity: 0 }}
                  animate={{ rotate: 0, y: 0, opacity: 1 }}
                  transition={reduce ? undefined : { type: "spring", stiffness: 90, damping: 7, delay: 0.9 + i * 0.09 }}
                >
                  <Link to={`/peca/${p.id}`} className="group block">
                    <svg viewBox="0 0 120 44" className="mx-auto h-11 w-[120px]" fill="none" stroke={look.fg} strokeWidth="3" aria-hidden>
                      <path d="M60 20V12a7 7 0 1 0-7-7" />
                      <path d="M60 20 8 42h104z" />
                    </svg>
                    <div className="relative aspect-[4/5] overflow-hidden" style={{ background: look.fg }}>
                      <img src={p.images[0]} alt={p.title} className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105" />
                      <div className="absolute bottom-3 left-0">
                        <PriceTag price={p.price} />
                      </div>
                    </div>
                    <p className="mt-3 font-semibold leading-snug group-hover:underline">{p.title}</p>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="mt-auto flex flex-wrap gap-4 px-5 pb-24 pt-6 md:px-12">
        <Link to={`/arara?${params}`} className="btn" style={{ background: look.fg, color: look.bg }}>
          Ver tudo isso na arara completa
        </Link>
        <button className="btn border" style={{ borderColor: look.fg }} onClick={onRestart}>
          Refazer do começo
        </button>
      </div>
    </div>
  );
}

// ---------- the film ----------

function load(): { answers: Answers; done: boolean } {
  try {
    return { answers: {}, done: false, ...JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}") };
  } catch {
    return { answers: {}, done: false };
  }
}

export default function Garimpo() {
  const reduce = Boolean(useReducedMotion());
  const navigate = useNavigate();
  const catalog = useCatalog();
  const saved = useMemo(load, []);
  const [answers, setAnswers] = useState<Answers>(saved.answers);
  const [scene, setScene] = useState<SceneId>("intro");
  const [reaction, setReaction] = useState<string | null>(null);
  const [preview, setPreview] = useState<Partial<Answers>>({});
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const scenes: SceneId[] = useMemo(
    () => ["intro", "want", ...(answers.want === "roupas" ? (["size"] as const) : []), "budget", "vibe", "final"],
    [answers.want],
  );
  const index = scenes.indexOf(scene);
  const look = lookFor(answers, scene === "final" ? {} : preview);

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORE_KEY, JSON.stringify({ answers, done: scene === "final" || saved.done }));
  }, [answers, scene, saved.done]);

  // move focus to each new scene heading so screen readers follow the film
  useEffect(() => {
    if (reaction) return;
    const id = setTimeout(() => document.getElementById("cena")?.focus({ preventScroll: true }), 50);
    return () => clearTimeout(id);
  }, [scene, reaction]);

  const go = useCallback((to: SceneId) => {
    clearTimeout(timer.current);
    setReaction(null);
    setPreview({});
    setScene(to);
  }, []);

  const choose = useCallback(
    <K extends keyof Answers>(key: K, value: Answers[K], text: string) => {
      const next = { ...answers, [key]: value };
      if (key === "want" && value !== "roupas") delete next.size;
      setAnswers(next);
      setPreview({});
      setReaction(text);
      const order: SceneId[] = ["intro", "want", ...(next.want === "roupas" ? (["size"] as const) : []), "budget", "vibe", "final"];
      const after = order[order.indexOf(scene) + 1] ?? "final";
      clearTimeout(timer.current);
      timer.current = setTimeout(() => go(after), reduce ? 1400 : 1700);
    },
    [answers, scene, go, reduce],
  );

  const options: Option<unknown>[] =
    scene === "want" ? WANT : scene === "size" ? SIZE : scene === "budget" ? BUDGET : scene === "vibe" ? VIBE : [];
  const keyOf: Record<string, keyof Answers> = { want: "want", size: "size", budget: "budget", vibe: "vibe" };

  const restart = useCallback(() => {
    setAnswers({});
    go("want");
  }, [go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea")) return;
      if (reaction && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        go(scenes[index + 1] ?? "final");
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        if (scene === "final") navigate("/");
        else go("final");
      } else if ((e.key === "Backspace" || e.key === "ArrowLeft") && index > 0 && scene !== "final") {
        e.preventDefault();
        go(scenes[index - 1]);
      } else if (e.key === "Enter" && scene === "intro") {
        e.preventDefault();
        go("want");
      } else if (/^[1-5]$/.test(e.key) && options.length && !reaction) {
        const o = options[Number(e.key) - 1];
        if (o) choose(keyOf[scene], o.value as never, o.reaction);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => () => clearTimeout(timer.current), []);

  const questions: Record<string, string> = {
    want: "O que você veio caçar hoje?",
    size: "Qual tamanho te veste?",
    budget: "Até quanto dá pra gastar?",
    vibe: "E a vibe, qual é?",
  };
  const kicker: Record<string, string> = {
    want: "Começa pelo básico.",
    size: "Roupa de brechó não tem grade. Por isso a pergunta.",
    budget: "Sem julgamento.",
    vibe: "Última, prometo.",
  };

  const products = catalog.data?.products ?? [];
  const mm = Math.floor(elapsed / 60);
  const ss = String(elapsed % 60).padStart(2, "0");

  return (
    <div
      className="relative min-h-dvh overflow-hidden transition-colors duration-700 ease-out"
      style={{ background: look.bg, color: look.fg }}
    >
      <Seo title="Garimpo guiado" description="Quatro perguntas e a gente monta uma arara só sua com as peças do brechó que servem e cabem no bolso." path="/garimpo" />
      {scene !== "final" && <Props want={answers.want ?? preview.want ?? "none"} count={scene === "budget" ? 10 : 7} color={look.fg} reduce={reduce} />}

      {/* top chrome, like a player */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-4 md:px-12">
        <Link to="/" className="font-display text-xl font-black lowercase" style={{ fontVariationSettings: '"wdth" 118' }}>
          garimpário
        </Link>
        <div className="flex items-center gap-2">
          {scene !== "final" && scene !== "intro" && (
            <button className="btn min-h-10 px-3 text-sm underline underline-offset-4" onClick={() => go("final")}>
              Pular pro fim <span className="sr-only">(tecla Esc)</span>
            </button>
          )}
          <Link to="/" className="inline-flex h-11 w-11 items-center justify-center" aria-label="Sair do garimpo guiado">
            <IconClose />
          </Link>
        </div>
      </div>

      <div aria-live="polite" className="sr-only">{reaction ?? ""}</div>

      <AnimatePresence mode="wait">
        {reaction ? (
          <motion.button
            key={`r-${reaction}`}
            className="relative z-10 flex min-h-dvh w-full flex-col justify-center px-5 text-left md:px-12"
            onClick={() => go(scenes[index + 1] ?? "final")}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            aria-label="Continuar"
          >
            {scene === "budget" && answers.budget ? (
              <span className="display mb-4 block text-[clamp(4rem,16vw,14rem)]" style={{ color: look.accent }}>
                <CountUp to={answers.budget} reduce={reduce} />
              </span>
            ) : null}
            <KineticLine as="p" text={reaction} look={look} reduce={reduce} />
            <span className="mt-10 text-sm opacity-60">Toque ou aperte Enter pra seguir</span>
          </motion.button>
        ) : scene === "intro" ? (
          <motion.section key="intro" className="relative z-10 flex min-h-dvh flex-col justify-center px-5 md:px-12" exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
            <p className="note mb-6 text-2xl opacity-80">Garimpo guiado</p>
            <KineticLine id="cena" text="Bora garimpar junto?" look={look} reduce={reduce} />
            <p className="mt-8 max-w-md text-lg opacity-80">
              Quatro perguntas, menos de um minuto. Responde clicando ou com os números do teclado. Esc pula pro fim.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <button className="btn bg-ink text-paper hover:bg-bottle" onClick={() => go("want")}>
                Começar
              </button>
              {saved.done && Object.keys(saved.answers).length > 0 && (
                <button className="btn border border-ink/70" onClick={() => go("final")}>
                  Ver minha arara de novo
                </button>
              )}
            </div>
          </motion.section>
        ) : scene === "final" ? (
          <motion.section key="final" className="relative z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
            {catalog.isLoading ? (
              <div className="flex min-h-dvh items-center px-5 md:px-12">
                <p className="display text-6xl opacity-70">Separando as peças...</p>
              </div>
            ) : catalog.isError ? (
              <div className="flex min-h-dvh flex-col justify-center px-5 md:px-12">
                <h1 id="cena" tabIndex={-1} className="display text-6xl">Não deu pra abrir a arara.</h1>
                <button className="btn mt-6 w-fit border" onClick={() => catalog.refetch()}>Tentar de novo</button>
              </div>
            ) : (
              <Rack answers={answers} products={products} look={look} reduce={reduce} onRestart={restart} />
            )}
          </motion.section>
        ) : (
          <motion.section key={scene} className="relative z-10 flex min-h-dvh flex-col justify-center px-5 pb-28 pt-24 md:px-12" exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
            <motion.p className="note mb-5 text-xl opacity-80 md:text-2xl" initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} transition={{ delay: 0.3 }}>
              {kicker[scene]}
            </motion.p>
            <KineticLine id="cena" text={questions[scene]} look={look} reduce={reduce} />
            <ul className="mt-10 flex max-w-4xl flex-wrap gap-3" aria-label="Respostas">
              {options.map((o, i) => {
                const k = keyOf[scene];
                const chosen = answers[k] === o.value;
                return (
                  <motion.li key={String(o.value)} initial={reduce ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 + i * 0.05, duration: 0.5, ease: EASE }}>
                    <button
                      className="group flex min-h-12 items-center gap-3 rounded-[3px] border-2 px-4 py-2.5 text-left text-lg font-semibold transition-colors duration-200"
                      style={{ borderColor: look.fg, background: chosen ? look.fg : "transparent", color: chosen ? look.bg : look.fg }}
                      onClick={() => choose(k, o.value as never, o.reaction)}
                      onMouseEnter={() => (k === "want" || k === "vibe") && setPreview({ [k]: o.value })}
                      onMouseLeave={() => setPreview({})}
                      onFocus={() => (k === "want" || k === "vibe") && setPreview({ [k]: o.value })}
                      onBlur={() => setPreview({})}
                    >
                      <span className="text-sm opacity-60" aria-hidden>{i + 1}</span>
                      {o.label}
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </motion.section>
        )}
      </AnimatePresence>

      {/* scrubber */}
      {scene !== "final" && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex items-center gap-4 px-5 pb-6 text-sm md:px-12">
          <span className="tabular-nums opacity-70" aria-hidden>{mm}:{ss}</span>
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {scenes.slice(0, -1).map((s, i) => (
              <span key={s} className="relative h-[3px] flex-1 overflow-hidden" style={{ background: `color-mix(in srgb, ${look.fg} 22%, transparent)` }}>
                <motion.span
                  className="absolute inset-y-0 left-0"
                  style={{ background: look.accent }}
                  initial={false}
                  animate={{ width: i < index || (i === index && reaction) ? "100%" : i === index ? "35%" : "0%" }}
                  transition={{ duration: 0.6, ease: EASE }}
                />
              </span>
            ))}
          </div>
          {index > 1 && !reaction && (
            <button className="min-h-11 px-2 underline underline-offset-4" onClick={() => go(scenes[index - 1])}>
              Voltar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
