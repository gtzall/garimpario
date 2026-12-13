import type { SVGProps } from "react";

// Hand-drawn set: square caps, 1.6 stroke, slightly off-axis like a marker on lacquer.
type P = SVGProps<SVGSVGElement>;
const base = (props: P): P => ({
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "square",
  strokeLinejoin: "miter",
  "aria-hidden": true,
  ...props,
});

export const IconBag = (p: P) => (
  <svg {...base(p)}><path d="M4.5 8.5h15l-1.2 11.8H5.6z" /><path d="M8.5 8.5V7a3.5 3.5 0 0 1 7 0v1.5" /></svg>
);
export const IconUser = (p: P) => (
  <svg {...base(p)}><circle cx="12" cy="8.2" r="3.6" /><path d="M4.8 20.5c.9-4 3.6-6 7.2-6s6.3 2 7.2 6" /></svg>
);
export const IconClose = (p: P) => (
  <svg {...base(p)}><path d="M5.5 5.8l13 12.6M18.4 5.6 5.7 18.3" /></svg>
);
export const IconMenu = (p: P) => (
  <svg {...base(p)}><path d="M3.5 7.2h17M3.5 12h12M3.5 16.8h17" /></svg>
);
export const IconCopy = (p: P) => (
  <svg {...base(p)}><rect x="8.5" y="8.5" width="11" height="11" /><path d="M15.5 8.5v-4h-11v11h4" /></svg>
);
export const IconTrash = (p: P) => (
  <svg {...base(p)}><path d="M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5" /></svg>
);
export const IconGrip = (p: P) => (
  <svg {...base(p)} strokeWidth={2.6}><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" /></svg>
);
export const IconUpload = (p: P) => (
  <svg {...base(p)}><path d="M12 16V4.5M7.5 9 12 4.5 16.5 9" /><path d="M4.5 14.5v5h15v-5" /></svg>
);
export const IconPlus = (p: P) => (
  <svg {...base(p)}><path d="M12 4.5v15M4.5 12h15" /></svg>
);
export const IconSearch = (p: P) => (
  <svg {...base(p)}><circle cx="10.5" cy="10.3" r="5.9" /><path d="M15 14.8l5.4 5.5" /></svg>
);
export const IconHeart = ({ filled, ...p }: P & { filled?: boolean }) => (
  <svg {...base(p)}><path d="M12 20.2C5.5 15.6 3.6 12.4 3.8 9.2 4 6.3 6.2 4.6 8.4 4.700c1.7.1 3 1.1 3.7 2.7.6-1.6 2-2.6 3.7-2.6 2.5 0 4.5 2 4.4 4.7-.1 3.1-2.3 6.3-8.2 10.700z" fill={filled ? "currentColor" : "none"} />{filled && <path className="heart-seam" transform="translate(3.1 2.9) scale(.742)" strokeWidth="1.9" strokeDasharray="2.5 2.6" stroke="rgb(var(--ground))" d="M12 20.2C5.5 15.6 3.6 12.4 3.8 9.2 4 6.3 6.2 4.6 8.4 4.7c1.7.1 3 1.1 3.7 2.7.6-1.6 2-2.6 3.7-2.6 2.5 0 4.5 2 4.4 4.7-.1 3.1-2.3 6.3-8.2 10.7z" />}</svg>
);
