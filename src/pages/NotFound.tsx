import { useRef } from "react";
import { Link } from "react-router-dom";
import { Hanger } from "@/components/Piece";
import { Seo } from "@/components/Seo";
import { LINES } from "@/lib/traca";
import { useTracaLine } from "@/lib/tracaStore";
import { useSway } from "@/lib/useSway";

export default function NotFound() {
  useTracaLine(LINES.notFound);
  const rail = useRef<HTMLDivElement>(null);
  useSway(rail, true);
  return (
    <div ref={rail} className="flex min-h-[78dvh] flex-col">
      <Seo title="Não achamos" description="Essa página não existe ou a peça já saiu da arara." path="/404" noindex />
      <div data-perch="0.14" className="rail mt-[84px] h-3" aria-hidden />
      <div data-sway className="-mt-5 ml-[38vw] w-[52vw] max-w-[34rem] origin-[50%_4%] md:ml-[52vw]"><Hanger /></div>
      <div className="container -mt-2 pb-10 md:-mt-10">
        <h1 className="display text-[clamp(3.6rem,15vw,12rem)] leading-[0.84]">Cabide vazio.</h1>
        <p className="mt-6 max-w-md text-[18px]">A peça já saiu ou esse endereço nunca existiu.</p>
        <Link to="/arara" className="btn-ink mt-7">Ver o que tem na arara</Link>
      </div>
    </div>
  );
}
