import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useCart, useMe } from "@/lib/api";
import { IconBag, IconClose, IconMenu, IconUser } from "./Icons";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-black lowercase tracking-[-0.03em] ${className}`} style={{ fontVariationSettings: '"wdth" 118' }}>
      garimpário
    </span>
  );
}

function CartLink() {
  const me = useMe();
  const cart = useCart(Boolean(me.data?.user));
  const count = cart.data?.items.length ?? 0;
  return (
    <Link to="/sacola" className="relative inline-flex h-11 w-11 items-center justify-center" aria-label={count ? `Sacola, ${count} ${count === 1 ? "peça" : "peças"}` : "Sacola"}>
      <IconBag />
      {count > 0 && (
        <span className="absolute right-0.5 top-1 min-w-[18px] bg-ink px-1 text-center text-[11px] font-bold leading-[18px] text-paper" aria-hidden>
          {count}
        </span>
      )}
    </Link>
  );
}

const nav = [
  { to: "/arara", label: "Arara" },
  { to: "/garimpo", label: "Garimpo guiado" },
];

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-linen/90 backdrop-blur-[2px]">
      <div className="container flex h-16 items-center justify-between gap-6">
        <Link to="/" className="text-[26px] leading-none" aria-label="Garimpário, início">
          <Wordmark />
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => `text-[15px] font-semibold underline-offset-[7px] decoration-2 ${isActive ? "underline" : "hover:underline decoration-ink/30"}`}
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link to="/minha-conta" className="hidden h-11 w-11 items-center justify-center md:inline-flex" aria-label="Minha conta">
            <IconUser />
          </Link>
          <CartLink />
          <button className="inline-flex h-11 w-11 items-center justify-center md:hidden" onClick={() => setOpen(true)} aria-label="Abrir menu" aria-expanded={open}>
            <IconMenu />
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex min-h-dvh flex-col bg-bottle text-linen md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="container flex h-16 items-center justify-between">
            <Wordmark className="text-[26px]" />
            <button className="inline-flex h-11 w-11 items-center justify-center" onClick={() => setOpen(false)} aria-label="Fechar menu" autoFocus>
              <IconClose />
            </button>
          </div>
          <nav aria-label="Menu" className="container mt-10 flex flex-col gap-2">
            {[...nav, { to: "/sacola", label: "Sacola" }, { to: "/minha-conta", label: "Minha conta" }].map((n) => (
              <Link key={n.to} to={n.to} className="display py-1 text-[17vw] leading-[0.95]">
                {n.label}
              </Link>
            ))}
          </nav>
          <p className="note container mt-auto pb-8 text-lg text-linen/70">Uma peça de cada. Quando sai, saiu.</p>
        </div>
      )}
    </header>
  );
}

/** Clothesline over a giant wordmark. The garments sway; the bird hops now and then. */
function Varal() {
  const garments = [
    { x: 90, w: 70, d: "M0 0h70l8 22-14 4v62H6V26L-8 22z", fill: "hsl(var(--kraft))" },
    { x: 230, w: 54, d: "M0 0h54l10 96H-10z", fill: "hsl(var(--mustard))" },
    { x: 360, w: 30, d: "M0 0h30v44l14 18-6 10-26-18z", fill: "hsl(var(--linen))" },
    { x: 470, w: 76, d: "M0 0h76v92H44L38 34 32 92H0z", fill: "hsl(var(--stamp))" },
    { x: 640, w: 66, d: "M0 0h66v70H0z", fill: "hsl(var(--paper))" },
    { x: 790, w: 70, d: "M0 0h70l8 22-14 4v62H6V26L-8 22z", fill: "hsl(var(--linen))" },
    { x: 940, w: 54, d: "M0 0h54l10 96H-10z", fill: "hsl(var(--kraft))" },
    { x: 1070, w: 30, d: "M0 0h30v44l14 18-6 10-26-18z", fill: "hsl(var(--mustard))" },
  ];
  // point on the quadratic curve M0 40 Q600 110 1200 40 (x is linear in t)
  const y = (x: number) => 40 + 140 * (x / 1200) * (1 - x / 1200);
  return (
    <svg viewBox="0 0 1200 200" className="block w-full" aria-hidden preserveAspectRatio="xMidYMin slice">
      <path d="M0 40 Q600 110 1200 40" stroke="hsl(var(--linen) / .6)" strokeWidth="1.5" fill="none" />
      {garments.map((g, i) => {
        const top = y(g.x + g.w / 2);
        return (
          <g key={i} transform={`translate(${g.x} ${top})`}>
            <g className="varal-sway" style={{ animationDelay: `${-i * 0.7}s`, transformOrigin: `${g.w / 2}px 0px` }}>
              <path d={g.d} fill={g.fill} opacity={0.92} />
              <rect x={4} y={-6} width={5} height={12} fill="hsl(var(--ink))" />
              <rect x={g.w - 9} y={-6} width={5} height={12} fill="hsl(var(--ink))" />
            </g>
          </g>
        );
      })}
      <g className="varal-bird" transform={`translate(560 ${y(572) - 14})`}>
        <path d="M0 0c4-8 14-8 18-2l6-2-4 5c0 6-6 9-13 8L4 14l1-6C2 7 0 4 0 0z" fill="hsl(var(--ink))" />
      </g>
    </svg>
  );
}

function Footer() {
  return (
    <footer className="mt-24 overflow-hidden bg-bottle text-linen">
      <div className="container grid gap-10 pb-10 pt-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="display text-4xl md:text-5xl">Uma peça de cada.<br />Quando sai, saiu.</p>
          <p className="mt-4 max-w-sm text-[15px] text-linen/75">
            Loja de demonstração, feita como projeto de portfólio. As peças e os pedidos daqui são de teste e nenhum dinheiro de verdade passa por esta página.
          </p>
        </div>
        <nav aria-label="Loja" className="flex flex-col gap-2 text-[15px]">
          <Link className="hover:underline" to="/arara">Arara completa</Link>
          <Link className="hover:underline" to="/garimpo">Garimpo guiado</Link>
          <Link className="hover:underline" to="/minha-conta">Minha conta</Link>
          <Link className="hover:underline" to="/sacola">Sacola</Link>
        </nav>
        <nav aria-label="Informações" className="flex flex-col gap-2 text-[15px]">
          <Link className="hover:underline" to="/privacidade">Privacidade</Link>
          <Link className="hover:underline" to="/termos">Termos de uso</Link>
          <a className="hover:underline" href="https://github.com/gtzall/garimpario" rel="noopener noreferrer" target="_blank">Código no GitHub</a>
        </nav>
      </div>
      <div className="relative">
        <Varal />
        <p className="pointer-events-none -mt-[3vw] select-none whitespace-nowrap pb-[1vw] text-center leading-[0.8]" aria-hidden>
          <Wordmark className="text-[12.4vw] text-linen" />
        </p>
      </div>
    </footer>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      <p className="bg-ink py-1.5 text-center text-[13px] text-paper/85">
        Loja de demonstração: as peças e os pedidos são de teste.
      </p>
      <Header />
      <main id="conteudo" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
