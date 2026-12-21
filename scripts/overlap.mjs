// Filó may not stand over a product image, a price, a link or a button. This measures it in a real browser:
// home, catalogue, product, bag and checkout, at three sizes, during and after the intro.
// npm run test:overlap  (Edge or Chrome; another path in BROWSER). Uses its own empty store and a throwaway account.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "vite";

const PORT = 5180;
const BASE = `http://localhost:${PORT}`;
const SIZES = [[1440, 900], [768, 1024], [375, 812]];
const EDGE = "C:/Program Files (x86)/Microsoft/EdgeCore"; // its folder is named after the version
const BROWSER = [process.env.BROWSER, ...(existsSync(EDGE) ? readdirSync(EDGE).map((v) => `${EDGE}/${v}/msedge.exe`).reverse() : []), "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs inside the page from its first moment: samples every 50 ms and keeps each pair that touches. */
function sampler() {
  const log = (window.__overlap = { seen: {}, hits: {}, errors: [], doorsGone: null, introGone: null });
  const shows = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const meet = (a, b) => ({ left: Math.max(a.left, b.left), right: Math.min(a.right, b.right), top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) });
  /** the part of a box that no ancestor cuts away */
  const seenPart = (el) => {
    let box = meet(el.getBoundingClientRect(), { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      const r = p.getBoundingClientRect();
      if (s.overflowX !== "visible" && s.display !== "inline" && !(p instanceof SVGElement)) box = meet(box, r);
      if (s.clipPath.startsWith("inset")) box = meet(box, { left: -1e4, right: 1e4, top: -1e4, bottom: r.bottom });
    }
    return box;
  };
  const sample = () => {
    const page = document.querySelector("#conteudo");
    if (!page) return;
    const doors = document.querySelector(".doors:not(.doors-floor)");
    const now = Math.round(performance.now());
    if (doors) log.doorsSeen = true;
    const her = [];
    const back = doors?.querySelector(".doors-back").getBoundingClientRect();
    const stage = doors?.getBoundingClientRect();
    if (back && back.top >= stage.bottom) log.introGone ??= now;
    if (log.doorsSeen && !doors) log.doorsGone ??= now;
    document.querySelectorAll('g[filter="url(#filo-cut)"]').forEach((g) => {
      if (g.closest("footer,header") || !shows(g)) return;
      const own = g.closest("#filo");
      const intro = doors?.contains(g);
      her.push([own ? own.dataset.state : intro ? "intro" : "scene", seenPart(g), g.closest("button,a")]);
    });
    document.querySelectorAll(".speech.is-on").forEach((el) => shows(el) && her.push(["speech", seenPart(el), null]));
    const leaves = doors ? [...doors.querySelectorAll(".leaf-front,.leaf-inner")].map((l) => l.getBoundingClientRect()).concat(back) : [];
    const targets = [];
    page.querySelectorAll("img,a,button,[data-hook]").forEach((el) => targets.push([el, `${el.tagName.toLowerCase()} ${(el.getAttribute("aria-label") || el.textContent || el.alt || el.className || "").toString().trim().slice(0, 32)}`]));
    const words = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) if (/R\$\s?\d/.test(words.currentNode.textContent)) targets.push([words.currentNode.parentElement, `price ${words.currentNode.textContent.trim().slice(0, 16)}`]);
    for (const [who, box, control] of her) {
      if (box.right - box.left < 2 || box.bottom - box.top < 2) continue;
      log.seen[who] = (log.seen[who] ?? 0) + 1;
      for (const [el, name] of targets) {
        if (el.closest("#filo,.doors") || el === control || control?.contains(el) || !shows(el)) continue;
        const o = meet(box, seenPart(el));
        const w = o.right - o.left;
        const h = o.bottom - o.top;
        if (w <= 3 || h <= 3) continue;
        // a closed door is in front of both, and the back of the wardrobe is between her and the page
        const x = (o.left + o.right) / 2;
        const y = (o.top + o.bottom) / 2;
        if (leaves.some((l) => x > l.left && x < l.right && y > l.top && y < l.bottom)) continue;
        // a stage scrolls under the buy bar of a phone: the bar is in front of her
        if (who === "scene" && el.contains(document.elementFromPoint(x, y))) continue;
        const key = `${who} over ${name}`;
        const hit = (log.hits[key] ??= { n: 0, first: now, size: "" });
        hit.n++;
        hit.last = now;
        hit.size = `${Math.round(w)}x${Math.round(h)}`;
      }
    }
  };
  setInterval(() => {
    try {
      sample();
    } catch (e) {
      if (log.errors.length < 3) log.errors.push(String(e));
    }
  }, 50);
}

async function openBrowser() {
  const profile = mkdtempSync(path.join(tmpdir(), "filo-edge-"));
  const proc = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--force-prefers-no-reduced-motion", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const port = await new Promise((ok, fail) => {
    let text = "";
    proc.stderr.on("data", (d) => {
      text += d;
      const m = text.match(/ws:\/\/127\.0\.0\.1:(\d+)/);
      if (m) ok(m[1]);
    });
    proc.on("exit", () => fail(new Error("the browser closed before it was ready")));
  });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
  const waiting = new Map();
  let id = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    const w = waiting.get(d.id);
    if (!w) return;
    waiting.delete(d.id);
    clearTimeout(w.timer);
    if (d.error) w.fail(new Error(d.error.message));
    else w.ok(d.result);
  };
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(new Error(`${method} did not answer`)), 20_000);
      waiting.set(++id, { ok, fail, timer });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const close = async () => {
    const gone = new Promise((r) => proc.once("exit", r));
    await send("Browser.close").catch(() => proc.kill());
    await Promise.race([gone, sleep(4000)]);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // a file still held by the browser: the system clears its temp folder
    }
  };
  return { send, run, close };
}

