// @vitest-environment node
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dropRealBrands, seedProducts } from "./seed";
import type { CartView, Order, Product } from "../shared/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test responses are checked by assertions
type Json = any;
const BASE = "http://localhost:5181/api";
let handle: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "gp-app-"));
  delete process.env.BLOB_READ_WRITE_TOKEN;
  vi.resetModules();
  ({ handle } = await import("./app"));
});

function call(method: string, route: string, body?: unknown, cookie = "") {
  const headers: Record<string, string> = { cookie };
  if (body !== undefined) headers["content-type"] = "application/json";
  return handle(new Request(BASE + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
}

const cookieOf = (res: Response) => res.headers.get("set-cookie")!.split(";")[0];

async function customer(email = "ana@example.com") {
  const res = await call("POST", "/auth/signup", { name: "Ana", email, password: "senha-boa-123" });
  expect(res.status).toBe(201);
  return cookieOf(res);
}

describe("seed", () => {
  it("seeds a test catalog on the first request and only once", async () => {
    const first = await (await call("GET", "/catalog")).json() as Json;
    expect(first.products.length).toBeGreaterThanOrEqual(14);
    expect(first.products.every((p: Product) => p.test)).toBe(true);
    expect(first.categories.map((c: { name: string }) => c.name)).toEqual(["Roupas", "Acessórios", "Livros", "Decoração"]);
    const second = await (await call("GET", "/catalog")).json() as Json;
    expect(second.products.map((p: Product) => p.id)).toEqual(first.products.map((p: Product) => p.id));
  });
});

describe("test data", () => {
  it("carries no real brand, not even in a store filled by the first seed", () => {
    const [a, b, c] = seedProducts();
    const old = [{ ...a, brand: "Levi's" }, { ...b, brand: "Marca do dono" }, { ...c, brand: "Farm", test: false }];
    dropRealBrands(old);
    // what the owner typed, and real pieces, stay as they are
    expect(old.map((p) => p.brand)).toEqual(["Sem etiqueta", "Marca do dono", "Farm"]);
    expect(new Set(seedProducts().map((p) => p.brand))).toEqual(new Set(["Sem etiqueta", "Sem marca visível", "Sem editora visível", "Sem marca"]));
  });
});

describe("auth", () => {
  it("signs up, reads /me, rejects wrong password and logs in", async () => {
    const c = await customer();
    const me = await (await call("GET", "/me", undefined, c)).json() as Json;
    expect(me.user.email).toBe("ana@example.com");
    expect(me.admin).toBe(false);
    expect((await call("POST", "/auth/signup", { name: "Ana", email: "ana@example.com", password: "senha-boa-123" })).status).toBe(409);
    expect((await call("POST", "/auth/login", { email: "ana@example.com", password: "errada-123" })).status).toBe(401);
    expect((await call("POST", "/auth/login", { email: "ana@example.com", password: "senha-boa-123" })).status).toBe(200);
  });

  it("rate limits repeated failed logins", async () => {
    await customer();
    for (let i = 0; i < 5; i++) await call("POST", "/auth/login", { email: "ana@example.com", password: "errada-123" });
    expect((await call("POST", "/auth/login", { email: "ana@example.com", password: "senha-boa-123" })).status).toBe(429);
  });

  it("ignores a role sent at signup", async () => {
    const res = await call("POST", "/auth/signup", { name: "Eve", email: "eve@example.com", password: "senha-boa-123", role: "admin" });
    const c = cookieOf(res);
    expect((await call("GET", "/admin/orders", undefined, c)).status).toBe(401);
    expect((await (await call("GET", "/me", undefined, c)).json() as Json).admin).toBe(false);
  });
});

describe("cart and checkout", () => {
  it("prices the cart from the catalog, ignoring client prices", async () => {
    const c = await customer();
    const { products } = await (await call("GET", "/catalog")).json() as Json;
    const [a, b] = products as Product[];
    await call("POST", "/cart", { productId: a.id, price: 1 }, c);
    const cart: CartView = await (await call("POST", "/cart", { productId: b.id }, c)).json() as Json;
    expect(cart.total).toBe(a.price + b.price);
    const order: Order = await (await call("POST", "/orders", { name: "Ana", phone: "11 99999-0000", address: "Rua A, 1, São Paulo, 01000-000", total: 1 }, c)).json() as Json;
    expect(order.total).toBe(a.price + b.price);
    expect(order.status).toBe("aguardando");
    const after = await (await call("GET", "/catalog")).json() as Json;
    expect(after.products.find((p: Product) => p.id === a.id).status).toBe("reserved");
    expect(((await (await call("GET", "/cart", undefined, c)).json() as Json) as CartView).items).toHaveLength(0);
  });

  it("does not let one customer read another's order", async () => {
    const ana = await customer("ana@example.com");
    const bia = await customer("bia@example.com");
    const { products } = await (await call("GET", "/catalog")).json() as Json;
    await call("POST", "/cart", { productId: products[0].id }, ana);
    const order: Order = await (await call("POST", "/orders", { name: "Ana", phone: "11 99999-0000", address: "Rua A, 1, São Paulo, 01000-000" }, ana)).json() as Json;
    expect((await call("GET", `/orders/${order.id}`, undefined, ana)).status).toBe(200);
    expect((await call("GET", `/orders/${order.id}`, undefined, bia)).status).toBe(404);
  });

  it("blocks adding a reserved piece", async () => {
    const ana = await customer("ana@example.com");
    const bia = await customer("bia@example.com");
    const { products } = await (await call("GET", "/catalog")).json() as Json;
    await call("POST", "/cart", { productId: products[0].id }, ana);
    await call("POST", "/orders", { name: "Ana", phone: "11 99999-0000", address: "Rua A, 1, São Paulo, 01000-000" }, ana);
    expect((await call("POST", "/cart", { productId: products[0].id }, bia)).status).toBe(409);
  });
});

const SHIP = { name: "Ana", phone: "11 99999-0000", address: "Rua A, 1, São Paulo, 01000-000" };
const catalog = async () => ((await (await call("GET", "/catalog")).json()) as Json).products as Product[];
const free = async () => (await catalog()).filter((p) => p.status === "available");
async function order(cookie: string, ids: string[]) {
  for (const productId of ids) await call("POST", "/cart", { productId }, cookie);
  return call("POST", "/orders", SHIP, cookie);
}
const owner = async () => cookieOf(await call("POST", "/admin/setup", { email: "dono@example.com", password: "senha-do-dono-1" }));
const move = (id: string, status: string, admin: string) => call("PATCH", `/admin/orders/${id}`, { status }, admin);

describe("reservations", () => {
  afterEach(() => void vi.useRealTimers());
  const later = (hours: number) => vi.useFakeTimers({ now: Date.now() + hours * 3600_000, toFake: ["Date"] });

  it("one account cannot empty the shop", async () => {
    const c = await customer();
    const all = (await free()).map((p) => p.id);
    expect((await order(c, all)).status).toBe(409);
    expect(await free()).toHaveLength(all.length);
    for (const id of all) await call("DELETE", `/cart/${id}`, undefined, c);
    expect((await order(c, all.slice(0, 2))).status).toBe(201);
    expect((await order(c, all.slice(2, 4))).status).toBe(201);
    expect((await order(c, [all[4]])).status).toBe(409); // third open order
    expect(await free()).toHaveLength(all.length - 4);
  });

  it("holds the limits under parallel requests", async () => {
    const c = await customer();
    const all = (await free()).map((p) => p.id);
    for (const productId of all.slice(0, 3)) await call("POST", "/cart", { productId }, c);
    const codes = (await Promise.all([1, 2, 3, 4].map(() => call("POST", "/orders", SHIP, c)))).map((r) => r.status);
    expect(codes.filter((s) => s === 201)).toHaveLength(1);
    expect(await free()).toHaveLength(all.length - 3);
  });

  it("sells a piece once when two people order it together", async () => {
    const [ana, bia] = [await customer("ana@example.com"), await customer("bia@example.com")];
    const [p] = await free();
    for (const c of [ana, bia]) await call("POST", "/cart", { productId: p.id }, c);
    const codes = (await Promise.all([ana, bia].map((c) => call("POST", "/orders", SHIP, c)))).map((r) => r.status).sort();
    expect(codes).toEqual([201, 409]);
  });

  it("returns the pieces when the PIX never comes, and shows the order as expired", async () => {
    const c = await customer();
    const before = await free();
    const o = (await (await order(c, [before[0].id])).json()) as Json;
    expect(await free()).toHaveLength(before.length - 1);
    later(2.1);
    expect(await free()).toHaveLength(before.length);
    expect(((await (await call("GET", `/orders/${o.id}`, undefined, c)).json()) as Json).status).toBe("expirado");
  });

  it("accepts a late PIX only while nobody else took the piece", async () => {
    const admin = await owner();
    const [ana, bia] = [await customer("ana@example.com"), await customer("bia@example.com")];
    const [p, q] = await free();
    const late = (await (await order(ana, [p.id])).json()) as Json;
    const lost = (await (await order(ana, [q.id])).json()) as Json;
    later(3);
    expect((await move(late.id, "pago", admin)).status).toBe(200);
    expect((await order(bia, [q.id])).status).toBe(201);
    expect((await move(lost.id, "pago", admin)).status).toBe(409);
    // cancelling the lost order must not free the piece Bia now holds
    expect((await move(lost.id, "cancelado", admin)).status).toBe(200);
    expect((await catalog()).find((x) => x.id === q.id)!.status).toBe("reserved");
    later(3);
    expect((await catalog()).find((x) => x.id === p.id)!.status).toBe("sold");
  });

  it("lets the buyer give up, and nobody else", async () => {
    const [ana, bia] = [await customer("ana@example.com"), await customer("bia@example.com")];
    const before = await free();
    const o = (await (await order(ana, [before[0].id])).json()) as Json;
    expect((await call("POST", `/orders/${o.id}/cancel`, undefined, bia)).status).toBe(404);
    expect((await call("POST", `/orders/${o.id}/cancel`, undefined, ana)).status).toBe(200);
    expect(await free()).toHaveLength(before.length);
  });

  it("never shows who holds a piece", async () => {
    const c = await customer();
    await order(c, [(await free())[0].id]);
    expect(await (await call("GET", "/catalog")).text()).not.toContain("claim");
  });
});

describe("hardening", () => {
  it("limits new accounts per address, whatever forwarded header is sent", async () => {
    for (const n of [1, 2, 3]) await customer(`c${n}@example.com`);
    const res = await handle(new Request(BASE + "/auth/signup", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify({ name: "Ana", email: "c4@example.com", password: "senha-boa-123" }) }));
    expect(res.status).toBe(429);
  });

  it("does not let a rotating forwarded header reset the login limit", async () => {
    await customer();
    const codes: number[] = [];
    for (let i = 0; i < 7; i++)
      codes.push((await handle(new Request(BASE + "/auth/login", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${i}` }, body: JSON.stringify({ email: "ana@example.com", password: "errada-123" }) }))).status);
    expect(codes.slice(-2)).toEqual([429, 429]);
  });

  it("kills the session on logout, for customers and for the admin", async () => {
    const c = await customer();
    expect((await call("POST", "/auth/logout", undefined, c)).status).toBe(200);
    expect((await call("GET", "/cart", undefined, c)).status).toBe(401);
    const again = cookieOf(await call("POST", "/auth/login", { email: "ana@example.com", password: "senha-boa-123" }));
    expect((await call("GET", "/cart", undefined, again)).status).toBe(200);
    const admin = await owner();
    await call("POST", "/admin/logout", undefined, admin);
    expect((await call("GET", "/admin/orders", undefined, admin)).status).toBe(401);
  });

  it("asks the admin for 10 characters on the server too", async () => {
    expect((await call("POST", "/admin/setup", { email: "dono@example.com", password: "123456789" })).status).toBe(400);
  });

  it("answers broken cookies and paths without a 500", async () => {
    expect((await call("GET", "/me", undefined, "gp_s=%E0%A4%A; x=%")).status).toBe(200);
    expect((await call("GET", "/orders/%E0%A4%A", undefined, await customer())).status).toBe(400);
  });
});

describe("admin guard", () => {
  it("allows setup once, then requires the admin login", async () => {
    expect((await (await call("GET", "/admin/status")).json() as Json).adminExists).toBe(false);
    const setup = await call("POST", "/admin/setup", { email: "dono@example.com", password: "senha-do-dono-1" });
    expect(setup.status).toBe(201);
    const admin = cookieOf(setup);
    expect((await call("POST", "/admin/setup", { email: "outro@example.com", password: "senha-do-outro-1" })).status).toBe(403);
    expect((await call("GET", "/admin/orders")).status).toBe(401);
    expect((await call("GET", "/admin/orders", undefined, admin)).status).toBe(200);
    // a customer session cookie renamed to the admin cookie is still refused
    const c = (await customer()).replace("gp_s=", "gp_a=");
    expect((await call("GET", "/admin/orders", undefined, c)).status).toBe(401);
  });

  it("lets the admin mark an order paid; the customer cannot", async () => {
    const admin = cookieOf(await call("POST", "/admin/setup", { email: "dono@example.com", password: "senha-do-dono-1" }));
    await call("PUT", "/admin/settings", { pixKey: "dono@example.com", pixName: "Garimpario", pixCity: "Sao Paulo" }, admin);
    const c = await customer();
    const { products } = await (await call("GET", "/catalog")).json() as Json;
    await call("POST", "/cart", { productId: products[0].id }, c);
    const order: Order = await (await call("POST", "/orders", { name: "Ana", phone: "11 99999-0000", address: "Rua A, 1, São Paulo, 01000-000" }, c)).json() as Json;
    expect(order.pix?.payload).toMatch(/^000201.*br\.gov\.bcb\.pix.*6304[0-9A-F]{4}$/);
    expect((await call("PATCH", `/admin/orders/${order.id}`, { status: "pago" }, c)).status).toBe(401);
    const paid = await (await call("PATCH", `/admin/orders/${order.id}`, { status: "pago" }, admin)).json() as Json;
    expect(paid.status).toBe("pago");
  });

  it("rejects product images that point outside the app", async () => {
    const admin = cookieOf(await call("POST", "/admin/setup", { email: "dono@example.com", password: "senha-do-dono-1" }));
    const base = { title: "Saia", description: "", price: 5000, originalPrice: null, condition: "boa", size: "M", brand: "", categoryId: "roupas", vibe: null, featured: false, status: "available" };
    expect((await call("POST", "/admin/products", { ...base, images: ["https://evil.example/x.jpg"] }, admin)).status).toBe(400);
    expect((await call("POST", "/admin/products", { ...base, images: ["/seed/relogio.jpg"] }, admin)).status).toBe(201);
  });

  it("rejects cross-site writes and bad image paths", async () => {
    const res = await handle(new Request(BASE + "/auth/logout", { method: "POST", headers: { origin: "https://evil.example" } }));
    expect(res.status).toBe(403);
    expect((await call("GET", "/image?pathname=../admin.json")).status).toBe(400);
    expect((await call("GET", "/image?pathname=admin.json")).status).toBe(400);
  });
});

describe("following an order", () => {
  it("keeps when each thing happened, and the code of the parcel", async () => {
    const admin = await owner();
    const c = await customer();
    const o = (await (await order(c, [(await free())[0].id])).json()) as Json;
    await move(o.id, "pago", admin);
    const send = (tracking: string) => call("PATCH", `/admin/orders/${o.id}`, { status: "enviado", tracking }, admin);
    expect((await send("<script>")).status).toBe(400);
    expect((await send("ab123456789br")).status).toBe(200);
    const seen = (await (await call("GET", `/orders/${o.id}`, undefined, c)).json()) as Json;
    expect(seen.moves.map((m: { to: string }) => m.to)).toEqual(["pago", "enviado"]);
    expect(seen.tracking).toBe("AB123456789BR");
  });
});

describe("first administrator", () => {
  const setup = (code?: string, email = "dono@example.com") => call("POST", "/admin/setup", { email, password: "senha-do-dono-1", code });
  afterEach(() => {
    delete process.env.VERCEL;
    delete process.env.ADMIN_SETUP_CODE;
  });

  it("is refused in production while no code is configured", async () => {
    process.env.VERCEL = "1";
    expect((await setup("qualquer")).status).toBe(503);
    expect(await (await call("GET", "/admin/status")).json()).toEqual({ adminExists: false, setup: "closed" });
  });

  it("needs the configured code", async () => {
    process.env.ADMIN_SETUP_CODE = "codigo-de-teste";
    expect((await setup()).status).toBe(403);
    expect((await setup("codigo-de-test")).status).toBe(403);
    expect((await setup("codigo-de-teste")).status).toBe(201);
  });

  it("is only one, even when two set it up together", async () => {
    const codes = (await Promise.all(["a@example.com", "b@example.com", "c@example.com"].map((e) => setup(undefined, e)))).map((r) => r.status).sort();
    expect(codes).toEqual([201, 403, 403]);
  });
});

describe("login limit per address", () => {
  it("counts many e-mails together, and survives a new instance", async () => {
    const guess = (n: number) => call("POST", "/auth/login", { email: `p${n}@example.com`, password: "errada-123" });
    const codes: number[] = [];
    for (let n = 0; n < 21; n++) codes.push((await guess(n)).status);
    expect(codes.slice(19)).toEqual([401, 429]);
    vi.resetModules();
    ({ handle } = await import("./app"));
    expect((await guess(99)).status).toBe(429);
  });
});

describe("bag filled before signing in", () => {
  it("joins the account, with nothing invented and nothing twice", async () => {
    const c = await customer();
    const [a, b] = await free();
    await call("POST", "/cart", { productId: a.id }, c);
    expect((await call("POST", "/cart/merge", { productIds: [b.id] })).status).toBe(401);
    const cart: CartView = await (await call("POST", "/cart/merge", { productIds: [a.id, b.id, "nao-existe"] }, c)).json() as Json;
    expect(cart.items.map((i) => i.product.id)).toEqual([a.id, b.id]);
    expect(cart.total).toBe(a.price + b.price);
  });

  it("does not order a piece somebody took meanwhile", async () => {
    const [ana, bia] = [await customer("ana@example.com"), await customer("bia@example.com")];
    const [p] = await free();
    await order(ana, [p.id]);
    const cart: CartView = await (await call("POST", "/cart/merge", { productIds: [p.id] }, bia)).json() as Json;
    expect(cart).toMatchObject({ total: 0, items: [{ available: false }] });
    expect((await call("POST", "/orders", SHIP, bia)).status).toBe(409);
  });
});

describe("deleting the account", () => {
  const remove = (cookie: string, password = "senha-boa-123") => call("POST", "/account/delete", { password }, cookie);

  it("asks for the password, frees the pieces and leaves nothing behind", async () => {
    const c = await customer();
    const before = await free();
    const o = (await (await order(c, [before[0].id])).json()) as Json;
    expect((await remove("")).status).toBe(401);
    expect((await remove(c, "errada-123")).status).toBe(403);
    expect((await remove(c)).status).toBe(200);
    expect(await free()).toHaveLength(before.length);
    expect((await call("GET", "/cart", undefined, c)).status).toBe(401);
    // the same e-mail starts from zero, and the old cookie does not open it
    const again = await customer();
    expect((await call("GET", `/orders/${o.id}`, undefined, again)).status).toBe(404);
    expect((await call("GET", "/cart", undefined, c)).status).toBe(401);
  });

  it("waits while a paid piece is still to be sent", async () => {
    const admin = await owner();
    const c = await customer();
    const o = (await (await order(c, [(await free())[0].id])).json()) as Json;
    await move(o.id, "pago", admin);
    expect((await remove(c)).status).toBe(409);
    await move(o.id, "enviado", admin);
    expect((await remove(c)).status).toBe(200);
  });
});
