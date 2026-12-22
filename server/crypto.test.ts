// @vitest-environment node
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "gp-crypto-"));
  delete process.env.BLOB_READ_WRITE_TOKEN;
});

describe("store crypto", async () => {
  const c = await import("./crypto");

  it("round-trips records and hides the plaintext", () => {
    const box = c.encrypt({ email: "ana@example.com", total: 4200 });
    expect(box).not.toContain("ana@example.com");
    expect(c.decrypt(box)).toEqual({ email: "ana@example.com", total: 4200 });
  });

  it("rejects tampered ciphertext", () => {
    const box = JSON.parse(c.encrypt({ a: 1 }));
    box.data = Buffer.from("x" + Buffer.from(box.data, "base64").toString("binary").slice(1), "binary").toString("base64");
    expect(() => c.decrypt(JSON.stringify(box))).toThrow();
  });

  it("hashes passwords with a salt and verifies them", async () => {
    const a = await c.hashPassword("segredo-forte");
    const b = await c.hashPassword("segredo-forte");
    expect(a).not.toEqual(b);
    expect(await c.verifyPassword("segredo-forte", a)).toBe(true);
    expect(await c.verifyPassword("outra-senha", a)).toBe(false);
  });

  it("signs sessions and refuses forged or expired ones", () => {
    const token = c.signSession({ sub: "u1", role: "customer", iat: Date.now(), exp: Date.now() + 1000 });
    expect(c.verifySession(token)?.sub).toBe("u1");
    const [body] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "u1", role: "admin", exp: Date.now() + 1000 })).toString("base64url");
    expect(c.verifySession(`${forged}.${token.split(".")[1]}`)).toBeNull();
    expect(c.verifySession(`${body}.abc`)).toBeNull();
    expect(c.verifySession(c.signSession({ sub: "u1", role: "customer", iat: Date.now(), exp: Date.now() - 1 }))).toBeNull();
  });
});
