import { Link } from "react-router-dom";

const nav = [
  { to: "/produtos", label: "Garimpar" },
  { to: "/sobre", label: "Sobre" },
  { to: "/contato", label: "Contato" },
  { to: "/minha-conta", label: "Minha conta" },
];

const cats = [
  { slug: "roupas", label: "Roupas" },
  { slug: "acessorios", label: "Acessórios" },
  { slug: "livros", label: "Livros" },
  { slug: "decoracao", label: "Decoração" },
];

const Footer = () => (
  <footer className="overflow-hidden border-t border-foreground/10">
    <div className="container grid grid-cols-2 gap-10 pb-10 pt-20 md:grid-cols-12">
      <p className="col-span-2 max-w-[32ch] text-muted-foreground md:col-span-5">
        Brechó online. Cada peça tem uma unidade só e já teve outra vida antes de chegar aqui.
      </p>
      <nav aria-label="Rodapé" className="md:col-span-3 md:col-start-7">
        <ul className="space-y-2">
          {nav.map((l) => (
            <li key={l.to}><Link to={l.to} className="link-underline">{l.label}</Link></li>
          ))}
        </ul>
      </nav>
      <nav aria-label="Categorias" className="md:col-span-3">
        <ul className="space-y-2">
          {cats.map((c) => (
            <li key={c.slug}><Link to={`/produtos?categoria=${c.slug}`} className="link-underline">{c.label}</Link></li>
          ))}
        </ul>
      </nav>
    </div>

    <div className="container">
      <p aria-hidden="true" className="select-none font-display -ml-[0.04em] whitespace-nowrap text-[26vw] font-light italic leading-[0.8] tracking-[-0.05em] text-foreground/[0.07] 2xl:text-[24rem]">
        Garimpário
      </p>
    </div>
    <div className="container flex flex-wrap justify-between gap-4 border-t border-foreground/10 py-6 text-sm text-muted-foreground">
      <span>© {new Date().getFullYear()} Garimpário</span>
      <span>Projeto de portfólio de Gustavo Almeida</span>
    </div>
  </footer>
);

export default Footer;
