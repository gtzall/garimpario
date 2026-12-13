interface Hints {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
}

let answer: boolean | null = null;

/** Is it worth loading 3D here? Not with motion off, data saving on, a weak device or no WebGL 2. */
export function can3D(): boolean {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (answer !== null) return answer;
  const n = navigator as Navigator & Hints;
  if (n.connection?.saveData || (n.deviceMemory ?? 8) < 4 || (n.hardwareConcurrency ?? 8) < 4) return (answer = false);
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    // a renderer that runs on the processor says yes to WebGL and then crawls
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return (answer = Boolean(gl) && !/swiftshader|llvmpipe|basic render/i.test(name));
  } catch {
    return (answer = false);
  }
}

/** A 3D scene proved too slow or lost its context: keep to the 2D drawings until the page is loaded again. */
export const give3DUp = () => void (answer = false);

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
