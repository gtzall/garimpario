interface Hints {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
}

let answer: Promise<boolean> | null = null;

function probe(): Promise<boolean> {
  const n = navigator as Navigator & Hints;
  if (n.connection?.saveData || (n.deviceMemory ?? 8) < 4 || (n.hardwareConcurrency ?? 8) < 4) return Promise.resolve(false);
  return new Promise((tell) => {
    try {
      const worker = new Worker(new URL("./gpu.worker.ts", import.meta.url), { type: "module" });
      const end = (good: boolean) => {
        worker.terminate();
        tell(good);
      };
      worker.onmessage = (e) => end(e.data === true);
      worker.onerror = () => end(false);
    } catch {
      tell(false);
    }
  });
}

/** Is it worth loading 3D here? Not with motion off, data saving on, a weak device or no WebGL 2. */
export function can3D(): Promise<boolean> {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve(false);
  return (answer ??= probe());
}

/** A 3D scene proved too slow or lost its context: keep to the 2D drawings until the page is loaded again. */
export const give3DUp = () => void (answer = Promise.resolve(false));

/** Runs after the page has painted and the browser is free. Returns a way to call it off. */
export function afterPaint(f: () => void): () => void {
  let on = true;
  const go = () => on && f();
  requestAnimationFrame(() => setTimeout(() => {
    if (!on) return;
    if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 900 });
    else go();
  }));
  return () => void (on = false);
}
