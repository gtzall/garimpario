import { useRef } from "react";
import { Link } from "react-router-dom";
import { Hanger } from "@/components/Piece";
import { Seo } from "@/components/Seo";
import { NAME } from "@/lib/filo";
import { FiloScene, type Cue } from "@/components/FiloScene";
import { flatTop, hanger, type TopName } from "@/filo/draw";
import { useFiloLine } from "@/lib/filoStore";
import { useSway } from "@/lib/useSway";

/** Behind the clothes: only hair and feet, and now and then an eye to see if you are gone. */
const HIDING: Cue[] = Array.from({ length: 12 }, (_, i) => ({ at: i * 1700, pose: "stand", x: i % 2 ? (i % 4 === 1 ? 92 : -92) : 0, face: { mood: "curiosa" } }));
const FRONT = (["tee", "henley", "blouse"] as TopName[]).map((top, i) => `<g transform="translate(${-78 + i * 188} 74) scale(2.3)">${hanger()}${flatTop(top)}</g>`).join("");

export default function NotFound() {
  useFiloLine(null);
  const rail = useRef<HTMLDivElement>(null);
  useSway(rail, true);
  return (
    <div ref={rail} className="flex min-h-[78dvh] flex-col">
      <Seo title="Não achamos" description="Essa página não existe ou a peça já saiu da arara." path="/404" noindex />
      <div data-perch="0.14" className="rail mt-[84px] h-3" aria-hidden />
      <div data-sway className="-mt-5 ml-[38vw] w-[52vw] max-w-[34rem] origin-[50%_4%] md:ml-[52vw]"><Hanger /></div>
      <div className="container relative -mt-2 pb-10 md:-mt-10">
        <h1 className="display text-[clamp(3.6rem,15vw,12rem)] leading-[0.84]">Cabide vazio.</h1>
        <p className="mt-6 max-w-md text-[18px]">A peça já saiu ou esse endereço nunca existiu.</p>
        <Link to="/arara" className="btn-ink mt-7">Ver o que tem na arara</Link>
        <div className="relative mx-auto mt-10 aspect-[600/440] w-full max-w-[24rem] md:absolute md:right-10 md:top-[clamp(12rem,18vw,17rem)] md:mt-0 md:w-[min(34vw,26rem)] md:max-w-none">
          <FiloScene script={HIDING} view={[-190, -10, 600, 440]} still={0} className="absolute inset-0 h-full w-full" label={`A ${NAME} escondida atrás das roupas`} />
          <svg viewBox="-190 -10 600 440" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <path d="M-190 20H410" stroke="rgb(var(--night))" strokeWidth="9" />
            <g dangerouslySetInnerHTML={{ __html: FRONT }} />
          </svg>
        </div>
      </div>
    </div>
  );
}
