import { Link } from "react-router-dom";
import { Seo } from "@/components/Seo";

export default function NotFound() {
  return (
    <div className="container flex min-h-[70dvh] flex-col justify-center py-16">
      <Seo title="Não achamos" description="Essa página não existe ou a peça já saiu da arara." path="/404" noindex />
      <p className="stamp w-fit text-3xl">404</p>
      <h1 className="display mt-8 text-6xl md:text-9xl">Essa já saiu da arara.</h1>
      <p className="mt-6 max-w-md text-[17px] text-ink/75">Ou o link tá errado, ou a página nunca existiu. Acontece com brechó também.</p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Link to="/arara" className="btn-ink">Ver o que tem</Link>
        <Link to="/" className="btn-quiet">Voltar pro início</Link>
      </div>
    </div>
  );
}
