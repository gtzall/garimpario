import type { Product } from "../shared/types.js";
import { LOST_PAGE, ORDER_PAGE, ORIGIN, PAGES, fullTitle, pieceSeo, type PageSeo } from "../shared/pages.js";

/** vercel.json sends every address that is not a file here as /api?page=<path>. Null for an API call. */
export function pagePath(url: URL): string | null {
  const page = url.searchParams.get("page");
  return page === null || url.searchParams.has("route") || !/^\/api\/?$/.test(url.pathname) && url.pathname.startsWith("/api/") ? null : `/${page.replace(/^\/+|\/+$/g, "")}`;
}

/** What is typed into a listing is text in every place it lands, never markup. */
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The same document with the head of one page. Replacers are functions: a `$` in a title means nothing special. */
export function withHead(template: string, path: string, page: PageSeo): string {
  const url = escape(ORIGIN + path);
  const title = escape(fullTitle(page.title));
  const text = escape(page.description);
  const content = (html: string, key: string, value: string) => html.replace(new RegExp(`(<meta (?:name|property)="${key}" content=")[^"]*`), (_, tag: string) => tag + value);
  let html = template.replace(/<title>[^<]*/, () => `<title>${title}`).replace(/(<link rel="canonical" href=")[^"]*/, (_, tag: string) => tag + url);
  for (const [key, value] of Object.entries({ description: text, "og:title": title, "og:description": text, "og:url": url })) html = content(html, key, value);
  if (page.image) {
    // the size in the document is the one of the drawing of the shop
    html = content(html, "og:image", escape(ORIGIN + page.image)).replace(/\s*<meta property="og:image:(?:width|height)"[^>]*>/g, "");
  }
  return page.noindex ? html.replace("</title>", () => `</title>\n    <meta name="robots" content="noindex" />`) : html;
}

/** Status, document and how many seconds the edge may keep it. */
export async function renderPage(path: string, template: string, products: () => Promise<Product[]>): Promise<{ status: number; html: string; seconds: number }> {
  const known: PageSeo | undefined = Object.hasOwn(PAGES, path) ? PAGES[path as keyof typeof PAGES] : /^\/pedido\/[^/]+$/.test(path) ? ORDER_PAGE : undefined;
  if (known) return { status: 200, html: withHead(template, path, known), seconds: 300 };
  const lost = { status: 404, html: withHead(template, "/404", LOST_PAGE), seconds: 60 };
  const id = path.match(/^\/peca\/([^/]+)$/)?.[1];
  if (!id) return lost;
  try {
    const piece = (await products()).find((p) => p.id === id);
    return piece ? { status: 200, html: withHead(template, `/peca/${encodeURIComponent(id)}`, pieceSeo(piece)), seconds: 60 } : lost;
  } catch (e) {
    // the page itself tells the visitor and offers to try again
    console.error("page error", path, e);
    return { status: 503, html: template, seconds: 0 };
  }
}
