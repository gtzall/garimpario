import { expect, it } from "vitest";
import { draft } from "./draft";

it("keeps the listed fields and never the password", () => {
  const form = document.createElement("form");
  form.innerHTML = '<input name="phone" value="11 9"><input name="password" value="segredo">';
  const d = draft("t", ["phone", "address"]);
  d.keep(form);
  expect(d.read()).toEqual({ phone: "11 9" });
  expect(sessionStorage.getItem("t")).not.toContain("segredo");
  sessionStorage.setItem("t", "{oops");
  expect(d.read()).toEqual({});
  d.forget();
  expect(sessionStorage.getItem("t")).toBeNull();
});
