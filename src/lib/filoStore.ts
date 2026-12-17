import { useEffect, useSyncExternalStore } from "react";
import type { Tow } from "./fold";
import { initialFilo, rememberDismissed, filoReducer, type FiloEvent, type FiloState } from "./filo";

const storage = () => window.localStorage;
let state: FiloState | null = null;
let cargo: Tow | null = null;
const spoken = new Set<string>();
const listeners = new Set<() => void>();

const read = () => (state ??= initialFilo(storage()));

export function tellFilo(e: FiloEvent) {
  const next = filoReducer(read(), e);
  if (e.type === "dismiss" || e.type === "recall") rememberDismissed(storage(), e.type === "dismiss");
  if (next === state) return;
  state = next;
  listeners.forEach((l) => l());
}

/** A piece goes into the bag: she folds it and throws it, and it lands there. */
export function filoCarries(from: Tow | null, line: string) {
  cargo = from;
  tellFilo({ type: "added", line });
}
export const filoCargo = () => cargo;

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export const useFiloState = () => useSyncExternalStore(subscribe, read);

/** The line the first time, silence after that. */
export function sayOnce(line: string): string | null {
  if (spoken.has(line)) return null;
  spoken.add(line);
  return line;
}

/** Each page says once what it is about. The same line is never repeated in a visit. */
export function useFiloLine(line: string | null, ready = true) {
  useEffect(() => {
    if (!ready) return;
    tellFilo({ type: "page", line: line && sayOnce(line) });
  }, [line, ready]);
}
