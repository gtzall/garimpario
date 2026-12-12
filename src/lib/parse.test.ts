import { describe, expect, it } from "vitest";
import { parseReais, safeReturn } from "./parse";

describe("parseReais", () => {
  it("reads Brazilian price formats as cents", () => {
    expect(parseReais("69,90")).toBe(6990);
    expect(parseReais("R$ 1.200,50")).toBe(120050);
    expect(parseReais("69")).toBe(6900);
    expect(parseReais("abc")).toBeNaN();
    expect(parseReais("-5")).toBeNaN();
  });
});

describe("safeReturn", () => {
  it("only allows same-site paths", () => {
    expect(safeReturn("/sacola")).toBe("/sacola");
    expect(safeReturn("/arara?categoria=roupas")).toBe("/arara?categoria=roupas");
    for (const bad of ["/\\evil.example", "/\t/evil.example", "/x\\@evil"]) expect(safeReturn(bad)).toBe("/minha-conta");
    expect(safeReturn("//evil.example")).toBe("/minha-conta");
    expect(safeReturn("https://evil.example")).toBe("/minha-conta");
    expect(safeReturn(null)).toBe("/minha-conta");
  });
});
