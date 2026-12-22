import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { Category, CartView, Me, Order, OrderStatus, Product, Settings } from "../shared/types.js";
import { HOLD_HOURS, MAX_HELD_PIECES, MAX_OPEN_ORDERS, ORDER_MOVES, cartOf, cartTotal } from "../shared/types.js";
import { generatePixPayload } from "../shared/pix.js";
import { hashPassword, lookupId, randomId, sameSecret, signSession, verifyPassword, verifySession, type SessionPayload } from "./crypto.js";
import { ConflictError, createSecret, del, getJSON, getRaw, getSecret, list, putRaw, putSecret, updateJSON } from "./store.js";
import { pagePath, renderPage } from "./pages.js";
import { SEED_CATEGORIES, dropRealBrands, seedProducts } from "./seed.js";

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
    // our own values are base64url, so nothing needs decoding and nothing can throw
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

const WEEK = 7 * 24 * 3600 * 1000;
const CUSTOMER_COOKIE = "gp_s";
const ADMIN_COOKIE = "gp_a";

function sessionCookie(name: string, value: string): string {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${value ? WEEK / 1000 : 0}`;
}

/** Signing out moves `sessionsFrom` forward, so a copied cookie stops working too. */
interface HasSessions {
  sessionsFrom?: number;
}
function newSession(sub: string, role: SessionPayload["role"], record: HasSessions): string {
  const now = Date.now();
  return sessionCookie(role === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE, signSession({ sub, role, iat: Math.max(now, (record.sessionsFrom ?? 0) + 1), exp: now + WEEK }));
}
const isCurrent = (s: SessionPayload, record: HasSessions) => s.iat > (record.sessionsFrom ?? 0);

function session(req: Request, role: "customer" | "admin"): SessionPayload | null {
  const s = verifySession(cookies(req)[role === "admin" ? ADMIN_COOKIE : CUSTOMER_COOKIE]);
  return s && s.role === role ? s : null;
}

async function customerOf(req: Request): Promise<UserRecord | null> {
  const s = session(req, "customer");
  const user = s ? await getSecret<UserRecord>(userKey(s.sub)) : null;
  return s && user && isCurrent(s, user) ? user : null;
}

async function requireCustomer(req: Request): Promise<{ sub: string }> {
  const user = await customerOf(req);
  if (!user) throw new HttpError(401, "Entre na sua conta primeiro.");
  return { sub: user.id };
}

async function requireAdmin(req: Request): Promise<AdminRecord> {
  const s = session(req, "admin");
  const admin = s ? await getSecret<AdminRecord>("admin.json") : null;
  // The session must belong to the one admin that exists right now.
  if (!s || !admin || s.sub !== lookupId(admin.email) || !isCurrent(s, admin)) throw new HttpError(401, "Área restrita.");
  return admin;
}

// ---------- rate limits ----------

// per e-mail and address, in memory: a quick answer to somebody guessing one password
const attempts = new Map<string, { fails: number; until: number }>();
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

/**
 * Only Vercel's edge can be believed about the address: it overwrites this
 * header on every request. Anywhere else a client could write it, so all
 * callers share one bucket.
 */
function clientIp(req: Request) {
  return (process.env.VERCEL && req.headers.get("x-vercel-forwarded-for")?.trim()) || "local";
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

// per address, in the store: all instances count together, and trying many e-mails does not help
interface Tally {
  count: number;
  until: number;
}
const LOGINS = { name: "login", max: 20, window: LOCK_MS, message: "Muitas tentativas por aqui. Espere 15 minutos." };
const SIGNUPS = { name: "signup", max: 3, window: 60 * 60 * 1000, message: "Muitas contas novas por aqui. Tente daqui a uma hora." };

// shortcut: one small record per address stays in the store, sweep limits/ when it grows past some thousands
const limitKey = (limit: typeof LOGINS, req: Request) => `limits/${limit.name}/${lookupId(clientIp(req))}.json`;

/** Counts before the work is done, so requests sent together cannot slip past. */
async function take(limit: typeof LOGINS, req: Request) {
  const allowed = await updateJSON<Tally, boolean>(limitKey(limit, req), () => ({ count: 0, until: 0 }), (t) => {
    if (t.until <= Date.now()) Object.assign(t, { count: 0, until: Date.now() + limit.window });
    return ++t.count <= limit.max;
  }).catch((e) => {
    if (e instanceof ConflictError) return false; // that many at the same moment is no person
    throw e;
  });
  if (!allowed) throw new HttpError(429, limit.message);
}

/** A right password does not count. */
const giveBack = (limit: typeof LOGINS, req: Request) =>
  updateJSON<Tally, void>(limitKey(limit, req), () => ({ count: 0, until: 0 }), (t) => void (t.count = Math.max(0, t.count - 1))).catch(() => undefined);

/** Checked when the account does not exist, so the answer takes as long as for one that does. */
const NOBODY = `${"0".repeat(32)}:${"0".repeat(128)}`;

// ---------- data ----------

interface UserRecord extends HasSessions {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface AdminRecord extends HasSessions {
  email: string;
  passwordHash: string;
  createdAt: string;
}

/** Who holds a piece. `until` is null once the order is paid. Never leaves the server. */
interface Claim {
  orderId: string;
  userId: string;
  until: string | null;
}
type StoredProduct = Product & { claim?: Claim };
interface Catalog {
  products: StoredProduct[];
  categories: Category[];
}

const DEFAULT_SETTINGS: Settings = { pixKey: "", pixName: "Garimpario", pixCity: "Sao Paulo" };

const seedCatalog = (): Catalog => ({ products: seedProducts(), categories: SEED_CATEGORIES });

/** Every read starts here: pieces whose unpaid order ran out of time go back to the rack, and old test data loses its real brands. */
function settle(c: Catalog): Catalog {
  dropRealBrands(c.products);
  const now = new Date().toISOString();
  for (const p of c.products)
    if (p.claim?.until && p.claim.until <= now) {
      p.status = "available";
      delete p.claim;
    }
  return c;
}

/** Every change to the catalog goes through here: one at a time, always on the latest copy. */
const changeCatalog = <R>(change: (c: Catalog) => R) => updateJSON<Catalog, R>("catalog.json", seedCatalog, (c) => change(settle(c)));

async function getCatalog(): Promise<Catalog> {
  const existing = await getJSON<Catalog>("catalog.json");
  // First request on an empty store: seed the clearly-marked test catalog.
  return settle(existing ?? (await changeCatalog((c) => structuredClone(c))));
}

const publicProduct = (stored: StoredProduct): Product => {
  const p = { ...stored };
  delete p.claim;
  return p;
};
const publicCatalog = (c: Catalog) => ({ categories: c.categories, products: c.products.map(publicProduct) });
const userKey = (id: string) => `users/${id}.json`;
const cartKey = (id: string) => `carts/${id}.json`;
const orderKey = (userId: string, id: string) => `orders/${userId}/${id}.json`;
const getSettings = async () => ({ ...DEFAULT_SETTINGS, ...((await getSecret<Settings>("settings.json")) ?? {}) });

async function cartView(userId: string): Promise<CartView> {
  const ids = (await getSecret<string[]>(cartKey(userId))) ?? [];
  return cartOf(ids, publicCatalog(await getCatalog()).products);
}

// ---------- schemas ----------

const email = z.string().trim().toLowerCase().email("E-mail inválido.").max(120);
const adminPassword = z.string().min(10, "A senha do administrador precisa de pelo menos 10 caracteres.").max(200);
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
  flaws: z.array(z.string().trim().min(1).max(80, "Um defeito cabe em até 80 letras.")).max(8, "Até 8 defeitos.").optional(),
  price: z.number().int().min(100, "Preço mínimo de R$ 1,00.").max(10_000_000),
  originalPrice: z.number().int().min(0).max(100_000_000).nullable(),
  condition: z.enum(["nova", "otima", "boa", "marcas"]),
  size: z.string().trim().max(20),
  brand: z.string().trim().max(60),
  categoryId: z.string().min(1).max(40),
  vibe: z.enum(["setentinha", "classico", "rua", "delicado"]).nullable(),
  images: z.array(imageUrl).max(12),
  featured: z.boolean(),
  status: z.enum(["available", "reserved", "sold"]),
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

const statusInput = z.object({
  status: z.enum(["aguardando", "pago", "enviado", "cancelado"]),
  tracking: z.string().trim().toUpperCase().regex(/^[A-Z0-9 -]{4,40}$/, "Código de rastreio: só letras, números e traço.").optional(),
});

const moved = (o: Order, to: OrderStatus) => Object.assign(o, { status: to, moves: [...(o.moves ?? []), { to, at: new Date().toISOString() }] });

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
  return json(publicCatalog(await getCatalog()));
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
  const user = await customerOf(req);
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
  await take(SIGNUPS, req);
  // sessionsFrom: a cookie from an account that was deleted does not open a new one with the same e-mail
  const user: UserRecord = { id, name: input.name, email: input.email, passwordHash: await hashPassword(input.password), createdAt: new Date().toISOString(), sessionsFrom: Date.now() };
  await createSecret(userKey(id), user).catch((e) => {
    throw e instanceof ConflictError ? new HttpError(409, "Esse e-mail já tem conta. Tente entrar.") : e;
  });
  return json({ ok: true }, 201, {
    "set-cookie": newSession(id, "customer", user),
  });
});

route("POST", "/auth/login", async (req) => {
  const input = await body(req, credentials);
  const rateKey = `c:${clientIp(req)}:${input.email}`;
  checkRate(rateKey);
  await take(LOGINS, req);
  const id = lookupId(input.email);
  const user = await getSecret<UserRecord>(userKey(id));
  const right = await verifyPassword(input.password, user?.passwordHash ?? NOBODY);
  if (!user || !right) {
    recordFail(rateKey);
    throw new HttpError(401, "E-mail ou senha não conferem.");
  }
  attempts.delete(rateKey);
  await giveBack(LOGINS, req);
  return json({ ok: true }, 200, {
    "set-cookie": newSession(id, "customer", user),
  });
});

route("POST", "/auth/logout", async (req) => {
  const user = await customerOf(req);
  if (user) await putSecret(userKey(user.id), { ...user, sessionsFrom: Date.now() });
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(CUSTOMER_COOKIE, "") });
});

/** Everything about the customer goes. Not while a paid piece is still to be sent: they would lose it. */
route("POST", "/account/delete", async (req) => {
  const user = await customerOf(req);
  if (!user) throw new HttpError(401, "Entre na sua conta primeiro.");
  const { password: given } = await body(req, z.object({ password: z.string().min(1, "Digite a senha.").max(200) }));
  const rateKey = `c:${clientIp(req)}:${user.email}`;
  checkRate(rateKey);
  await take(LOGINS, req);
  if (!(await verifyPassword(given, user.passwordHash))) {
    recordFail(rateKey);
    throw new HttpError(403, "A senha não confere.");
  }
  await giveBack(LOGINS, req);
  const keys = await list(`orders/${user.id}/`);
  const orders = await Promise.all(keys.map((k) => getSecret<Order>(k)));
  if (orders.some((o) => o?.status === "pago")) throw new HttpError(409, "Você tem um pedido pago que ainda não foi enviado. Espere o envio pra apagar a conta.");
  await changeCatalog((c) => {
    for (const p of c.products) {
      if (p.claim?.userId !== user.id) continue;
      if (p.claim.until) p.status = "available";
      delete p.claim;
    }
  });
  await Promise.all([...keys, cartKey(user.id)].map(del));
  // last, so that a failure above can be tried again
  await del(userKey(user.id));
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(CUSTOMER_COOKIE, "") });
});

route("GET", "/cart", async (req) => json(await cartView((await requireCustomer(req)).sub)));

route("POST", "/cart", async (req) => {
  const s = await requireCustomer(req);
  const { productId: id } = await body(req, z.object({ productId }));
  const { products } = await getCatalog();
  const product = products.find((p) => p.id === id);
  if (!product) throw new HttpError(404, "Peça não encontrada.");
  if (product.status !== "available") throw new HttpError(409, product.status === "reserved" ? "Essa peça está reservada em outro pedido. Se o PIX não cair, ela volta." : "Essa peça já foi vendida.");
  const ids = (await getSecret<string[]>(cartKey(s.sub))) ?? [];
  if (!ids.includes(id)) await putSecret(cartKey(s.sub), [...ids, id].slice(-50));
  return json(await cartView(s.sub));
});

/** The bag filled before signing in joins the one of the account. Price and availability are read from the catalog, as always. */
route("POST", "/cart/merge", async (req) => {
  const s = await requireCustomer(req);
  const { productIds } = await body(req, z.object({ productIds: z.array(productId).max(50) }));
  const known = new Set((await getCatalog()).products.map((p) => p.id));
  const ids = (await getSecret<string[]>(cartKey(s.sub))) ?? [];
  await putSecret(cartKey(s.sub), [...new Set([...ids, ...productIds.filter((id) => known.has(id))])].slice(-50));
  return json(await cartView(s.sub));
});

route("DELETE", "/cart/:id", async (req, [id]) => {
  const s = await requireCustomer(req);
  const ids = (await getSecret<string[]>(cartKey(s.sub))) ?? [];
  await putSecret(cartKey(s.sub), ids.filter((x) => x !== id));
  return json(await cartView(s.sub));
});

const ORDER_ID = /^[A-Za-z0-9_-]{8,40}$/;
const holdUntil = () => new Date(Date.now() + HOLD_HOURS * 3600_000).toISOString();

/** An unpaid order past its time reads as expired, with no job needed to mark it. */
function settled(o: Order): Order {
  const expiresAt = o.expiresAt ?? new Date(Date.parse(o.createdAt) + HOLD_HOURS * 3600_000).toISOString();
  return { ...o, expiresAt, status: o.status === "aguardando" && expiresAt <= new Date().toISOString() ? "expirado" : o.status };
}

/** Puts every piece in the order's name, or throws naming the ones that are gone. */
function claimPieces(c: Catalog, order: { id: string; userId: string; items: { productId: string; title: string }[] }, until: string | null) {
  const pieces = order.items.map((i) => ({ i, p: c.products.find((p) => p.id === i.productId) }));
  const gone = pieces.filter(({ p }) => !p || (p.status !== "available" && p.claim?.orderId !== order.id));
  if (gone.length) throw new HttpError(409, `Já saiu em outro pedido: ${gone.map((g) => g.i.title).join(", ")}.`);
  for (const { p } of pieces) Object.assign(p!, { status: until ? "reserved" : "sold", claim: { orderId: order.id, userId: order.userId, until } satisfies Claim });
}

/** Back to the rack, but only what this order still holds. Orders older than reservations have no claim on their sold pieces. */
function releasePieces(c: Catalog, order: Order, beforeClaims = false) {
  const ids = new Set(order.items.map((i) => i.productId));
  for (const p of c.products) {
    const ours = p.claim ? p.claim.orderId === order.id : beforeClaims && ids.has(p.id) && p.status === "sold";
    if (!ours) continue;
    p.status = "available";
    delete p.claim;
  }
}

route("GET", "/orders", async (req) => {
  const s = await requireCustomer(req);
  const keys = await list(`orders/${s.sub}/`);
  const orders = (await Promise.all(keys.map((k) => getSecret<Order>(k)))).filter((o): o is Order => Boolean(o));
  return json(orders.map(settled).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

route("GET", "/orders/:id", async (req, [id]) => {
  const s = await requireCustomer(req);
  if (!ORDER_ID.test(id)) throw new HttpError(404, "Pedido não encontrado.");
  // The key is built from the session user, so another customer's id simply does not exist here.
  const order = await getSecret<Order>(orderKey(s.sub, id));
  if (!order) throw new HttpError(404, "Pedido não encontrado.");
  return json(settled(order));
});

route("POST", "/orders", async (req) => {
  const s = await requireCustomer(req);
  const shipping = await body(req, shippingInput);
  const cart = await cartView(s.sub);
  if (cart.items.length === 0) throw new HttpError(400, "Sua sacola está vazia.");
  const gone = cart.items.filter((i) => !i.available);
  if (gone.length) {
    await putSecret(cartKey(s.sub), cart.items.filter((i) => i.available).map((i) => i.product.id));
    throw new HttpError(409, `Alguém levou antes: ${gone.map((g) => g.product.title).join(", ")}. Tiramos da sacola.`);
  }
  const settings = await getSettings();
  const id = randomId(12);
  const code = "GP" + randomId(6).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6);
  const total = cartTotal(cart.items);
  const expiresAt = holdUntil();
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
    expiresAt,
  };
  // limits and reservation are decided together on the same copy, so parallel requests cannot slip past
  await changeCatalog((c) => {
    const held = c.products.filter((p) => p.claim?.until && p.claim.userId === s.sub);
    if (new Set(held.map((p) => p.claim!.orderId)).size >= MAX_OPEN_ORDERS) throw new HttpError(409, `Você já tem ${MAX_OPEN_ORDERS} pedidos esperando o PIX. Pague um deles ou espere vencer.`);
    if (held.length + order.items.length > MAX_HELD_PIECES) throw new HttpError(409, `Dá pra reservar até ${MAX_HELD_PIECES} peças sem pagar. Tire alguma da sacola ou pague o pedido aberto.`);
    claimPieces(c, order, expiresAt);
  });
  // if this write fails the reservation simply expires
  await putSecret(orderKey(s.sub, id), order);
  await putSecret(cartKey(s.sub), []);
  return json(order, 201);
});

route("POST", "/orders/:id/cancel", async (req, [id]) => {
  const s = await requireCustomer(req);
  if (!ORDER_ID.test(id)) throw new HttpError(404, "Pedido não encontrado.");
  const stored = await getSecret<Order>(orderKey(s.sub, id));
  if (!stored) throw new HttpError(404, "Pedido não encontrado.");
  const order = settled(stored);
  if (order.status !== "aguardando") throw new HttpError(409, "Esse pedido não pode mais ser cancelado por aqui.");
  await changeCatalog((c) => releasePieces(c, order, stored.expiresAt === undefined));
  moved(order, "cancelado");
  await putSecret(orderKey(s.sub, id), order);
  return json(order);
});

// ---------- admin ----------

const setupCode = () => process.env.ADMIN_SETUP_CODE?.trim() ?? "";
/** With a real store behind it, nobody becomes the administrator without the code. */
const needsCode = () => Boolean(setupCode() || process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN);

route("GET", "/admin/status", async () => json({ adminExists: Boolean(await getRaw("admin.json")), setup: !needsCode() ? "free" : setupCode() ? "code" : "closed" }));

route("POST", "/admin/setup", async (req) => {
  const input = await body(req, z.object({ email, password: adminPassword, code: z.string().max(200).default("") }));
  // Setup closes for good once an admin exists.
  if (await getRaw("admin.json")) throw new HttpError(403, "O administrador já foi criado.");
  if (needsCode()) {
    if (!setupCode()) throw new HttpError(503, "A criação do administrador está fechada: falta configurar ADMIN_SETUP_CODE no servidor.");
    await take(LOGINS, req);
    if (!sameSecret(input.code.trim(), setupCode())) throw new HttpError(403, "O código de criação não confere.");
    await giveBack(LOGINS, req);
  }
  const record: AdminRecord = { email: input.email, passwordHash: await hashPassword(input.password), createdAt: new Date().toISOString() };
  // two setups at the same moment: the store lets only one of them write
  await createSecret("admin.json", record).catch((e) => {
    throw e instanceof ConflictError ? new HttpError(403, "O administrador já foi criado.") : e;
  });
  return json({ ok: true }, 201, {
    "set-cookie": newSession(lookupId(input.email), "admin", record),
  });
});

route("POST", "/admin/login", async (req) => {
  const input = await body(req, credentials);
  const rateKey = `a:${clientIp(req)}`;
  checkRate(rateKey);
  await take(LOGINS, req);
  const admin = await getSecret<AdminRecord>("admin.json");
  const right = await verifyPassword(input.password, admin?.passwordHash ?? NOBODY);
  if (!admin || admin.email !== input.email || !right) {
    recordFail(rateKey);
    throw new HttpError(401, "E-mail ou senha não conferem.");
  }
  attempts.delete(rateKey);
  await giveBack(LOGINS, req);
  return json({ ok: true }, 200, {
    "set-cookie": newSession(lookupId(admin.email), "admin", admin),
  });
});

route("POST", "/admin/logout", async (req) => {
  const admin = await requireAdmin(req);
  await putSecret("admin.json", { ...admin, sessionsFrom: Date.now() });
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(ADMIN_COOKIE, "") });
});

route("POST", "/admin/products", async (req) => {
  await requireAdmin(req);
  const input = await body(req, productInput);
  const status = input.status === "sold" ? "sold" : "available";
  const product: Product = { ...input, status, id: randomId(9), createdAt: new Date().toISOString() };
  await changeCatalog((c) => {
    if (!c.categories.some((x) => x.id === input.categoryId)) throw new HttpError(400, "Categoria não existe.");
    c.products.unshift(product);
  });
  return json(product, 201);
});

route("PUT", "/admin/products/:id", async (req, [id]) => {
  await requireAdmin(req);
  const input = await body(req, productInput);
  const saved = await changeCatalog((c) => {
    const p = c.products.find((x) => x.id === id);
    if (!p) throw new HttpError(404, "Peça não encontrada.");
    if (!c.categories.some((x) => x.id === input.categoryId)) throw new HttpError(400, "Categoria não existe.");
    // only orders reserve; a form opened while a piece was reserved must not freeze it that way
    const status = input.status === "reserved" ? p.status : input.status;
    if (status !== p.status) delete p.claim;
    Object.assign(p, input, { status });
    return publicProduct(p);
  });
  return json(saved);
});

route("DELETE", "/admin/products/:id", async (req, [id]) => {
  await requireAdmin(req);
  const product = await changeCatalog((c) => {
    const p = c.products.find((x) => x.id === id);
    if (!p) throw new HttpError(404, "Peça não encontrada.");
    if (p.status === "reserved") throw new HttpError(409, "Essa peça está num pedido aberto. Cancele o pedido antes de apagar.");
    c.products = c.products.filter((x) => x.id !== id);
    return p;
  });
  const uploaded = product.images.map((u) => u.split("pathname=")[1]).filter((p): p is string => Boolean(p && IMAGE_PATH.test(p)));
  await Promise.allSettled(uploaded.map((p) => del(p)));
  return json({ ok: true });
});

route("PUT", "/admin/categories", async (req) => {
  await requireAdmin(req);
  const { categories } = await body(req, categoriesInput);
  const saved = await changeCatalog((c) => {
    const kept = new Set(categories.map((x) => x.id));
    const orphan = c.products.find((p) => !kept.has(p.categoryId));
    if (orphan) throw new HttpError(409, `Ainda tem peça nessa categoria (${orphan.title}). Mude a peça antes de apagar.`);
    c.categories = categories;
    return publicCatalog(c);
  });
  return json(saved);
});

route("GET", "/admin/orders", async (req) => {
  await requireAdmin(req);
  const keys = await list("orders/");
  const orders = (await Promise.all(keys.map((k) => getSecret<Order>(k)))).filter((o): o is Order => Boolean(o));
  return json(orders.map(settled).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

route("PATCH", "/admin/orders/:id", async (req, [id]) => {
  await requireAdmin(req);
  const { status, tracking } = await body(req, statusInput);
  const key = (await list("orders/")).find((k) => k.endsWith(`/${id}.json`));
  const stored = key ? await getSecret<Order>(key) : null;
  if (!key || !stored) throw new HttpError(404, "Pedido não encontrado.");
  const order = settled(stored);
  if (!ORDER_MOVES[order.status].includes(status)) throw new HttpError(409, "Esse pedido não pode mudar assim.");
  if (status === "aguardando") order.expiresAt = holdUntil();
  if (status !== "enviado")
    await changeCatalog((c) => {
      // a late PIX still counts if nobody else took the pieces meanwhile
      if (status === "pago" || status === "aguardando") return claimPieces(c, order, status === "pago" ? null : order.expiresAt);
      releasePieces(c, order, stored.expiresAt === undefined);
    });
  moved(order, status);
  if (status === "enviado" && tracking) order.tracking = tracking;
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

let built: Promise<string> | null = null;
/** dist/index.html, which vercel.json ships with the function. */
const builtDocument = () => (built ??= readFile(path.resolve("dist/index.html"), "utf8"));

/** One page of the site: the built document with the title, tags and status of that address. */
export async function page(address: string, template: string): Promise<Response> {
  const { status, html, seconds } = await renderPage(address, template, async () => (await getCatalog()).products);
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": seconds ? `public, max-age=0, s-maxage=${seconds}` : "no-store" } });
}

export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const address = pagePath(url);
  if (address !== null) {
    if (req.method !== "GET" && req.method !== "HEAD") return json({ error: "Método não permitido." }, 405);
    return page(address, await builtDocument());
  }
  // Vercel rewrites /api/<path> to /api?route=<path>; local dev calls the path directly.
  const path = "/" + (url.searchParams.get("route") ?? url.pathname.replace(/^\/api\/?/, "")).replace(/^\/+|\/+$/g, "");
  try {
    if (req.method !== "GET" && req.method !== "HEAD") {
      const origin = req.headers.get("origin");
      if (origin && new URL(origin).host !== url.host) throw new HttpError(403, "Origem não permitida.");
    }
    for (const [method, re, h] of routes) {
      const m = path.match(re);
      if (!m || method !== req.method) continue;
      let params: string[];
      try {
        params = m.slice(1).map(decodeURIComponent);
      } catch {
        throw new HttpError(400, "Endereço inválido.");
      }
      return await h(req, params);
    }
    throw new HttpError(404, "Rota não encontrada.");
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error("api error", path, e);
    return json({ error: "Deu um erro do nosso lado. Tenta de novo em instantes." }, 500);
  }
}
