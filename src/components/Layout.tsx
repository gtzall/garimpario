import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useCart, useCatalog, useMe } from "@/lib/api";
import { useFavorites } from "@/lib/favorites";
import { weighBag, whenLanded } from "@/lib/fold";
import { useLights, useRegionLights } from "@/lib/lights";
import { LINES } from "@/lib/traca";
import { tellTraca, useTracaState } from "@/lib/tracaStore";
import { IconBag, IconClose, IconHeart, IconMenu, IconSearch, IconUser } from "./Icons";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { ClosingDoors } from "./Doors";
import { Lamp } from "./Lamp";
import { SearchDrawer } from "./SearchDrawer";
import { Traca } from "./Traca";
import { TracaFigure } from "./TracaFigure";

export function Wordmark({ className = "" }: { className?: string }) {
  return <span translate="no" className={`font-display lowercase leading-none tracking-[-0.02em] ${className}`}>garimpário</span>;
}

const iconLink = "relative inline-flex h-11 w-11 items-center justify-center rounded-[6px] transition-colors hover:bg-ink hover:text-ground";

function Count({ n }: { n: number }) {
  return n > 0 ? (
    <span key={n} className="bump absolute right-0 top-0.5 min-w-[19px] rounded-[4px] bg-blue px-1 text-center text-[12px] font-bold leading-[19px] text-night" aria-hidden>
      {n}
    </span>
  ) : null;
}

/** Old and new numbers pass by each other, like on a till. */
function RollingCount({ n }: { n: number }) {
  const [shown, setShown] = useState(n);
  const [last, setLast] = useState(n);
  useEffect(() => {
    if (n === shown) return;
    return whenLanded(() => {
      setLast(shown);
      setShown(n);
    });
  }, [n, shown]);
  useEffect(() => weighBag(shown), [shown]);
  if (!shown && !last) return null;
  return (
    <span className={`absolute right-0 top-0.5 h-[19px] min-w-[19px] overflow-hidden rounded-[4px] bg-blue px-1 text-center text-[12px] font-bold leading-[19px] text-night transition-transform duration-300 ${shown ? "" : "scale-0"}`} aria-hidden>
      <span key={shown} className={`block ${shown === last ? "" : shown > last ? "roll-up" : "roll-down"}`}>
        {shown > last && <span className="block">{last}</span>}
        <span className="block">{shown}</span>
        {shown < last && <span className="block">{last}</span>}
      </span>
    </span>
  );
}

function BagLink() {
  const me = useMe();
  const cart = useCart(Boolean(me.data?.user));
  const n = cart.data?.items.length ?? 0;
  return (
    <Link id="sacola" to="/sacola" className={iconLink} aria-label={n ? `Sacola, ${n} ${n === 1 ? "peça" : "peças"}` : "Sacola"}>
      <span className="block [&>svg]:origin-[50%_22%]"><IconBag /></span>
      <RollingCount n={n} />
    </Link>
  );
}

function FavoritesLink({ className = "" }: { className?: string }) {
  const n = useFavorites().length;
  return (
    <Link to="/favoritas" className={`${iconLink} ${className}`} aria-label={n ? `Favoritas, ${n}` : "Favoritas"}>
      <IconHeart />
      <Count n={n} />
    </Link>
  );
}

