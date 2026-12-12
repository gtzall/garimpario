import { useEffect, useSyncExternalStore } from "react";
import { initialTraca, rememberDismissed, tracaReducer, type TracaEvent, type TracaState } from "./traca";

const storage = () => window.localStorage;
let state: TracaState | null = null;
let cargo: string[] = [];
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

/** A piece went into the bag: she carries it there herself. */
export function tracaCarries(images: string[], line: string) {
  cargo = images;
  tellTraca({ type: "added", line });
}
export const tracaCargo = () => cargo;

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export const useTracaState = () => useSyncExternalStore(subscribe, read);

/** Each page says once what it is about. The same line is never repeated in a visit. */
export function useTracaLine(line: string | null, ready = true) {
  useEffect(() => {
    if (!ready) return;
    const fresh = line && !spoken.has(line) ? line : null;
    if (fresh) spoken.add(fresh);
    tellTraca({ type: "page", line: fresh });
  }, [line, ready]);
}
