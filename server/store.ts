import { del as blobDel, get as blobGet, list as blobList, put as blobPut } from "@vercel/blob";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { decrypt, encrypt } from "./crypto.js";

// The Blob store is private: every read goes through our functions, never a public URL.
const blobMode = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const dataDir = () => process.env.DATA_DIR || path.resolve(".data");

function localPath(key: string): string {
  const full = path.resolve(dataDir(), key);
  if (!full.startsWith(path.resolve(dataDir()) + path.sep)) throw new Error("bad key");
  return full;
}

export async function putRaw(key: string, body: Buffer | string, contentType: string): Promise<void> {
  if (blobMode()) {
    await blobPut(key, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType });
    return;
  }
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}

export async function getRaw(key: string): Promise<{ body: Buffer; contentType: string } | null> {
  if (blobMode()) {
    const res = await blobGet(key, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return null;
    const body = Buffer.from(await new Response(res.stream).arrayBuffer());
    return { body, contentType: res.blob.contentType };
  }
  try {
    return { body: await readFile(localPath(key)), contentType: guessType(key) };
  } catch {
    return null;
  }
}

function guessType(key: string): string {
  if (key.endsWith(".webp")) return "image/webp";
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".jpg") || key.endsWith(".jpeg")) return "image/jpeg";
  return "application/json";
}

export async function getJSON<T>(key: string): Promise<T | null> {
  const raw = await getRaw(key);
  return raw ? (JSON.parse(raw.body.toString("utf8")) as T) : null;
}

export async function putJSON(key: string, value: unknown): Promise<void> {
  await putRaw(key, JSON.stringify(value), "application/json");
}

/** Sensitive records (users, carts, orders, admin) are AES-256-GCM encrypted before upload. */
export async function getSecret<T>(key: string): Promise<T | null> {
  const raw = await getRaw(key);
  return raw ? decrypt<T>(raw.body.toString("utf8")) : null;
}

export async function putSecret(key: string, value: unknown): Promise<void> {
  await putRaw(key, encrypt(value), "application/json");
}

export async function list(prefix: string): Promise<string[]> {
  if (blobMode()) {
    const out: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await blobList({ prefix, cursor, limit: 1000 });
      out.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  }
  const base = localPath(prefix.endsWith("/") ? prefix + "x" : prefix);
  const dir = prefix.endsWith("/") ? path.dirname(base) : path.dirname(base);
  try {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    return entries
      .filter((e) => e.isFile())
      .map((e) => path.relative(dataDir(), path.join(e.parentPath ?? (e as unknown as { path: string }).path, e.name)).split(path.sep).join("/"))
      .filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
}

export async function del(key: string): Promise<void> {
  if (blobMode()) {
    await blobDel(key);
    return;
  }
  await rm(localPath(key), { force: true });
}
