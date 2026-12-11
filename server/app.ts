import { z } from "zod";
import type { Category, CartView, Me, Order, OrderStatus, Product, Settings } from "../shared/types.js";
import { cartTotal } from "../shared/types.js";
import { generatePixPayload } from "../shared/pix.js";
import { hashPassword, lookupId, randomId, signSession, verifyPassword, verifySession, type SessionPayload } from "./crypto.js";
import { del, getJSON, getRaw, getSecret, list, putJSON, putRaw, putSecret } from "./store.js";
import { SEED_CATEGORIES, seedProducts } from "./seed.js";

// ---------- http helpers ----------

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

async function body<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new HttpError(415, "Envie JSON.");
  const text = await req.text();
  if (text.length > 20_000) throw new HttpError(413, "Pedido grande demais.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HttpError(400, "JSON inválido.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Dados inválidos.");
  return parsed.data;
}

function cookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const WEEK = 7 * 24 * 3600 * 1000;
const CUSTOMER_COOKIE = "gp_s";
const ADMIN_COOKIE = "gp_a";

function sessionCookie(name: string, payload: SessionPayload | null): string {
  const value = payload ? signSession(payload) : "";
  const maxAge = payload ? WEEK / 1000 : 0;
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function session(req: Request, role: "customer" | "admin"): SessionPayload | null {
  const s = verifySession(cookies(req)[role === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE]);
  return s && s.role === role ? s : null;
}

function requireCustomer(req: Request): SessionPayload {
  const s = session(req, "customer");
  if (!s) throw new HttpError(401, "Entre na sua conta primeiro.");
  return s;
}

async function requireAdmin(req: Request): Promise<SessionPayload> {
  const s = session(req, "admin");
  const admin = s ? await getSecret<AdminRecord>("admin.json") : null;
  // The session must belong to the one admin that exists right now.
  if (!s || !admin || s.sub !== lookupId(admin.email)) throw new HttpError(401, "Área restrita.");
  return s;
}

// ---------- login rate limit (in memory, per instance) ----------

const attempts = new Map<string, { fails: number; until: number }>();
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function checkRate(key: string) {
  const a = attempts.get(key);
  if (a && a.fails >= MAX_FAILS && a.until > Date.now()) throw new HttpError(429, "Muitas tentativas. Espere 15 minutos.");
}

function recordFail(key: string) {
  const a = attempts.get(key);
  const fresh = !a || a.until < Date.now();
  attempts.set(key, { fails: fresh ? 1 : a.fails + 1, until: Date.now() + LOCK_MS });
}

export function resetRateLimit() {
  attempts.clear();
}

// ---------- data ----------

interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface AdminRecord {
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface Catalog {
  products: Product[];
  categories: Category[];
}

const DEFAULT_SETTINGS: Settings = { pixKey: "", pixName: "Garimpario", pixCity: "Sao Paulo" };

export async function getCatalog(): Promise<Catalog> {
  const existing = await getJSON<Catalog>("catalog.json");
  if (existing) return existing;
  // First request on an empty store: seed the clearly-marked test catalog.
  const seeded: Catalog = { products: seedProducts(), categories: SEED_CATEGORIES };
  await putJSON("catalog.json", seeded);
  return seeded;
}

const saveCatalog = (c: Catalog) => putJSON("catalog.json", c);
const userKey = (id: string) => `users/${id}.json`;
const cartKey = (id: string) => `carts/${id}.json`;
const orderKey = (userId: string, id: string) => `orders/${userId}/${id}.json`;
const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...((await getSecret<Settings>("settings.json")) ?? {}) });

async function cartView(userId: string): Promise<CartView> {
  const ids = (await getSecret<string[]>(cartKey(userId))) ?? [];
  const { products } = await getCatalog();
  const items = ids
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
    .map((product) => ({ product, available: product.status === "available" }));
  return { items, total: cartTotal(items) };
}

