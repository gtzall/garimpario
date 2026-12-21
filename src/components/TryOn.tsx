import { useState } from "react";
import { NAME, wornAs } from "@/lib/filo";
import { flatTop, type TopName } from "@/filo/draw";
import { FiloScene, walkOff, type Cue } from "./FiloScene";

/** The walk is drawn with the shopping bag; nothing is bought yet here. */
const unhand = (c: Cue): Cue => (typeof c.pose === "string" ? c : { ...c, pose: { ...c.pose, far: { ...c.pose.far, hold: undefined } } });

/** Behind the coat in the old top, the old top flies over it, out in the new one. */
const changing = (from: TopName, to: TopName): Cue[] => [
  ...walkOff(0, -120, 0, 4, 130).map(unhand),
  { at: 560, pose: "reach", x: 0, top: from },
  { at: 1050, pose: "reach", x: 0, top: to },
  ...walkOff(1250, 0, 120, 4, 130).map((c) => ({ ...unhand(c), top: to })),
  { at: 1850, pose: "hip", x: 120, top: to, face: { mood: "aprova" } },
];

/** "Ver na Filó": she puts on this piece. Only for pieces drawn for her, and only while for sale. */
export function TryOn({ images, available }: { images: string[]; available: boolean }) {
  const [on, setOn] = useState(0);
  const worn = wornAs(images);
  if (!worn || !available) return null;
  // jeans she already wears: she shows them with the top she has on
  const to: TopName = worn === "jeans" ? "henley" : worn;
  const from: TopName = to === "henley" ? "tee" : "henley";
  return (
    <div className="mt-5 border-t-2 border-dashed border-ink/30 pt-4">
      <button type="button" className="btn-line" onClick={() => setOn((n) => n + 1)} aria-expanded={on > 0} aria-controls="ver-na-filo">{on ? "De novo" : `Ver na ${NAME}`}</button>
      {on > 0 && (
        <div id="ver-na-filo" className="relative mt-3 h-[230px] overflow-hidden rounded-[6px] bg-blue/60">
          <FiloScene key={on} script={changing(from, to)} top={from} view={[-160, -40, 540, 460]} className="absolute inset-0 h-full w-full" label={`A ${NAME} vestindo a peça`} />
          {/* the coat she changes behind, on its hook, and the old top going over it */}
          <svg viewBox="-160 -40 540 460" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <path d="M110 40v-24" stroke="#3a1524" strokeWidth="4" />
            <path d="M60 60q50-30 100 0l26 300H34z" fill="#33415c" stroke="#222c43" strokeWidth="4" />
            <path d="M110 52v300" stroke="#222c43" strokeWidth="3" strokeDasharray="5 4" />
            <g key={on} className="over-coat" dangerouslySetInnerHTML={{ __html: flatTop(from) }} />
          </svg>
        </div>
      )}
      <p className="mt-2 text-[15px]">Ilustração: mostra a peça na {NAME}, não o caimento real.</p>
    </div>
  );
}
