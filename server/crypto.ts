import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

// off the main thread: a login never holds up the other requests of the instance
const derive = promisify<string, Buffer, number, Buffer>(scrypt);

let rootSecret: string | null = null;

/** BLOB_READ_WRITE_TOKEN in production; a random per-checkout secret in .data/ for local dev and tests. */
function secret(): string {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  if (rootSecret) return rootSecret;
  const dir = process.env.DATA_DIR || path.resolve(".data");
  const file = path.join(dir, "dev-secret");
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, randomBytes(32).toString("hex"));
  }
  rootSecret = readFileSync(file, "utf8");
  return rootSecret;
}

const keys = new Map<string, Buffer>();
function key(info: string): Buffer {
  const s = secret();
  const id = `${info}:${s}`;
  let k = keys.get(id);
  if (!k) {
    k = Buffer.from(hkdfSync("sha256", s, "garimpario", info, 32));
    keys.set(id, k);
  }
  return k;
}

export function encrypt(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("records"), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") });
}

export function decrypt<T>(text: string): T {
  const box = JSON.parse(text) as { iv: string; tag: string; data: string };
  const decipher = createDecipheriv("aes-256-gcm", key("records"), Buffer.from(box.iv, "base64"));
  decipher.setAuthTag(Buffer.from(box.tag, "base64"));
  const plain = Buffer.concat([decipher.update(Buffer.from(box.data, "base64")), decipher.final()]);
  return JSON.parse(plain.toString("utf8")) as T;
}

/** Stable, non-reversible id for lookups by e-mail (keeps addresses out of blob pathnames). */
export function lookupId(value: string): string {
  return createHmac("sha256", key("lookup")).update(value).digest("hex").slice(0, 32);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await derive(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

/** Compares two secrets without telling, by the time it takes, how much of them matches. */
export function sameSecret(a: string, b: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export interface SessionPayload {
  sub: string;
  role: "customer" | "admin";
  iat: number; // ms epoch
  exp: number; // ms epoch
}

export function signSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", key("session")).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySession(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", key("session")).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (typeof payload.iat !== "number" || typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    if (payload.role !== "customer" && payload.role !== "admin") return null;
    return payload;
  } catch {
    return null;
  }
}

export function randomId(bytes = 12): string {
  return randomBytes(bytes).toString("base64url");
}