if (!BROWSER) throw new Error("No Edge or Chrome found: set BROWSER.");
const store = mkdtempSync(path.join(tmpdir(), "filo-store-"));
process.env.DATA_DIR = store;
delete process.env.BLOB_READ_WRITE_TOKEN;
const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: "error" });
await server.listen();
const tab = await openBrowser();
const problems = [];
const met = new Set();

const call = (method, route, body) =>
  tab.run(`fetch("/api${route}", { method: "${method}", headers: { "content-type": "application/json" }, ${body ? `body: ${JSON.stringify(JSON.stringify(body))}` : ""} }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(r.status + " " + JSON.stringify(d)); return d; })`);

async function visit(label, route) {
  await tab.send("Page.navigate", { url: BASE + route });
  for (let i = 0; i < 100 && !(await tab.run('location.href !== "about:blank" && Boolean(document.querySelector("#conteudo h1"))').catch(() => false)); i++) await sleep(100);
  await sleep(4200);
  if (route.startsWith("/peca")) await tab.run(`[...document.querySelectorAll("#conteudo button")].find((b) => b.textContent.startsWith("Ver na")).click()`);
  const steps = await tab.run("Math.min(7, Math.ceil(document.documentElement.scrollHeight / innerHeight))");
  for (let i = 1; i < steps; i++) {
    await tab.run(`window.scrollTo({ top: ${i} * innerHeight * 0.9, behavior: "instant" })`);
    await sleep(1700); // she ducks and comes up somewhere else
  }
  const log = await tab.run("window.__overlap");
  const at = await tab.run("location.pathname");
  if (at !== route) problems.push(`${label}: ended at ${at}`);
  for (const e of log.errors) problems.push(`${label}: ${e}`);
  for (const [k, h] of Object.entries(log.hits)) problems.push(`${label}: ${k} ${h.size}, ${h.n} samples, ${h.first} to ${h.last} ms`);
  if (log.doorsSeen) {
    console.log(`${label}: she is gone at ${log.introGone} ms, the doors at ${log.doorsGone} ms`);
    if (!log.introGone || log.introGone > log.doorsGone) problems.push(`${label}: she outlasts the doors`);
  }
  // with no free place she stays away: right, as long as it is not everywhere
  const seen = Object.keys(log.seen);
  if (seen.length) met.add(label.split(" ")[1]);
  console.log(label, seen.length ? JSON.stringify(log.seen) : "no free place, she stayed away");
}

try {
  await tab.send("Page.enable");
  await tab.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${sampler})()` });
  const email = `teste-${randomBytes(4).toString("hex")}@exemplo.test`;
  let order;
  let pieces;
  for (const [w, h] of SIZES) {
    await tab.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 768 });
    await tab.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
    // the first load is only the dev server warming up; then a first visit again
    if (!order) await tab.send("Page.navigate", { url: BASE }).then(() => sleep(8000));
    await tab.run("localStorage.clear(), sessionStorage.clear()");
    await visit(`${w} home`, "/");
    if (!order) {
      const all = (await call("GET", "/catalog")).products.filter((p) => p.status === "available");
      // the piece whose page is measured is one she can put on
      pieces = all.sort((a, b) => Number(/camis|polo/i.test(a.title)) - Number(/camis|polo/i.test(b.title))).map((p) => p.id);
      // a shop with a PIX key, so that the code is on the page
      await call("POST", "/admin/setup", { email, password: randomBytes(12).toString("base64url") });
      await call("PUT", "/admin/settings", { pixKey: email, pixName: "Loja de Teste", pixCity: "Sao Paulo" });
      await call("POST", "/auth/signup", { name: "Conta de Teste", email, password: randomBytes(12).toString("base64url") });
      await call("POST", "/cart", { productId: pieces[0] });
      order = (await call("POST", "/orders", { name: "Conta de Teste", phone: "11 90000-0000", address: "Rua de Teste, 1, 00000-000" })).id;
      await call("POST", "/cart", { productId: pieces[1] });
    }
    await visit(`${w} catalogue`, "/arara");
    await visit(`${w} product`, `/peca/${pieces.at(-1)}`);
    await visit(`${w} bag`, "/sacola");
    await visit(`${w} checkout`, `/pedido/${order}`);
  }
} catch (e) {
  problems.push(`stopped: ${e.message}`);
}
for (const page of ["home", "catalogue", "product", "bag", "checkout"]) if (!met.has(page)) problems.push(`${page}: Filó was never seen, nothing was measured`);
await finish();
async function finish() {
  await tab.close();
  await server.close();
  rmSync(store, { recursive: true, force: true });
}
console.log(problems.length ? `\n${problems.join("\n")}` : "\nno overlaps");
process.exit(problems.length ? 1 : 0);
