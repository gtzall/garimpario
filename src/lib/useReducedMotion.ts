import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (l: () => void) => {
  const m = matchMedia(query);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
};
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => matchMedia(query).matches);
