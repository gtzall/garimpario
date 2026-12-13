import { useId } from "react";
import { cutFor, type Balance, type ClothCut, type GarmentCut, type ObjectCut } from "@/lib/cutouts";

const PHOTO = "/seed/mesa.jpg";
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

// Panels on a 240x300 block, sewn from the photographed cloth.
const PANELS: Record<GarmentCut, { left: string; right: string; sleeveL?: string; sleeveR?: string }> = {
  shirt: {
    left: "M88 20L121 44V276Q90 284 58 274L64 112L56 38Z",
    right: "M152 20L119 44V276Q150 284 182 274L176 112L184 38Z",
    sleeveL: "M58 36Q44 42 38 62L12 218L46 226L67 112Z",
    sleeveR: "M182 36Q196 42 202 62L228 218L194 226L173 112Z",
  },
  henley: {
    left: "M92 20Q104 34 121 36V272Q90 280 60 270L66 110L58 36Z",
    right: "M148 20Q136 34 119 36V272Q150 280 180 270L174 110L182 36Z",
    sleeveL: "M60 34Q44 40 38 60L20 214L52 220L68 110Z",
    sleeveR: "M180 34Q196 40 202 60L220 214L188 220L172 110Z",
  },
  polo: {
    left: "M90 20L121 46V258Q92 264 62 256L64 112L56 36Z",
    right: "M150 20L119 46V258Q148 264 178 256L176 112L184 36Z",
    sleeveL: "M58 34Q42 42 34 60L14 116L56 132L66 108Z",
    sleeveR: "M182 34Q198 42 206 60L226 116L184 132L174 108Z",
  },
  tee: {
    left: "M86 20Q98 46 121 48V262Q90 268 56 260L60 112L52 36Z",
    right: "M154 20Q142 46 119 48V262Q150 268 184 260L180 112L188 36Z",
    sleeveL: "M54 34Q38 42 28 60L4 116L50 136L62 110Z",
    sleeveR: "M186 34Q202 42 212 60L236 116L190 136L178 110Z",
  },
  blouse: {
    left: "M82 20L121 78V250Q86 262 48 246L60 112L54 34Z",
    right: "M158 20L119 78V250Q154 262 192 246L180 112L186 34Z",
    sleeveL: "M56 32Q36 42 26 70L2 176Q22 196 48 186L64 110Z",
    sleeveR: "M184 32Q204 42 214 70L238 176Q218 196 192 186L176 110Z",
  },
  jeans: {
    left: "M66 18L121 22V96L112 292L52 288L58 110Z",
    right: "M174 18L119 22V96L128 292L188 288L182 110Z",
  },
};

function Details({ cut, thread }: { cut: GarmentCut; thread: string }) {
  const stitch = { fill: "none", stroke: thread, strokeWidth: 1.2, strokeDasharray: "3 2.4", opacity: 0.75 } as const;
  const buttons = (ys: number[]) => ys.map((y) => <circle key={y} cx="120" cy={y} r="3.4" fill="#f4efe6" stroke="rgb(38 10 28 / .45)" strokeWidth=".8" />);
  const seam = <path d="M120 46V276" stroke="rgb(38 10 28 / .35)" strokeWidth="1.4" />;
  switch (cut) {
    case "shirt":
      return <>{seam}<path d="M112 50V276M128 50V276M62 266Q90 275 120 270Q150 275 178 266" {...stitch} />{buttons([62, 98, 134, 170, 206, 242])}</>;
    case "henley":
      return <>{<path d="M120 38V118" stroke="rgb(38 10 28 / .35)" strokeWidth="1.4" />}<path d="M111 38V124H129V38M64 261Q92 270 120 266Q148 270 176 261" {...stitch} />{buttons([52, 76, 100])}</>;
    case "polo":
      return <><path d="M120 46V112" stroke="rgb(38 10 28 / .4)" strokeWidth="1.4" /><path d="M111 52V116H129V52M66 248Q92 255 120 252Q148 255 174 248M20 108L58 123M220 108L182 123" {...stitch} />{buttons([64, 90])}</>;
    case "tee":
      return <path d="M60 252Q90 259 120 256Q150 259 180 252M10 108L53 127M230 108L187 127" {...stitch} />;
    case "blouse":
      return <path d="M120 84V250M54 238Q86 252 120 246Q154 252 186 238M6 168Q24 186 49 177M234 168Q216 186 191 177" {...stitch} />;
    case "jeans":
      return (
        <>
          <path d="M64 34L176 34M120 34V96M120 96L110 290M120 96L130 290" stroke="rgb(20 24 40 / .45)" strokeWidth="1.6" fill="none" />
          <path d="M65 38H175M124 38V84Q124 92 120 96M70 40Q76 66 60 72M170 40Q164 66 180 72M55 280L112 284M128 284L185 280" {...stitch} opacity={1} />
          <circle cx="120" cy="27" r="3.6" fill="#c98e45" />
        </>
      );
  }
}

