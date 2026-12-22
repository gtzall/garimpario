import { createServer, type Connect, type Plugin, type ViteDevServer } from "vite";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

type Server = typeof import("./app");

/** Pages answer with the status and tags Vercel gives them. Files were already served before this runs. */
const pages = (vite: ViteDevServer, template: (url: string) => Promise<string>): Connect.NextHandleFunction => async (req, res, next) => {
  // the middleware before this one has rewritten `url` to /index.html
  const address = (req.originalUrl ?? "/").split("?")[0];
  if (req.method !== "GET" || !req.headers.accept?.includes("text/html")) return next();
  try {
    const { page } = (await vite.ssrLoadModule("/server/app.ts")) as Server;
    const response = await page(address.replace(/(?!^)\/+$/, ""), await template(address));
    // the headers of vercel.json are already set on the preview server
    res.writeHead(response.status, { "content-type": "text/html; charset=utf-8" });
    res.end(await response.text());
  } catch (e) {
    next(e);
  }
};

const api = (vite: ViteDevServer): Connect.NextHandleFunction => async (req, res) => {
  try {
    const { handle } = (await vite.ssrLoadModule("/server/app.ts")) as Server;
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const url = `http://${req.headers.host}/api${req.url}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const response = await handle(new Request(url, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined }));
    res.statusCode = response.status;
    response.headers.forEach((v, k) => res.setHeader(k, v));
    const cookies = response.headers.getSetCookie();
    if (cookies.length) res.setHeader("set-cookie", cookies);
    if (response.body) Readable.fromWeb(response.body as never).pipe(res);
    else res.end();
  } catch (e) {
    vite.ssrFixStacktrace(e as Error);
    console.error(e);
    res.statusCode = 500;
    res.end("Internal error");
  }
};

/** Serves /api/* and the pages from server/app.ts during `vite dev` and `vite preview`, the same handler Vercel runs. */
export function apiDevServer(): Plugin {
  return {
    name: "garimpario-api",
    configureServer(server) {
      server.middlewares.use("/api", api(server));
      return () => void server.middlewares.use(pages(server, async (url) => server.transformIndexHtml(url, await readFile(path.resolve(server.config.root, "index.html"), "utf8"))));
    },
    async configurePreviewServer(server) {
      // preview has no module loader, so it borrows one from a dev server that never listens
      const vite = await createServer({ root: server.config.root, configFile: false, appType: "custom", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, resolve: { alias: server.config.resolve.alias } });
      server.httpServer.on("close", () => void vite.close());
      server.middlewares.use("/api", api(vite));
      return () => void server.middlewares.use(pages(vite, () => readFile(path.resolve(server.config.root, "dist/index.html"), "utf8")));
    },
  };
}
