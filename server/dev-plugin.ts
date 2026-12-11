import type { Plugin } from "vite";
import { Readable } from "node:stream";

/** Serves /api/* from server/app.ts during `vite dev`, the same handler Vercel runs. */
export function apiDevServer(): Plugin {
  return {
    name: "garimpario-api",
    configureServer(server) {
      server.middlewares.use("/api", async (req, res) => {
        try {
          const { handle } = (await server.ssrLoadModule("/server/app.ts")) as typeof import("./app");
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
          server.ssrFixStacktrace(e as Error);
          res.statusCode = 500;
          res.end(String(e));
        }
      });
    },
  };
}
