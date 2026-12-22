import { describe, expect, it } from "vitest";
import type { Product } from "@shared/types";
import { seedProducts } from "../../server/seed";
import { LINES, freeSpot, initialFilo, noResultsLine, productLine, rememberDismissed, timeOf, filoReducer, wasDismissed, type FiloEvent, type FiloState } from "./filo";

const run = (from: FiloState, ...events: FiloEvent[]) => events.reduce(filoReducer, from);
const perch: FiloState = { name: "perch", line: null };

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("Filó state machine", () => {
  it("arrives, greets with the page line, then perches", () => {
    const landed = run(initialFilo(memory()), { type: "page", line: LINES.home }, { type: "landed" });
    expect(landed).toEqual({ name: "greet", line: LINES.home });
    expect(filoReducer(landed, { type: "settled" })).toEqual(perch);
  });

  it("lands quietly when the page has nothing to say", () => {
    expect(run(perch, { type: "page", line: null }, { type: "landed" })).toEqual(perch);
  });

  it("looks at a close pointer, mends a sock when idle, then sleeps and is startled awake", () => {
    expect(filoReducer(perch, { type: "near" }).name).toBe("look");
    const mending = run(perch, { type: "near" }, { type: "idle" });
    expect(mending.name).toBe("mend");
    expect(filoReducer(mending, { type: "wake" }).name).toBe("perch");
    const asleep = filoReducer(mending, { type: "settled" });
    expect(asleep.name).toBe("sleep");
    expect(filoReducer(asleep, { type: "wake" }).name).toBe("perch");
    const startled = filoReducer(asleep, { type: "near" });
    expect(startled.name).toBe("startled");
    expect(filoReducer(startled, { type: "settled" }).name).toBe("perch");
  });

  it("carries an added piece from any state and points only when awake", () => {
    expect(filoReducer({ name: "sleep", line: null }, { type: "added", line: LINES.added })).toEqual({ name: "carry", line: LINES.added });
    expect(filoReducer(perch, { type: "point", line: "x" }).name).toBe("point");
    expect(filoReducer({ name: "sleep", line: null }, { type: "point", line: "x" }).name).toBe("sleep");
  });

  it("stays sad until the search finds something", () => {
    const looking = filoReducer(perch, { type: "noResults", line: LINES.noResults });
    expect(looking).toEqual({ name: "search", line: LINES.noResults });
    expect(filoReducer(looking, { type: "results" }).name).toBe("perch");
    const sad = filoReducer(looking, { type: "settled" });
    expect(run(sad, { type: "settled" }, { type: "near" }, { type: "idle" }).name).toBe("sad");
    expect(filoReducer(sad, { type: "results" }).name).toBe("perch");
  });

  it("reacts to what happens in the shop, then goes back to her edge", () => {
    const events: [FiloEvent, string][] = [
      [{ type: "removed", line: "x" }, "giveBack"], [{ type: "favorite", line: null }, "stitch"], [{ type: "error", line: "x" }, "startled"],
      [{ type: "orderDone", line: "x" }, "receipt"], [{ type: "lamp" }, "lamp"],
    ];
    for (const [event, name] of events) {
      const s = filoReducer(perch, event);
      expect(s.name).toBe(name);
      expect(timeOf(s)).toBeGreaterThan(0);
      expect(filoReducer(s, { type: "settled" }).name).toBe("perch");
    }
    // a heart tapped while she throws does not drop the piece she carries
    expect(filoReducer({ name: "carry", line: null }, { type: "favorite", line: null }).name).toBe("carry");
  });

  it("gives a spoken line time to be read", () => {
    expect(timeOf({ name: "startled", line: null })).toBe(800);
    // the longest line she has: shown word by word, then read aloud
    const long = LINES.drawers;
    expect(timeOf({ name: "startled", line: long })).toBeGreaterThan(long.split(" ").length * 400);
    expect(timeOf(perch)).toBeUndefined();
  });

  it("ignores everything while dismissed, except being called back", () => {
    const gone = filoReducer(perch, { type: "dismiss" });
    const noise: FiloEvent[] = [{ type: "page", line: "x" }, { type: "near" }, { type: "added", line: "x" }, { type: "noResults", line: "x" }, { type: "landed" }];
    expect(run(gone, ...noise)).toEqual({ name: "dismissed", line: null });
    expect(filoReducer(gone, { type: "recall", line: LINES.recall })).toEqual({ name: "arrive", line: LINES.recall });
  });
});

describe("remembered dismissal", () => {
  it("survives a reload and can be undone", () => {
    const store = memory();
    expect(initialFilo(store).name).toBe("arrive");
    rememberDismissed(store, true);
    expect(wasDismissed(store)).toBe(true);
    expect(initialFilo(store).name).toBe("dismissed");
    rememberDismissed(store, false);
    expect(initialFilo(store).name).toBe("arrive");
  });

  it("does not break when storage is blocked", () => {
    const blocked = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } };
    expect(() => rememberDismissed(blocked, true)).not.toThrow();
    expect(wasDismissed(blocked)).toBe(false);
  });
});

describe("lines", () => {
  it("never pass 12 words", () => {
    const conditions: Product["condition"][] = ["nova", "otima", "boa", "marcas"];
    const base = { status: "available", categoryId: "roupas", images: [] as string[], description: "" } as Product;
    const all = [
      ...Object.values(LINES),
      ...conditions.map((condition) => productLine({ ...base, condition })),
      productLine({ ...base, status: "sold" }), ...seedProducts().map(productLine),
      noResultsLine(["o limite de preço"]), noResultsLine(["o tamanho", "a busca"]),
    ];
    for (const line of all) expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(12);
  });
});

describe("what she says of a piece", () => {
  it("is only what the listing says", () => {
    const line = (images: string[], description: string, condition: Product["condition"]) => productLine({ status: "available", categoryId: "livros", images, description, condition } as Product);
    expect(line(["/seed/bolsa-carteiro.jpg"], "Arranhões no flap.", "marcas")).toBe("Está escrito: arranhões no flap.");
    expect(line(["/seed/bolsa-carteiro.jpg"], "Couro.", "marcas")).toBe("Tem marcas de uso. Leia a descrição antes.");
    expect(line([], "Papel amarelado.", "boa")).not.toMatch(/página|conferi/i);
  });
});

describe("landing", () => {
  const frame = { left: 0, top: 0, right: 100, bottom: 100 };
  const at = (left: number) => ({ left, top: 10, right: left + 20, bottom: 30 });
  it("skips spots over an obstacle or outside the frame", () => {
    const price = { left: 70, top: 0, right: 100, bottom: 40 };
    expect(freeSpot([at(90), at(75), at(40)], [price], frame)).toEqual(at(40));
  });
  it("gives up instead of covering something", () => {
    expect(freeSpot([at(10)], [{ left: 0, top: 0, right: 100, bottom: 100 }], frame)).toBeNull();
  });
});

describe("what she can wear", () => {
  it("maps a photographed piece of the shop to its drawing, and nothing else", async () => {
    const { wornAs, topOf } = await import("./filo");
    expect(wornAs(["/seed/camisa-verde.jpg"])).toBe("henley");
    expect(wornAs(["/seed/calca-jeans.jpg"])).toBe("jeans");
    expect(topOf(["/seed/calca-jeans.jpg"])).toBeNull();
    expect(wornAs(["https://blob/x.jpg"])).toBeNull();
  });
});
