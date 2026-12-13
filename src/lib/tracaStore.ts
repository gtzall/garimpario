import { useEffect, useSyncExternalStore } from "react";
import type { Tow } from "./fold";
import { initialTraca, rememberDismissed, tracaReducer, type TracaEvent, type TracaState } from "./traca";

const storage = () => window.localStorage;
let state: TracaState | null = null;
let cargo: Tow | null = null;
const spoken = new Set<string>();
const listeners = new Set<() => void>();

const read = () => (state ??= initialTraca(storage()));

export function tellTraca(e: TracaEvent) {
  const next = tracaReducer(read(), e);
  if (e.type === "dismiss" || e.type === "recall") rememberDismissed(storage(), e.type === "dismiss");
  if (next === state) return;
  state = next;
  listeners.forEach((l) => l());
}

/** A piece goes into the bag: she flies ahead and pulls it on a thread. */
export function tracaCarries(from: Tow | null, line: string) {
  cargo = from;
  tellTraca({ type: "added", line });
}
export const tracaCargo = () => cargo;

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export const useTracaState = () => useSyncExternalStore(subscribe, read);

/** The line the first time, silence after that. */
export function sayOnce(line: string): string | null {
  if (spoken.has(line)) return null;
  spoken.add(line);
  return line;
}

/** Each page says once what it is about. The same line is never repeated in a visit. */
export function useTracaLine(line: string | null, ready = true) {
  useEffect(() => {
    if (!ready) return;
    tellTraca({ type: "page", line: line && sayOnce(line) });
  }, [line, ready]);
}
