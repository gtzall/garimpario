// Going back from a piece to the list: the piece travels home, and the list is
// where the visitor left it.
import { flushSync } from "react-dom";
import { calm } from "./clock";

export type TransitionDocument = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };

const KEY = "garimpario:rolagem";
const places = new Map<string, number>(read());
// a page opened by its address has no key yet
const entry = () => (history.state as { key?: string } | null)?.key ?? `primeira:${location.pathname}`;

function read(): [string, number][] {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "number") : [];
  } catch {
    return [];
  }
}

/** Back to the remembered place. The page may still be growing, so it tries for a moment. */
export function returnToPlace() {
  const y = places.get(entry()) ?? 0;
  const end = performance.now() + 1500;
  const go = () => {
    window.scrollTo(0, y);
    if (Math.abs(scrollY - y) > 2 && performance.now() < end) requestAnimationFrame(go);
  };
  go();
}

/** Call once, before the router listens: it has to see "back" first. */
export function rememberPlaces() {
  history.scrollRestoration = "manual";
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  // only a reload or the back button goes on where the visitor was
  if (visit?.type === "navigate") places.delete(entry());
  let key = entry();
  let path = location.pathname;
  let wait = 0;
  const note = () => {
    wait = 0;
    key = entry();
    path = location.pathname;
    places.set(key, scrollY);
  };
  window.addEventListener("scroll", () => void (wait ||= window.setTimeout(note, 120)), { passive: true });
  window.addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...places].slice(-60)));
    } catch {
      // storage blocked: a reload starts at the top
    }
  });

  let mine = false;
  window.addEventListener("popstate", (e) => {
    clearTimeout(wait);
    wait = 0;
    const from = path;
    path = location.pathname;
    const id = from.match(/^\/peca\/([^/]+)$/)?.[1];
    const doc = document as TransitionDocument;
    if (mine || !id || path === from || !doc.startViewTransition || calm()) return;
    // hold the event until the old page has been photographed, then let the router have it
    e.stopImmediatePropagation();
    let art: HTMLElement | undefined;
    const t = doc.startViewTransition(() => {
      mine = true;
      flushSync(() => window.dispatchEvent(new PopStateEvent("popstate", { state: history.state })));
      mine = false;
      art = [...document.querySelectorAll<HTMLElement>(`main a[href="/peca/${CSS.escape(id)}"] [data-art]`)].find((el) => {
        const r = el.getBoundingClientRect();
        return r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      });
      art?.style.setProperty("view-transition-name", "piece");
    });
    void t.finished.finally(() => art?.style.removeProperty("view-transition-name"));
  });
}
