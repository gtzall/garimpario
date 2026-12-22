// What every 3D moment shares: one way to make a canvas, size it and throw it away.
import { AmbientLight, CanvasTexture, CatmullRomCurve3, DirectionalLight, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, SRGBColorSpace, TubeGeometry, Vector3, WebGLRenderer, type Material, type Object3D, type Texture } from "three";
import { rest, wake } from "@/lib/clock";
import { isLit, onLights } from "@/lib/lights";

const NARROW = 768;

export interface Stage {
  canvas: HTMLCanvasElement;
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  width: number;
  height: number;
  /** shared by every material that follows the lamp of the shop: 1 lit, 0 dark */
  lights: { value: number };
  /** one scene unit is one CSS pixel at z = 0, y goes up, (0, 0) is the top left corner */
  size: (width: number, height: number) => void;
  /** runs while `step` returns true and the canvas is on screen */
  run: (step: (dt: number) => boolean) => void;
  nudge: () => void;
  /** prepares every shader without holding the page. Nothing is drawn before this is done: wait for it before hiding the 2D drawing */
  warm: () => Promise<void>;
  dispose: () => void;
}

const FAR = 1500;

export function makeStage(host: HTMLElement, className: string, onLost: () => void): Stage {
  const canvas = document.createElement("canvas");
  canvas.className = className;
  canvas.setAttribute("aria-hidden", "true");
  // not there until it has a size, or growing into it would count as a layout shift
  canvas.style.display = "none";
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.outputColorSpace = SRGBColorSpace;
  // asking for the errors makes the browser wait for the graphics card, once per shader
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.setClearAlpha(0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 100, 6000);
  const sun = new DirectionalLight(0xfff1dd, 2.3);
  sun.position.set(-0.5, 0.8, 0.9);
  const air = new AmbientLight(0xffe3cf, 1.5);
  scene.add(air, sun);
  const lights = { value: 1 };
  const follow = () => {
    lights.value = isLit() ? 1 : 0;
    sun.intensity = isLit() ? 2.3 : 1.5;
    air.intensity = isLit() ? 1.5 : 1.25;
  };
  follow();
  const forget = onLights(() => {
    follow();
    wake(loop);
  });
  let step: ((dt: number) => boolean) | null = null;
  let seen = true;
  let slow = 0;
  let warm = false;
  const loop = (dt: number) => {
    if (!warm || !step || !seen) return false;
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
    canvas, scene, camera, renderer, lights, width: 0, height: 0,
    size(width, height) {
      stage.width = width;
      stage.height = height;
      renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < NARROW ? 1.5 : 2));
      renderer.setSize(width, height);
      canvas.style.display = "";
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
    async warm() {
      await renderer.compileAsync(scene, camera);
      warm = true;
      // the first picture is there before the drawing under it goes, on screen or not
      step?.(1 / 60);
      renderer.render(scene, camera);
      wake(loop);
    },
    dispose() {
      step = null;
      forget();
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

// the hook of the drawing (lib/garments.ts), as points from where it touches the rail
const HOOK_LINE = [[-10, 12], [-9.4, 6], [-6, 1.5], [0, 0.2], [6, 2], [9.6, 6.5], [9.6, 13], [5.5, 19.5], [0.5, 25], [-1, 31], [-1, 49]];
/** how far below the top of the 264x348 block the hook starts */
export const HOOK_DROP = 7;

/** A wire hook that turns around its own top. k is px per drawing unit. */
export function hookMesh(k: number): Group {
  const curve = new CatmullRomCurve3(HOOK_LINE.map(([x, y]) => new Vector3(x * k, -y * k, 0)));
  const wire = new Mesh(new TubeGeometry(curve, 40, 2.3 * k, 8), new MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.25, metalness: 0.2, depthTest: false, transparent: true }));
  const hook = new Group().add(wire);
  hook.rotation.order = "ZYX";
  return hook;
}
