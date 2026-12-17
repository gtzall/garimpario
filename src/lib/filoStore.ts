import { useEffect, useSyncExternalStore } from "react";
import type { TopName } from "@/filo/draw";
import { initialFilo, rememberDismissed, filoReducer, type FiloEvent, type FiloState } from "./filo";

const storage = () => window.localStorage;
let state: FiloState | null = null;
let cargo: TopName | null = null;
let staged = 0;
const spoken = new Set<string>();
const listeners = new Set<() => void>();

const read = () => (state ??= initialFilo(storage()));
const tell = () => listeners.forEach((l) => l());

export function tellFilo(e: FiloEvent) {
  const next = filoReducer(read(), e);
  if (e.type === "dismiss" || e.type === "recall") rememberDismissed(storage(), e.type === "dismiss");
  if (next === state) return;
  state = next;
  tell();
}

/** A piece goes into the bag: she folds it (the drawing of that piece, when there is one) and drops it in. */
export function filoCarries(top: TopName | null, line: string) {
  cargo = top;
  tellFilo({ type: "added", line });
}
export const filoCargo = () => cargo;

/** While a scene of hers plays somewhere on the page, the Filó on the edges ducks: there is only one of her. */
export function useFiloOnStage(on: boolean) {
  useEffect(() => {
    if (!on) return;
    staged++;
    tell();
    return () => {
      staged--;
      tell();
    };
  }, [on]);
}
export const useFiloStaged = () => useSyncExternalStore(subscribe, () => staged > 0);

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
