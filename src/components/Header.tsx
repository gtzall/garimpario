import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { ShoppingBag, User, Moon, Sun, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "@/hooks/useCart";

const links = [
  { to: "/produtos", label: "Garimpar" },
  { to: "/sobre", label: "Sobre" },
  { to: "/contato", label: "Contato" },
];

const iconBtn =
  "relative inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-foreground/5 hover:text-foreground";

const Header = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { totalItems } = useCart();

  useEffect(() => {
    const checkAdmin = (s: Session | null) => {
      setSession(s);
      if (!s) return setIsAdmin(false);
      supabase.rpc("is_admin" as never).then(({ data }) => setIsAdmin(!!data));
    };
    supabase.auth.getSession().then(({ data }) => checkAdmin(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => checkAdmin(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const dark = saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    setIsDark(dark);
  }, []);

  useEffect(() => setMobileMenuOpen(false), [location.pathname]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  return (
    <>
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      <header className="sticky top-0 z-50 border-b border-foreground/10 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
        <div className="container flex h-16 items-center justify-between gap-6">
          <Link to="/" className="font-display text-[1.6rem] italic leading-none tracking-tight">
            Garimpário
          </Link>

          <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `link-underline pb-0.5 text-[0.95rem] transition-colors ${isActive ? "text-foreground" : "text-foreground/65 hover:text-foreground"}`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <button type="button" onClick={toggleTheme} className={iconBtn} aria-label={isDark ? "Usar tema claro" : "Usar tema escuro"}>
              {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>

            {session ? (
              <>
                <Link to={isAdmin ? "/admin" : "/minha-conta"} className={iconBtn} aria-label={isAdmin ? "Painel da loja" : "Minha conta"}>
                  <User className="h-[18px] w-[18px]" />
                </Link>
                <button type="button" onClick={handleSignOut} className="hidden px-2 text-sm text-foreground/65 hover:text-foreground sm:inline">
                  Sair
                </button>
              </>
            ) : (
              <Link to="/auth" className={iconBtn} aria-label="Entrar">
                <User className="h-[18px] w-[18px]" />
              </Link>
            )}

            <Link to="/carrinho" className={iconBtn} aria-label={`Sacola, ${totalItems} ${totalItems === 1 ? "item" : "itens"}`}>
              <ShoppingBag className="h-[18px] w-[18px]" />
              {totalItems > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-medium tabular-nums text-primary-foreground">
                  {totalItems}
                </span>
              )}
            </Link>

            <button
              type="button"
              className={`${iconBtn} md:hidden`}
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-expanded={mobileMenuOpen}
              aria-controls="menu-mobile"
              aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              id="menu-mobile"
              aria-label="Principal"
              initial={{ height: 0 }}
              animate={{ height: "auto" }}
              exit={{ height: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-foreground/10 md:hidden"
            >
              <ul className="container py-4">
                {[{ to: "/", label: "Início" }, ...links].map((l) => (
                  <li key={l.to}>
                    <NavLink to={l.to} end className="block py-2 font-display text-3xl aria-[current=page]:italic aria-[current=page]:text-primary">
                      {l.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
    </>
  );
};

export default Header;
