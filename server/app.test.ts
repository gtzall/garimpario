// @vitest-environment node
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { CartView, Order, Product } from "../shared/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test responses are checked by assertions
type Json = any;
const BASE = "http://localhost:5181/api";
let handle: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "gp-app-"));
  delete process.env.BLOB_READ_WRITE_TOKEN;
  const { vi } = await import("vitest");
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
    expect(first.products.length).toBeGreaterThanOrEqual(15);
    expect(first.products.every((p: Product) => p.test)).toBe(true);
    expect(first.categories.map((c: { name: string }) => c.name)).toEqual(["Roupas", "Acessórios", "Livros", "Decoração"]);
    const second = await (await call("GET", "/catalog")).json() as Json;
    expect(second.products.map((p: Product) => p.id)).toEqual(first.products.map((p: Product) => p.id));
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
    expect(after.products.find((p: Product) => p.id === a.id).status).toBe("sold");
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

  it("blocks adding a sold piece", async () => {
    const ana = await customer("ana@example.com");
    const bia = await customer("bia@example.com");
    const { products } = await (await call("GET", "/catalog")).json() as Json;
    await call("POST", "/cart", { productId: products[0].id }, ana);
    await call("POST", "/orders", { name: "Ana", phone: "11 99999-0000", address: "Rua A, 1, São Paulo, 01000-000" }, ana);
    expect((await call("POST", "/cart", { productId: products[0].id }, bia)).status).toBe(409);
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
