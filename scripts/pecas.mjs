// Draws the garments into public/seed. The drawing is code in scripts/pecas, painted on a canvas by a real browser.
// npm run draw:pecas                 every piece (Edge or Chrome; another path in BROWSER)
// npm run draw:pecas -- polo-roxa    only these
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "vite";

const EDGE = "C:/Program Files (x86)/Microsoft/EdgeCore"; // its folder is named after the version
const BROWSER = [process.env.BROWSER, ...(existsSync(EDGE) ? readdirSync(EDGE).map((v) => `${EDGE}/${v}/msedge.exe`).reverse() : []), "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
if (!BROWSER) throw new Error("No Edge or Chrome found: set BROWSER to its path.");
const OUT = path.resolve("public/seed");
const LIMIT = 240_000;

let finish;
const finished = new Promise((ok, fail) => {
  finish = (error) => (error ? fail(new Error(error)) : ok());
  setTimeout(() => fail(new Error("the drawing did not finish in time")), LIMIT).unref();
});
/** The page sends each file here as it is ready. */
const receive = {
  name: "receive-pieces",
  configureServer(server) {
    server.middlewares.use("/__peca", (req, res) => {
      const name = new URL(req.url, "http://x").searchParams.get("nome") ?? "";
      const parts = [];
      req.on("data", (d) => parts.push(d));
      req.on("end", () => {
        const body = Buffer.concat(parts);
        res.end();
        if (name === "fim") return finish();
        if (name === "erro") return finish(body.toString());
        if (!/^[a-z-]+\.(webp|jpg)$/.test(name)) return finish(`strange file name: ${name}`);
        writeFileSync(path.join(OUT, name), body);
        console.log(`${name.padEnd(34)} ${(body.length / 1024).toFixed(1)} KB`);
      });
    });
  },
};

const server = await createServer({ configFile: false, root: process.cwd(), logLevel: "error", appType: "mpa", optimizeDeps: { noDiscovery: true }, plugins: [receive], server: { port: 5195, hmr: false, watch: null }, resolve: { alias: { "@": path.resolve("src"), "@shared": path.resolve("shared") } } });
await server.listen();
const profile = mkdtempSync(path.join(tmpdir(), "pecas-edge-"));
const url = `${server.resolvedUrls.local[0]}scripts/pecas/index.html?so=${process.argv.slice(2).join(",")}`;
const browser = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", url], { stdio: "ignore" });
try {
  await finished;
} finally {
  const gone = new Promise((r) => browser.once("exit", r));
  browser.kill();
  await Promise.race([gone, new Promise((r) => setTimeout(r, 4000))]);
  await server.close();
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // a file still held by the browser: the system clears its temp folder
  }
}
process.exit(0);
