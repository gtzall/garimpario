// Forms with changes nobody saved yet, and one question before they are lost:
// on links, tabs, close buttons, the back button, a reload or a closed tab.
import { useEffect, useId } from "react";

type Go = () => void;
const dirty = new Set<string>();
let ask: ((go: Go) => void) | null = null;
let asking = false;
/** the history entry of the form, to come back to it when the back button was pressed */
let here = 0;
let returning = false;

const index = () => (history.state as { idx?: number } | null)?.idx ?? 0;
const warn = (e: BeforeUnloadEvent) => {
  e.preventDefault();
  e.returnValue = "";
};

export function markUnsaved(key: string, on: boolean) {
  if (on) {
    if (!dirty.size) {
      here = index();
      window.addEventListener("beforeunload", warn);
    }
    dirty.add(key);
  } else if (dirty.delete(key) && !dirty.size) window.removeEventListener("beforeunload", warn);
}

/** Runs `go` at once, or after the visitor agreed to lose the changes. */
export function guard(go: Go) {
  if (!dirty.size || !ask) return go();
  if (asking) return;
  asking = true;
  ask(go);
}

/** The answer to the question. */
export function answer(leave: boolean, go: Go) {
  asking = false;
  if (!leave) return;
  for (const key of [...dirty]) markUnsaved(key, false);
  go();
}

/** Call once, before anything else listens to the history. */
export function guardHistory() {
  window.addEventListener("popstate", (e) => {
    if (returning) {
      returning = false;
      e.stopImmediatePropagation();
      return;
    }
    const far = index() - here;
    if (!dirty.size || !ask || !far) return;
    // the address already changed: go back to the form first, then ask
    e.stopImmediatePropagation();
    returning = true;
    history.go(-far);
    guard(() => history.go(far));
  });
}

/** Whoever shows the question. While it is mounted, links and the search of the header ask too. */
export function listenForLeaving(show: (go: Go) => void): () => void {
  ask = show;
  const click = (e: MouseEvent) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!dirty.size || !a || a.target === "_blank" || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    guard(() => a.click());
  };
  const submit = (e: SubmitEvent) => {
    const form = e.target as HTMLFormElement;
    if (!dirty.size || form.getAttribute("role") !== "search") return;
    e.preventDefault();
    e.stopPropagation();
    guard(() => form.requestSubmit());
  };
  document.addEventListener("click", click, true);
  document.addEventListener("submit", submit, true);
  return () => {
    ask = null;
    asking = false;
    document.removeEventListener("click", click, true);
    document.removeEventListener("submit", submit, true);
  };
}

export function useUnsaved(on: boolean) {
  const key = useId();
  useEffect(() => {
    markUnsaved(key, on);
    return () => markUnsaved(key, false);
  }, [key, on]);
}
