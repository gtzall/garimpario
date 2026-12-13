import { afterEach, describe, expect, it, vi } from "vitest";
import { answer, guard, listenForLeaving, markUnsaved } from "./unsaved";

const unload = () => {
  const e = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
};

describe("unsaved changes", () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    markUnsaved("form", false);
    document.body.innerHTML = "";
  });

  it("asks only while something is unsaved, and only once at a time", () => {
    const show = vi.fn();
    const go = vi.fn();
    stop = listenForLeaving(show);
    guard(go);
    expect(go).toHaveBeenCalledTimes(1);
    markUnsaved("form", true);
    guard(go);
    guard(go);
    expect(show).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenCalledTimes(1);
  });

  it("stays, or leaves and forgets the changes", () => {
    const go = vi.fn();
    stop = listenForLeaving(() => {});
    markUnsaved("form", true);
    guard(go);
    answer(false, go);
    expect(go).not.toHaveBeenCalled();
    expect(unload()).toBe(true);
    guard(go);
    answer(true, go);
    expect(go).toHaveBeenCalledTimes(1);
    expect(unload()).toBe(false);
  });

  it("holds a link until the answer, and then follows it", () => {
    document.body.innerHTML = '<a href="#fora">fora</a>';
    const link = document.querySelector("a")!;
    const followed = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener("click", followed);
    let go = () => {};
    stop = listenForLeaving((g) => (go = g));
    markUnsaved("form", true);
    link.click();
    expect(followed).not.toHaveBeenCalled();
    answer(true, go);
    expect(followed).toHaveBeenCalledTimes(1);
  });
});
