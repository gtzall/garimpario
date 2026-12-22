import { expect, it } from "vitest";
import { toggleFavorite } from "./favorites";
import { parseIds } from "./savedList";

const parseFavorites = (raw: string | null) => parseIds(raw, 200);

it("ignores broken or foreign data", () => {
  expect(parseFavorites("{oops")).toEqual([]);
  expect(parseFavorites('{"a":1}')).toEqual([]);
  expect(parseFavorites('["a",2,"a","b"]')).toEqual(["a", "b"]);
});

it("adds newest first and removes on the second tap", () => {
  toggleFavorite("a");
  toggleFavorite("b");
  expect(parseFavorites(localStorage.getItem("garimpario:favoritas"))).toEqual(["b", "a"]);
  toggleFavorite("a");
  expect(parseFavorites(localStorage.getItem("garimpario:favoritas"))).toEqual(["b"]);
});