/** Collars and neckbands sit over the panels, in the same cloth, one tone darker. */
const COLLAR: Partial<Record<GarmentCut, string>> = {
  shirt: "M88 20Q120 10 152 20L160 26L138 58L120 43L102 58L80 26Z",
  henley: "M90 18Q120 8 150 18L148 24Q136 38 120 38Q104 38 92 24Z",
  polo: "M88 20Q120 10 152 20L158 30L134 60L120 45L106 60L82 30Z",
  tee: "M84 19Q98 52 120 52Q142 52 156 19L150 18Q138 42 120 42Q102 42 90 18Z",
};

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
  const p = PANELS[cut.cut];
  const parts = [p.sleeveL, p.sleeveR, p.left, p.right].filter((d): d is string => Boolean(d));
  // panel centre on the block, source of cloth in the photo
  const placed: [string, [number, number], [number, number], number][] = [];
  if (p.sleeveL && p.sleeveR) placed.push([p.sleeveL, [36, 128], cut.cloth[2], 12], [p.sleeveR, [204, 128], cut.cloth[3], -12]);
  placed.push([p.left, [88, 150], cut.cloth[0], 0], [p.right, [152, 150], cut.cloth[1], 0]);
  const collar = COLLAR[cut.cut];
  return (
    <svg viewBox="-12 -38 264 348" className="block h-full w-full" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d="M120 18V2C120 -8 131 -10 131 -20C131 -30 111 -31 111 -19" fill="none" stroke={EDGE} strokeWidth="4.5" strokeLinecap="round" />
      {edge && (
        <g fill={EDGE} stroke={EDGE} strokeWidth="11" strokeLinejoin="round">
          {parts.map((d) => <path key={d} d={d} />)}
          {collar && <path d={collar} />}
        </g>
      )}
      {cut.balance && <WhiteBalance id={`${id}b`} gain={cut.balance} box={[-12, 0, 264, 300]} />}
      {placed.map(([d, [dx, dy], [sx, sy], lean], i) => (
        <g key={d}>
          <clipPath id={`${id}${i}`}><path d={d} /></clipPath>
          <g clipPath={`url(#${id}${i})`}>
            <rect x="-12" y="0" width="264" height="300" fill={cut.base} />
            <g filter={cut.balance && `url(#${id}b)`}>
              <image href={PHOTO} width="1600" height="900" transform={`translate(${dx} ${dy}) rotate(${90 - cut.angle + lean}) scale(${cut.scale}) translate(${-sx} ${-sy})`} />
            </g>
          </g>
          <path d={d} fill="none" stroke="rgb(38 10 28 / .28)" strokeWidth="1.2" />
        </g>
      ))}
      {collar && <path d={collar} fill={cut.base} stroke="rgb(38 10 28 / .4)" strokeWidth="1.2" />}
      <Details cut={cut.cut} thread={cut.thread} />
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
