import { BlobPreconditionFailedError, del as blobDel, get as blobGet, list as blobList, put as blobPut } from "@vercel/blob";
import { mkdir, readdir, readFile, rm, writeFile, rename } from "node:fs/promises";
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

/** Somebody else wrote the record between our read and our write. */
export class ConflictError extends Error {}

export async function putRaw(key: string, body: Buffer | string, contentType: string, ifMatch?: string): Promise<void> {
  if (blobMode()) {
    try {
      await blobPut(key, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType, ifMatch });
    } catch (e) {
      throw e instanceof BlobPreconditionFailedError ? new ConflictError() : e;
    }
    return;
  }
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  // written aside and moved into place: whoever reads at the same moment gets the old record or the new one, never half
  const aside = `${file}.${process.pid}-${++writes}.tmp`;
  await writeFile(aside, body);
  for (let attempt = 0; ; attempt++) {
    try {
      return await rename(aside, file);
    } catch (e) {
      // Windows refuses while somebody has the old file open
      if (attempt >= 20) throw e;
      await new Promise((r) => setTimeout(r, 5 * (attempt + 1)));
    }
  }
}
let writes = 0;

export async function getRaw(key: string): Promise<{ body: Buffer; contentType: string; etag?: string } | null> {
  if (blobMode()) {
    // Above about 1 KB the store compresses the answer and its ETag no longer matches in `ifMatch`, so every update failed.
    const res = await blobGet(key, { access: "private", useCache: false, headers: { "accept-encoding": "identity" } });
    if (!res || res.statusCode !== 200) return null;
    const body = Buffer.from(await new Response(res.stream).arrayBuffer());
    return { body, contentType: res.blob.contentType, etag: res.blob.etag.replace(/^W\//, "") };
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

const queues = new Map<string, Promise<unknown>>();

/**
 * Read, change and write one JSON record without losing a concurrent change:
 * calls in this process wait in line, other instances are caught by the ETag
 * and the change runs again on the fresh copy. Throw inside `change` to abort.
 */
export function updateJSON<T, R>(key: string, fallback: () => T, change: (value: T) => R): Promise<R> {
  const run = async (): Promise<R> => {
    for (let attempt = 0; ; attempt++) {
      const raw = await getRaw(key);
      const value = raw ? (JSON.parse(raw.body.toString("utf8")) as T) : fallback();
      const result = change(value);
      try {
        await putRaw(key, JSON.stringify(value), "application/json", raw?.etag);
        return result;
      } catch (e) {
        if (!(e instanceof ConflictError) || attempt >= 5) throw e;
        await new Promise((r) => setTimeout(r, 40 * (attempt + 1) + Math.random() * 60));
      }
    }
  };
  const turn = (queues.get(key) ?? Promise.resolve()).then(run, run);
  queues.set(key, turn.catch(() => undefined));
  return turn;
}

/** Sensitive records (users, carts, orders, admin) are AES-256-GCM encrypted before upload. */
export async function getSecret<T>(key: string): Promise<T | null> {
  const raw = await getRaw(key);
  return raw ? decrypt<T>(raw.body.toString("utf8")) : null;
}

export async function putSecret(key: string, value: unknown): Promise<void> {
  await putRaw(key, encrypt(value), "application/json");
}

/** Writes a record that may be written only once: when two callers race, one of them gets the ConflictError. */
export async function createSecret(key: string, value: unknown): Promise<void> {
  const text = encrypt(value);
  try {
    if (blobMode()) await blobPut(key, text, { access: "private", addRandomSuffix: false, allowOverwrite: false, contentType: "application/json" });
    else {
      const file = localPath(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, text, { flag: "wx" });
    }
  } catch (e) {
    // the library has no error class of its own for "already there"
    throw (await getRaw(key)) ? new ConflictError() : e;
  }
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
      .filter((e) => e.isFile() && !e.name.endsWith(".tmp"))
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
