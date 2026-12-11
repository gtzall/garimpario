import { Link } from "react-router-dom";
import Header from "@/components/Header";

const NotFound = () => (
  <>
    <Header />
    <main id="conteudo" className="container flex min-h-[calc(100dvh-4rem)] flex-col items-start justify-center py-20">
      <span className="price-tag -rotate-6 text-lg">404</span>
      <h1 className="mt-8 max-w-[14ch] font-display text-[clamp(3rem,8vw,6.5rem)] font-light leading-[0.95] tracking-[-0.03em]">
        Essa página <em className="text-primary">não está na arara.</em>
      </h1>
      <p className="mt-6 max-w-[40ch] text-lg text-muted-foreground">
        O endereço pode ter mudado, ou nunca existiu.
      </p>
      <div className="mt-10 flex items-center gap-6">
        <Link to="/produtos" className="btn-ink">Ver o acervo</Link>
        <Link to="/" className="link-underline text-sm">Voltar ao início</Link>
      </div>
    </main>
  </>
);

export default NotFound;