// ---------- schemas ----------

const email = z.string().trim().toLowerCase().email("E-mail inválido.").max(120);
const password = z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(200);
const credentials = z.object({ email, password: z.string().min(1, "Digite a senha.").max(200) });
const signup = z.object({ name: z.string().trim().min(2, "Seu nome, por favor.").max(80), email, password });
const productId = z.string().min(1).max(64);

// Only images this app serves itself: bundled seed photos or admin uploads in the private store.
const imageUrl = z
  .string()
  .regex(/^(\/seed\/[a-z0-9-]+\.jpg|\/api\/image\?pathname=images\/[A-Za-z0-9_-]+\.(jpg|png|webp))$/, "Foto inválida.");

const productInput = z.object({
  title: z.string().trim().min(2, "Dê um título.").max(120),
  description: z.string().trim().max(2000),
  price: z.number().int().min(100, "Preço mínimo de R$ 1,00.").max(10_000_000),
  originalPrice: z.number().int().min(0).max(100_000_000).nullable(),
  condition: z.enum(["nova", "otima", "boa", "marcas"]),
  size: z.string().trim().max(20),
  brand: z.string().trim().max(60),
  categoryId: z.string().min(1).max(40),
  vibe: z.enum(["setentinha", "classico", "rua", "delicado"]).nullable(),
  images: z.array(imageUrl).max(12),
  featured: z.boolean(),
  status: z.enum(["available", "sold"]),
});

const categoriesInput = z.object({
  categories: z
    .array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), name: z.string().trim().min(1).max(40) }))
    .max(30),
});

const settingsInput = z.object({
  pixKey: z.string().trim().max(77),
  pixName: z.string().trim().min(1).max(25),
  pixCity: z.string().trim().min(1).max(15),
});

const shippingInput = z.object({
  name: z.string().trim().min(2, "Nome de quem recebe.").max(80),
  phone: z.string().trim().regex(/^[0-9()+\-\s]{8,20}$/, "Telefone inválido."),
  address: z.string().trim().min(10, "Endereço completo, com CEP.").max(300),
});

const statusInput = z.object({ status: z.enum(["aguardando", "pago", "enviado", "cancelado"]) });

// ---------- images ----------

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_IMAGE = 4 * 1024 * 1024;

function sniff(buf: Buffer): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

const IMAGE_PATH = /^images\/[A-Za-z0-9_-]{8,64}\.(jpg|png|webp)$/;

// ---------- router ----------

type Handler = (req: Request, params: string[]) => Promise<Response>;
const routes: [string, RegExp, Handler][] = [];
const route = (method: string, pattern: string, h: Handler) =>
  routes.push([method, new RegExp(`^${pattern.replace(/:\w+/g, "([^/]+)")}$`), h]);

route("GET", "/catalog", async () => {
  const c = await getCatalog();
  return json(c);
});

