// What every 3D moment shares: one way to make a canvas, size it and throw it away.
import { AmbientLight, CanvasTexture, DirectionalLight, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer, type Material, type Object3D, type Texture } from "three";
import { rest, wake } from "@/lib/clock";

const NARROW = 768;

export interface Stage {
  canvas: HTMLCanvasElement;
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  width: number;
  height: number;
  /** one scene unit is one CSS pixel at z = 0, y goes up, (0, 0) is the top left corner */
  size: (width: number, height: number) => void;
  /** runs while `step` returns true and the canvas is on screen */
  run: (step: (dt: number) => boolean) => void;
  nudge: () => void;
  dispose: () => void;
}

const FAR = 1500;

export function makeStage(host: HTMLElement, className: string, onLost: () => void): Stage {
  const canvas = document.createElement("canvas");
  canvas.className = className;
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearAlpha(0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 100, 6000);
  const sun = new DirectionalLight(0xfff1dd, 2.3);
  sun.position.set(-0.5, 0.8, 0.9);
  scene.add(new AmbientLight(0xffe3cf, 1.5), sun);
  let step: ((dt: number) => boolean) | null = null;
  let seen = true;
  let slow = 0;
  const loop = (dt: number) => {
    if (!step || !seen) return false;
    // a device that cannot keep up gets the 2D drawings back
    slow = dt >= 1 / 31 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 50) {
      queueMicrotask(onLost);
      return false;
    }
    const more = step(dt);
    renderer.render(scene, camera);
    return more;
  };
  const stage: Stage = {
    canvas, scene, camera, renderer, width: 0, height: 0,
    size(width, height) {
      stage.width = width;
      stage.height = height;
      renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < NARROW ? 1.5 : 2));
      renderer.setSize(width, height);
      camera.fov = (2 * Math.atan(height / 2 / FAR) * 180) / Math.PI;
      camera.aspect = width / height;
      camera.position.set(width / 2, -height / 2, FAR);
      camera.updateProjectionMatrix();
    },
    run(s) {
      step = s;
      wake(loop);
    },
    nudge: () => wake(loop),
    dispose() {
      step = null;
      rest(loop);
      io.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      clear(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    slow = 0;
    if (seen) wake(loop);
  }, { rootMargin: "60px" });
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);
  host.prepend(canvas);
  io.observe(canvas);
  return stage;
}

/** Frees every geometry, material and texture under `root`. */
export function clear(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as Material[]) {
      const uniforms = (m as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
      for (const v of [...Object.values(m), ...Object.values(uniforms ?? {}).map((u) => u.value)]) if ((v as Texture | null)?.isTexture) (v as Texture).dispose();
      m.dispose();
    }
  });
  root.clear();
}

/** A painted canvas as a texture. Colours stay as painted: the piece shaders work in sRGB, like the page. */
export function paintedTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(canvas);
  t.premultiplyAlpha = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  return t;
}
