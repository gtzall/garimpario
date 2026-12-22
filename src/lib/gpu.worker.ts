// The first WebGL context of a visit can hold a thread for a second. Here it holds nobody.
let good = false;
try {
  const gl = new OffscreenCanvas(1, 1).getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  // a renderer that runs on the processor says yes to WebGL and then crawls
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  good = Boolean(gl) && !/swiftshader|llvmpipe|basic render/i.test(name);
} catch {
  // no WebGL in a worker: an old browser keeps the drawings
}
postMessage(good);
