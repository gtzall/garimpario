import { afterEach, expect, it, vi } from "vitest";

// A stand-in for the Blob store that behaves like the real one: a compressed answer carries an ETag that no write accepts.
const store = vi.hoisted(() => ({ body: "", version: 0, writes: [] as (string | undefined)[] }));
vi.mock("@vercel/blob", async (original) => {
  const real = await original<typeof import("@vercel/blob")>();
  return {
    ...real,
    get: async (_key: string, opts: { headers?: Record<string, string> }) => {
      const plain = opts.headers?.["accept-encoding"] === "identity";
      return { statusCode: 200, stream: new Response(store.body).body, blob: { contentType: "application/json", etag: plain ? `"v${store.version}"` : `W/"v${store.version}-gzip"` } };
    },
    put: async (_key: string, body: string, opts: { ifMatch?: string }) => {
      store.writes.push(opts.ifMatch);
      if (opts.ifMatch !== `"v${store.version}"`) throw new real.BlobPreconditionFailedError();
      store.body = body;
      store.version++;
    },
  };
});

const { updateJSON } = await import("./store.js");

afterEach(() => vi.unstubAllEnvs());

it("changes a stored record on the first try, naming the version it read", async () => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test");
  store.body = JSON.stringify({ n: 1 });
  await updateJSON<{ n: number }, void>("catalog.json", () => ({ n: 0 }), (r) => void r.n++);
  expect(JSON.parse(store.body)).toEqual({ n: 2 });
  expect(store.writes).toEqual(['"v0"']);
});