/** Only there while she is away. */
function CallTraca({ className = "", children }: { className?: string; children?: ReactNode }) {
  const dismissed = useTracaState().name === "dismissed";
  const { pathname } = useLocation();
  if (!dismissed || pathname === "/admin") return null;
  return (
    <button id={children ? undefined : "chamar-traca"} type="button" className={className} aria-label={children ? undefined : "Chamar a Traça de volta"} title="Chamar a Traça" onClick={() => tellTraca({ type: "recall", line: LINES.recall })}>
      <TracaFigure state="sleep" style={{ width: 30 }} />
      {children}
    </button>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const { pathname, search } = useLocation();
  const { data } = useCatalog();
  const categories = data?.categories ?? [];
  const current = new URLSearchParams(search).get("categoria");
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setOpen(false);
    setSearching(false);
  }, [pathname, search]);
  useFocusTrap(open, menu, () => setOpen(false));

  const link = (active: boolean) => `flex min-h-11 items-center text-[16px] font-semibold underline-offset-[7px] decoration-[3px] ${active ? "underline" : "hover:underline"}`;
  return (
    <>
      <header data-lights className="sticky top-0 z-40 border-b-[3px] border-ink bg-ground transition-colors duration-500">
        <div className="container flex h-[61px] items-center justify-between gap-1 md:gap-6">
          <Link to="/" className="flex min-h-11 items-center text-[24px] min-[360px]:text-[26px] md:text-[31px]" aria-label="Garimpário, início">
            <Wordmark />
          </Link>
          <nav aria-label="Principal" className="hidden items-center gap-7 lg:flex">
            <NavLink to="/arara" end className={link(pathname === "/arara" && !current)}>Arara</NavLink>
            {categories.slice(0, 6).map((c) => (
              <Link key={c.id} to={`/arara?categoria=${c.id}`} className={link(pathname === "/arara" && current === c.id)} aria-current={pathname === "/arara" && current === c.id ? "page" : undefined}>
                {c.name}
              </Link>
            ))}
          </nav>
          <div className="flex items-center md:gap-0.5">
            <CallTraca className={iconLink} />
            <button type="button" className={`${iconLink} max-[359px]:hidden`} aria-label={searching ? "Fechar a busca" : "Buscar peça"} aria-expanded={searching} aria-controls="gaveta-busca" onClick={() => setSearching(!searching)}>{searching ? <IconClose /> : <IconSearch />}</button>
            <FavoritesLink className="hidden md:inline-flex" />
            <Link to="/minha-conta" className={`${iconLink} hidden md:inline-flex`} aria-label="Minha conta"><IconUser /></Link>
            <BagLink />
            <button className={`${iconLink} lg:hidden`} onClick={() => setOpen(true)} aria-label="Abrir menu" aria-expanded={open}>
              <IconMenu />
            </button>
          </div>
        </div>
        <SearchDrawer open={searching} onClose={() => setSearching(false)} />
      </header>

      {open && (
        <div ref={menu} data-lights className="night fixed inset-0 z-50 flex min-h-dvh flex-col overflow-y-auto overscroll-contain lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="container flex h-16 shrink-0 items-center justify-between">
            <Wordmark className="text-[26px]" />
            <button className={iconLink} onClick={() => setOpen(false)} aria-label="Fechar menu"><IconClose /></button>
          </div>
          <nav aria-label="Menu" className="container flex flex-1 flex-col pb-8 pt-4">
            {[{ to: "/arara", label: "Arara" }, ...categories.map((c) => ({ to: `/arara?categoria=${c.id}`, label: c.name }))].map((n) => (
              <Link key={n.to} to={n.to} className="display flex min-h-[3.4rem] items-center text-[clamp(2.4rem,12.5vw,4.5rem)] text-tangerine">{n.label}</Link>
            ))}
            <div className="mt-auto flex flex-wrap gap-x-6 pt-8">
              <Link to="/arara#buscar" className="btn-quiet">Buscar</Link>
              <Link to="/favoritas" className="btn-quiet">Favoritas</Link>
              <Link to="/sacola" className="btn-quiet">Sacola</Link>
              <Link to="/minha-conta" className="btn-quiet">Minha conta</Link>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}

const EYES: [number, number, number][] = [[360, 70, 1], [430, 160, 0.8], [392, 118, 0.6], [522, 190, 1.1], [700, 130, 0.8], [770, 60, 0.9], [812, 176, 1.2], [748, 210, 0.6]];

/** The floor of the wardrobe. Pull the chain and find out who else lives there. */
function WardrobeFloor() {
  const lit = useLights();
  return (
    <div
      className="relative h-[220px] overflow-hidden md:h-[max(300px,20vw)]"
      onPointerMove={(e) => {
        if (lit) return;
        // sixteen eyes follow whatever moves
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--ex", `${(((e.clientX - r.left) / r.width) * 10 - 5).toFixed(1)}px`);
        e.currentTarget.style.setProperty("--ey", `${(((e.clientY - r.top) / r.height) * 8 - 4).toFixed(1)}px`);
      }}
    >
      {/* the beam is a layer of its own: it swings with the lamp and nothing else has to be painted again */}
      <div className="beam" aria-hidden />
      <svg viewBox="0 0 1200 240" preserveAspectRatio="xMidYMax slice" className="relative block h-full w-full" aria-hidden>
        <g className="by-lamp">
          <ellipse cx="600" cy="222" rx="372" ry="17" fill="rgb(244 112 31)" />
          {/* boots, a box and an umbrella someone forgot */}
          <g fill="rgb(38 10 28)">
            <path d="M346 118h44l4 62 46 20q9 4 9 14v5H340z" />
            <path d="M398 126h38l3 54 42 20q8 4 8 13v6h-38q-4-14-18-19l-29-14z" opacity=".82" />
            <path d="M712 218L764 78l10 4-8 24 18 20-40 92z" />
          </g>
          <rect x="484" y="164" width="116" height="55" fill="rgb(189 228 244)" />
          <rect x="478" y="152" width="128" height="17" fill="rgb(246 250 252)" />
          <text x="542" y="200" textAnchor="middle" fontFamily="Caprasimo" fontSize="20" fill="rgb(38 10 28)">naftalina</text>
          <path d="M480 218L606 148" stroke="#b3261a" strokeWidth="6" />
        </g>
        {EYES.map(([x, y, k], i) => (
          <g key={i} className="transition-transform duration-200 ease-out" style={{ transform: `translate(${x}px, ${y}px) scale(${k}, ${lit ? 0 : k})`, transitionDelay: lit ? "0ms" : `${180 + ((i * 5) % 8) * 110}ms` }}>
            <circle cx="-13" r="11" fill="rgb(246 250 252)" /><circle cx="13" r="11" fill="rgb(246 250 252)" />
            <g style={{ transform: "translate(var(--ex, 0), var(--ey, 0))" }}><circle cx="-13" cy="1" r="4.6" fill="rgb(var(--night))" /><circle cx="13" cy="1" r="4.6" fill="rgb(var(--night))" /></g>
            <path d="M-25 -12H25V-4H-25Z" fill="rgb(var(--night))" />
          </g>
        ))}
      </svg>
      <ClosingDoors />
      <Lamp />
      <p className="sr-only" aria-live="polite">{lit ? "" : "Luz apagada na loja inteira. No escuro, oito pares de olhos de traça olham pra você."}</p>
    </div>
  );
}

function Footer() {
  const link = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";
  return (
    <footer data-lights className="fray-top night relative mt-24">
      <WardrobeFloor />
      <div className="container grid gap-x-12 gap-y-6 pb-10 pt-8 text-[16px] md:grid-cols-[minmax(0,30rem)_1fr]">
        <p>
          O Garimpário é uma loja de demonstração, feita como projeto de portfólio por Gustavo Almeida. As peças e os pedidos são de teste. Nenhum dinheiro de verdade passa por aqui.
        </p>
        <nav aria-label="Rodapé" className="flex flex-wrap content-start gap-x-6 md:justify-end">
          <Link className={link} to="/arara">Arara</Link>
          <Link className={link} to="/favoritas">Favoritas</Link>
          <Link className={link} to="/minha-conta">Minha conta</Link>
          <Link className={link} to="/privacidade">Privacidade</Link>
          <Link className={link} to="/termos">Termos de uso</Link>
          <a className={link} href="https://github.com/gtzall/garimpario" rel="noopener noreferrer" target="_blank">Código no GitHub</a>
          <CallTraca className={`${link} gap-2 font-semibold`}>Chamar a Traça</CallTraca>
        </nav>
      </div>
    </footer>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  useRegionLights();
  const { pathname } = useLocation();
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      <p data-lights className="night py-1.5 text-center text-[14px] leading-tight">Loja de demonstração: peças e pedidos são de teste.</p>
      <Header />
      <main data-lights id="conteudo" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
      {pathname !== "/admin" && <Traca />}
    </div>
  );
}