route("GET", "/image", async (req) => {
  const pathname = new URL(req.url).searchParams.get("pathname") ?? "";
  if (!IMAGE_PATH.test(pathname)) throw new HttpError(400, "Caminho inválido.");
  const raw = await getRaw(pathname);
  if (!raw) throw new HttpError(404, "Imagem não encontrada.");
  return new Response(new Uint8Array(raw.body), {
    headers: {
      "content-type": raw.contentType,
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
});

route("GET", "/me", async (req) => {
  const s = session(req, "customer");
  const user = s ? await getSecret<UserRecord>(userKey(s.sub)) : null;
  let admin = false;
  try {
    await requireAdmin(req);
    admin = true;
  } catch {
    admin = false;
  }
  const me: Me = { user: user ? { id: user.id, name: user.name, email: user.email } : null, admin };
  return json(me);
});

route("POST", "/auth/signup", async (req) => {
  const input = await body(req, signup);
  const id = lookupId(input.email);
  if (await getSecret<UserRecord>(userKey(id))) throw new HttpError(409, "Esse e-mail já tem conta. Tente entrar.");
  const user: UserRecord = { id, name: input.name, email: input.email, passwordHash: hashPassword(input.password), createdAt: new Date().toISOString() };
  await putSecret(userKey(id), user);
  return json({ ok: true }, 201, {
    "set-cookie": sessionCookie(CUSTOMER_COOKIE, { sub: id, role: "customer", exp: Date.now() + WEEK }),
  });
});

route("POST", "/auth/login", async (req) => {
  const input = await body(req, credentials);
  const rateKey = `c:${clientIp(req)}:${input.email}`;
  checkRate(rateKey);
  const id = lookupId(input.email);
  const user = await getSecret<UserRecord>(userKey(id));
  if (!user || !verifyPassword(input.password, user.passwordHash)) {
    recordFail(rateKey);
    throw new HttpError(401, "E-mail ou senha não conferem.");
  }
  attempts.delete(rateKey);
  return json({ ok: true }, 200, {
    "set-cookie": sessionCookie(CUSTOMER_COOKIE, { sub: id, role: "customer", exp: Date.now() + WEEK }),
  });
});

route("POST", "/auth/logout", async () => json({ ok: true }, 200, { "set-cookie": sessionCookie(CUSTOMER_COOKIE, null) }));

route("GET", "/cart", async (req) => json(await cartView(requireCustomer(req).sub)));

route("POST", "/cart", async (req) => {
  const s = requireCustomer(req);
  const { productId: id } = await body(req, z.object({ productId }));
  const { products } = await getCatalog();
  const product = products.find((p) => p.id === id);
  if (!product) throw new HttpError(404, "Peça não encontrada.");
  if (product.status !== "available") throw new HttpError(409, "Essa peça já foi vendida.");
  const ids = (await getSecret<string[]>(cartKey(s.sub))) ?? [];
  if (!ids.includes(id)) await putSecret(cartKey(s.sub), [...ids, id].slice(-50));
  return json(await cartView(s.sub));
});

route("DELETE", "/cart/:id", async (req, [id]) => {
  const s = requireCustomer(req);
  const ids = (await getSecret<string[]>(cartKey(s.sub))) ?? [];
  await putSecret(cartKey(s.sub), ids.filter((x) => x !== id));
  return json(await cartView(s.sub));
});

route("GET", "/orders", async (req) => {
  const s = requireCustomer(req);
  const keys = await list(`orders/${s.sub}/`);
  const orders = (await Promise.all(keys.map((k) => getSecret<Order>(k)))).filter((o): o is Order => Boolean(o));
  return json(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

route("GET", "/orders/:id", async (req, [id]) => {
  const s = requireCustomer(req);
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) throw new HttpError(404, "Pedido não encontrado.");
  // The key is built from the session user, so another customer's id simply does not exist here.
  const order = await getSecret<Order>(orderKey(s.sub, id));
  if (!order) throw new HttpError(404, "Pedido não encontrado.");
  return json(order);
});

route("POST", "/orders", async (req) => {
  const s = requireCustomer(req);
  const shipping = await body(req, shippingInput);
  const cart = await cartView(s.sub);
  if (cart.items.length === 0) throw new HttpError(400, "Sua sacola está vazia.");
  const gone = cart.items.filter((i) => !i.available);
  if (gone.length) {
    await putSecret(cartKey(s.sub), cart.items.filter((i) => i.available).map((i) => i.product.id));
    throw new HttpError(409, `Alguém levou antes: ${gone.map((g) => g.product.title).join(", ")}. Tiramos da sacola.`);
  }
  // shortcut: no lock between reading and writing the catalog; two buyers in the same second could both win. Use ifMatch etags if traffic grows.
  const catalog = await getCatalog();
  const ids = new Set(cart.items.map((i) => i.product.id));
  for (const p of catalog.products) if (ids.has(p.id)) p.status = "sold";
  await saveCatalog(catalog);

  const settings = await getSettings();
  const id = randomId(12);
  const code = "GP" + randomId(6).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6);
  const total = cartTotal(cart.items);
  const order: Order = {
    id,
    code,
    userId: s.sub,
    items: cart.items.map(({ product }) => ({ productId: product.id, title: product.title, price: product.price, image: product.images[0] ?? null })),
    total,
    status: "aguardando",
    shipping,
    pix: settings.pixKey
      ? { key: settings.pixKey, payload: generatePixPayload({ key: settings.pixKey, name: settings.pixName, city: settings.pixCity, transactionId: code, value: total / 100 }).payload }
      : null,
    createdAt: new Date().toISOString(),
  };
  await putSecret(orderKey(s.sub, id), order);
  await putSecret(cartKey(s.sub), []);
  return json(order, 201);
});

// ---------- admin ----------

route("GET", "/admin/status", async () => json({ adminExists: Boolean(await getRaw("admin.json")) }));

route("POST", "/admin/setup", async (req) => {
  const input = await body(req, z.object({ email, password }));
  // Setup closes for good once an admin exists.
  if (await getRaw("admin.json")) throw new HttpError(403, "O administrador já foi criado.");
  const record: AdminRecord = { email: input.email, passwordHash: hashPassword(input.password), createdAt: new Date().toISOString() };
  await putSecret("admin.json", record);
  return json({ ok: true }, 201, {
    "set-cookie": sessionCookie(ADMIN_COOKIE, { sub: lookupId(input.email), role: "admin", exp: Date.now() + WEEK }),
  });
});

route("POST", "/admin/login", async (req) => {
  const input = await body(req, credentials);
  const rateKey = `a:${clientIp(req)}`;
  checkRate(rateKey);
  const admin = await getSecret<AdminRecord>("admin.json");
  if (!admin || admin.email !== input.email || !verifyPassword(input.password, admin.passwordHash)) {
    recordFail(rateKey);
    throw new HttpError(401, "E-mail ou senha não conferem.");
  }
  attempts.delete(rateKey);
  return json({ ok: true }, 200, {
    "set-cookie": sessionCookie(ADMIN_COOKIE, { sub: lookupId(admin.email), role: "admin", exp: Date.now() + WEEK }),
  });
});

route("POST", "/admin/logout", async () => json({ ok: true }, 200, { "set-cookie": sessionCookie(ADMIN_COOKIE, null) }));

route("POST", "/admin/products", async (req) => {
  await requireAdmin(req);
  const input = await body(req, productInput);
  const catalog = await getCatalog();
  if (!catalog.categories.some((c) => c.id === input.categoryId)) throw new HttpError(400, "Categoria não existe.");
  const product: Product = { ...input, id: randomId(9), createdAt: new Date().toISOString() };
  catalog.products.unshift(product);
  await saveCatalog(catalog);
  return json(product, 201);
});

route("PUT", "/admin/products/:id", async (req, [id]) => {
  await requireAdmin(req);
  const input = await body(req, productInput);
  const catalog = await getCatalog();
  const i = catalog.products.findIndex((p) => p.id === id);
  if (i < 0) throw new HttpError(404, "Peça não encontrada.");
  if (!catalog.categories.some((c) => c.id === input.categoryId)) throw new HttpError(400, "Categoria não existe.");
  catalog.products[i] = { ...catalog.products[i], ...input };
  await saveCatalog(catalog);
  return json(catalog.products[i]);
});

route("DELETE", "/admin/products/:id", async (req, [id]) => {
  await requireAdmin(req);
  const catalog = await getCatalog();
  const product = catalog.products.find((p) => p.id === id);
  if (!product) throw new HttpError(404, "Peça não encontrada.");
  catalog.products = catalog.products.filter((p) => p.id !== id);
  await saveCatalog(catalog);
  const uploaded = product.images.map((u) => u.split("pathname=")[1]).filter((p): p is string => Boolean(p && IMAGE_PATH.test(p)));
  await Promise.allSettled(uploaded.map((p) => del(p)));
  return json({ ok: true });
});

route("PUT", "/admin/categories", async (req) => {
  await requireAdmin(req);
  const { categories } = await body(req, categoriesInput);
  const catalog = await getCatalog();
  const kept = new Set(categories.map((c) => c.id));
  const orphan = catalog.products.find((p) => !kept.has(p.categoryId));
  if (orphan) throw new HttpError(409, `Ainda tem peça nessa categoria (${orphan.title}). Mude a peça antes de apagar.`);
  catalog.categories = categories;
  await saveCatalog(catalog);
  return json(catalog);
});

route("GET", "/admin/orders", async (req) => {
  await requireAdmin(req);
  const keys = await list("orders/");
  const orders = (await Promise.all(keys.map((k) => getSecret<Order>(k)))).filter((o): o is Order => Boolean(o));
  return json(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

route("PATCH", "/admin/orders/:id", async (req, [id]) => {
  await requireAdmin(req);
  const { status } = await body(req, statusInput);
  const key = (await list("orders/")).find((k) => k.endsWith(`/${id}.json`));
  const order = key ? await getSecret<Order>(key) : null;
  if (!key || !order) throw new HttpError(404, "Pedido não encontrado.");
  const prev: OrderStatus = order.status;
  order.status = status;
  if ((status === "cancelado") !== (prev === "cancelado")) {
    // Cancelling puts the pieces back on the rack; un-cancelling takes them off again.
    const catalog = await getCatalog();
    const ids = new Set(order.items.map((i) => i.productId));
    for (const p of catalog.products) if (ids.has(p.id)) p.status = status === "cancelado" ? "available" : "sold";
    await saveCatalog(catalog);
  }
  await putSecret(key, order);
  return json(order);
});

route("GET", "/admin/settings", async (req) => {
  await requireAdmin(req);
  return json(await getSettings());
});

route("PUT", "/admin/settings", async (req) => {
  await requireAdmin(req);
  const input = await body(req, settingsInput);
  await putSecret("settings.json", input);
  return json(input);
});

route("POST", "/admin/upload", async (req) => {
  await requireAdmin(req);
  const declared = req.headers.get("content-type")?.split(";")[0] ?? "";
  if (!IMAGE_TYPES[declared]) throw new HttpError(415, "Use JPG, PNG ou WebP.");
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length === 0) throw new HttpError(400, "Arquivo vazio.");
  if (buf.length > MAX_IMAGE) throw new HttpError(413, "A foto passa de 4 MB.");
  const real = sniff(buf);
  if (real !== declared) throw new HttpError(415, "O arquivo não é a imagem que diz ser.");
  const pathname = `images/${randomId(16)}.${IMAGE_TYPES[real]}`;
  await putRaw(pathname, buf, real);
  return json({ url: `/api/image?pathname=${pathname}` }, 201);
});

// ---------- entry ----------

export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  // Vercel rewrites /api/<path> to /api?route=<path>; local dev calls the path directly.
  const path = "/" + (url.searchParams.get("route") ?? url.pathname.replace(/^\/api\/?/, "")).replace(/^\/+|\/+$/g, "");
  try {
    if (req.method !== "GET" && req.method !== "HEAD") {
      const origin = req.headers.get("origin");
      if (origin && new URL(origin).host !== url.host) throw new HttpError(403, "Origem não permitida.");
    }
    for (const [method, re, h] of routes) {
      const m = path.match(re);
      if (m && method === req.method) return await h(req, m.slice(1).map(decodeURIComponent));
    }
    throw new HttpError(404, "Rota não encontrada.");
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error("api error", path, e);
    return json({ error: "Deu um erro do nosso lado. Tenta de novo em instantes." }, 500);
  }
}
