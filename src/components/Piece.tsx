import { useId } from "react";
import { artOf, cutFor, type Balance, type ClothCut, type ObjectCut } from "@/lib/cutouts";
import { BLOCK, HOOK, PHOTO, silhouette } from "@/lib/garments";

const EDGE = "rgb(var(--panel))";

/** Takes the warm cast of the photo off one piece. */
const WhiteBalance = ({ id, gain: [r, g, b], box: [x, y, width, height] }: { id: string; gain: Balance; box: ObjectCut["box"] }) => (
  <filter id={id} filterUnits="userSpaceOnUse" x={x} y={y} width={width} height={height} colorInterpolationFilters="sRGB">
    <feColorMatrix values={`${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0`} />
  </filter>
);

function ObjectSticker({ cut, title, edge }: { cut: ObjectCut; title?: string; edge: boolean }) {
  const id = useId();
  const [x, y, w, h] = cut.box;
  const outline = (
    <>
      {cut.shapes.map((d) => <path key={d} d={d} />)}
      {cut.mirrorTop && <path d={cut.mirrorTop} />}
    </>
  );
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} className="block h-full w-full" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={w} height={h}>
        <g fill="#fff">{cut.shapes.map((d) => <path key={d} d={d} />)}</g>
        {cut.wires?.map(([d, sw]) => <path key={d} d={d} fill="none" stroke="#fff" strokeWidth={sw} />)}
      </mask>
      {edge && (
        <g fill={EDGE} stroke={EDGE} strokeWidth="16" strokeLinejoin="round">
          {outline}
          {cut.wires?.map(([d, sw]) => <path key={d} d={d} fill="none" strokeWidth={sw + 16} />)}
        </g>
      )}
      {cut.balance && <WhiteBalance id={`${id}b`} gain={cut.balance} box={cut.box} />}
      <g filter={cut.balance && `url(#${id}b)`}>
      <g mask={`url(#${id})`}><image href={PHOTO} width="1600" height="900" /></g>
      {cut.mirrorTop && (
        <>
          <clipPath id={`${id}m`}><path d={cut.mirrorTop} /></clipPath>
          <g clipPath={`url(#${id}m)`}><image href={PHOTO} width="1600" height="900" transform="translate(0 4) scale(1 -1)" /></g>
        </>
      )}
      </g>
    </svg>
  );
}

export function Hanger({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 64" className={`block ${className}`} aria-hidden>
      <path d="M120 34V22C120 16 130 14 130 6C130 -2 112 -2 112 7" fill="none" stroke="rgb(var(--panel))" strokeWidth="4" strokeLinecap="round" />
      <path d="M120 32L52 58Q46 62 52 62H188Q194 62 188 58Z" fill="none" stroke="rgb(var(--blue))" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

function ClothGarment({ cut, art, title, edge }: { cut: ClothCut; art: string; title?: string; edge: boolean }) {
  const [x, y, width, height] = BLOCK;
  return (
    <svg viewBox={BLOCK.join(" ")} className="block h-full w-full" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={HOOK} fill="none" stroke={EDGE} strokeWidth="4.5" strokeLinecap="round" />
      {edge && <g fill={EDGE} stroke={EDGE} strokeWidth="11" strokeLinejoin="round">{silhouette(cut).map((d) => <path key={d} d={d} />)}</g>}
      <image href={art} x={x} y={y} width={width} height={height} />
    </svg>
  );
}

/**
 * A piece for sale: a die-cut of the photo, or a drawn garment. Anything the
 * admin uploads later has no cutout and shows as a plain photo print. `large`
 * is for a garment shown much bigger than a card.
 */
export function Piece({ images, title, edge = true, eager = false, large = false }: { images: string[]; title?: string; edge?: boolean; eager?: boolean; large?: boolean }) {
  const cut = cutFor(images);
  if (cut?.kind === "object") return <ObjectSticker cut={cut} title={title} edge={edge} />;
  if (cut?.kind === "cloth") return <ClothGarment cut={cut} art={artOf(images, large ? "frente-g" : "frente")} title={title} edge={edge} />;
  if (!images[0]) return <span className="flex h-full min-h-24 w-full items-center justify-center bg-panel p-4 text-center text-[15px] text-night/80">Sem foto ainda</span>;
  return <img src={images[0]} alt={title ?? ""} loading={eager ? "eager" : "lazy"} className="block h-full w-full border-[6px] border-panel object-cover" />;
}
