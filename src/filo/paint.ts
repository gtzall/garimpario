// Puts new markup into an svg group. When only numbers changed, which is every
// frame of a movement, it sets just the attributes that differ instead of
// building the drawing again.

const ATTR = /([\w:-]+)="([^"]*)"/g;
const nameOf = (tag: string) => tag.slice(0, tag.search(/[\s/>]/));

export interface Painted {
  html: string;
  tags: string[];
}

export function paint(g: Element, html: string, last: Painted): void {
  if (html === last.html) return;
  const tags = html.split("<");
  const same = tags.length === last.tags.length && tags.every((t, i) => nameOf(t) === nameOf(last.tags[i]));
  if (!same) {
    g.innerHTML = html;
    Object.assign(last, { html, tags });
    return;
  }
  const els = g.getElementsByTagName("*");
  let n = 0;
  for (let i = 1; i < tags.length; i++) {
    const t = tags[i];
    if (t[0] === "/") continue;
    const el = els[n++];
    if (t === last.tags[i] || !el) continue;
    for (const [, k, v] of t.matchAll(ATTR)) if (el.getAttribute(k) !== v) el.setAttribute(k, v);
  }
  Object.assign(last, { html, tags });
}
