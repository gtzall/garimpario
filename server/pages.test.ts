// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pagePath, renderPage } from "./pages";
import { seedProducts } from "./seed";

const template = readFileSync("index.html", "utf8");
const [piece] = seedProducts();
const nasty = { ...piece, id: "x", title: `Saia "$&" <script>alert(1)</script>`, images: [] };
const open = (path: string) => renderPage(path, template, async () => [piece, nasty]);

describe("pages", () => {
  it("gives a piece its own title, description and picture", async () => {
    const { status, html } = await open(`/peca/${piece.id}`);
    expect(status).toBe(200);
    expect(html).toContain(`<title>${piece.title} | Garimpário</title>`);
    expect(html).toContain(`<meta property="og:title" content="${piece.title} | Garimpário"`);
    expect(html).toContain(`content="https://garimpario-demo.vercel.app${piece.images[0]}"`);
    expect(html).toContain(`<link rel="canonical" href="https://garimpario-demo.vercel.app/peca/${piece.id}"`);
    expect(html).not.toContain("og-image.jpg");
  });

  it("writes what a listing says as text", async () => {
    const { html } = await open("/peca/x");
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&#34;$&#38;&#34; &#60;script&#62;");
  });

  it("answers 404 for pieces and addresses that do not exist", async () => {
    for (const path of ["/peca/nada", "/nada", "/peca/x/y", "/constructor", "/pedido"]) expect((await open(path)).status, path).toBe(404);
    for (const path of ["/", "/arara", "/pedido/abc", "/admin"]) expect((await open(path)).status, path).toBe(200);
    expect((await open("/sacola")).html).toContain('name="robots" content="noindex"');
  });

  it("still opens the page when the store is away", async () => {
    expect((await renderPage("/peca/x", template, () => Promise.reject(new Error("away")))).status).toBe(503);
  });

  it("tells a page from an API call", () => {
    const at = (s: string) => pagePath(new URL(s, "http://x"));
    expect(at("/api?page=/peca/a")).toBe("/peca/a");
    expect(at("/arara?page=/arara/&tamanho=M")).toBe("/arara");
    expect(at("/api?route=catalog")).toBeNull();
    expect(at("/api/orders?page=2")).toBeNull();
  });
});
