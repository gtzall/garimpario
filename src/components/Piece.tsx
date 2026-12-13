import { useId } from "react";
import { cutFor, type Balance, type ClothCut, type ObjectCut } from "@/lib/cutouts";
import { BLOCK, COLLAR, DETAILS, HOOK, PHOTO, panelsOf } from "@/lib/garments";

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

function ClothGarment({ cut, title, edge }: { cut: ClothCut; title?: string; edge: boolean }) {
  const id = useId();
  const panels = panelsOf(cut);
  const collar = COLLAR[cut.cut];
  const { lines, dots } = DETAILS[cut.cut];
  return (
    <svg viewBox={BLOCK.join(" ")} className="block h-full w-full" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={HOOK} fill="none" stroke={EDGE} strokeWidth="4.5" strokeLinecap="round" />
      {edge && (
        <g fill={EDGE} stroke={EDGE} strokeWidth="11" strokeLinejoin="round">
          {panels.map(({ d }) => <path key={d} d={d} />)}
          {collar && <path d={collar} />}
        </g>
      )}
      {cut.balance && <WhiteBalance id={`${id}b`} gain={cut.balance} box={[-12, 0, 264, 300]} />}
      {panels.map(({ d, at, from, turn }, i) => (
        <g key={d}>
          <clipPath id={`${id}${i}`}><path d={d} /></clipPath>
          <g clipPath={`url(#${id}${i})`}>
            <rect x="-12" y="0" width="264" height="300" fill={cut.base} />
            <g filter={cut.balance && `url(#${id}b)`}>
              <image href={PHOTO} width="1600" height="900" transform={`translate(${at.join(" ")}) rotate(${turn}) scale(${cut.scale}) translate(${-from[0]} ${-from[1]})`} />
            </g>
          </g>
          <path d={d} fill="none" stroke="rgb(38 10 28 / .28)" strokeWidth="1.2" />
        </g>
      ))}
      {collar && <path d={collar} fill={cut.base} stroke="rgb(38 10 28 / .4)" strokeWidth="1.2" />}
      {lines.map((l) => <path key={l.d} d={l.d} fill="none" stroke={l.color === "thread" ? cut.thread : l.color} strokeWidth={l.width} strokeDasharray={l.dash ? "3 2.4" : undefined} opacity={l.opacity} />)}
      {dots.map((o) => <circle key={o.y} cx={o.x} cy={o.y} r={o.r} fill={o.fill} stroke={o.line} strokeWidth=".8" />)}
    </svg>
  );
}

/**
 * A piece for sale. With a cutout it is a die-cut of the photo; anything the
 * admin uploads later has no cutout and shows as a plain photo print.
 */
export function Piece({ images, title, edge = true, eager = false }: { images: string[]; title?: string; edge?: boolean; eager?: boolean }) {
  const cut = cutFor(images);
  if (cut?.kind === "object") return <ObjectSticker cut={cut} title={title} edge={edge} />;
  if (cut?.kind === "cloth") return <ClothGarment cut={cut} title={title} edge={edge} />;
  if (!images[0]) return <span className="flex h-full min-h-24 w-full items-center justify-center bg-panel p-4 text-center text-[15px] text-night/80">Sem foto ainda</span>;
  return <img src={images[0]} alt={title ?? ""} loading={eager ? "eager" : "lazy"} className="block h-full w-full border-[6px] border-panel object-cover" />;
}
