// The hero rail: cloth garments on sliding hangers, drawn exactly over their
// links. The links and prices stay HTML and follow the cloth.
import { BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, RepeatWrapping, ShaderMaterial, SRGBColorSpace, TubeGeometry, Vector3 } from "three";
import { clamp } from "@/lib/clock";
import { paintPiece } from "./art";
import { COLS, ROWS, brush, newCloth, newHanger, pushApart, stepCloth, stepHanger, type Cloth, type Hanger } from "./cloth";
import { clear, makeStage, paintedTexture } from "./stage";

const VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
void main() {
  vUv = uv;
  vN = normalMatrix * normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The drawing is lit relative to how it looks flat, so a garment at rest has
// the colours of its 2D cutout and only folds and turns change the light.
const CLOTH = /* glsl */ `
uniform sampler2D map;
uniform float seed;
uniform float stir;
uniform float lights;
varying vec2 vUv;
varying vec3 vN;
void main() {
  vec4 tex = texture2D(map, vUv);
  if (tex.a < 0.01) discard;
  float down = smoothstep(0.82, 0.05, vUv.y);
  float a = vUv.x * 21.0 + seed + sin(vUv.y * 5.0 + seed) * 0.9;
  float b = vUv.x * 43.0 - seed * 2.0 + vUv.y * 3.0;
  float fold = (cos(a) * 0.3 + cos(b) * 0.13) * down * (0.65 + stir);
  vec3 n = normalize(normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0) + vec3(fold, 0.0, 0.0));
  const vec3 L = vec3(-0.43, 0.5, 0.75);
  float light = clamp(0.42 + 0.58 * dot(n, L) / 0.75, 0.42, 1.28);
  float sheen = pow(max(0.0, dot(n, normalize(L + vec3(0.0, 0.0, 1.0)))), 24.0) * 0.07 * down;
  vec3 c = tex.rgb * light + sheen * tex.a;
  if (!gl_FrontFacing) c *= 0.6;
  gl_FragColor = vec4(c * mix(0.45, 1.0, lights), tex.a);
}`;

const SHADOW = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
void main() {
  float a = texture2D(map, vUv, 3.2).a * 0.6 + texture2D(map, vUv, 4.6).a * 0.4;
  vec2 rim = smoothstep(vec2(0.0), vec2(0.09, 0.05), vUv) * smoothstep(vec2(0.0), vec2(0.09, 0.05), 1.0 - vUv);
  a *= rim.x * rim.y;
  gl_FragColor = vec4(vec3(0.149, 0.039, 0.11) * a * 0.34, a * 0.34);
}`;

interface Garment {
  li: HTMLElement;
  link: HTMLElement | null;
  tag: HTMLElement | null;
  hanger: Hanger;
  home: number;
  /** where a visitor left it */
  kept: number;
  width: number;
  cloth: Cloth | null;
  mesh: Mesh<BufferGeometry, ShaderMaterial> | null;
  shadow: Mesh<BufferGeometry, ShaderMaterial> | null;
  hook: Group | null;
  stir: number;
}

export interface RailOptions {
  /** positioned element the canvas goes into */
  host: HTMLElement;
  bar: HTMLElement;
  list: HTMLElement;
  /** pictures of each garment, in the order of the list items; items without pictures only slide and swing */
  pieces: (string[] | null)[];
  /** a hem passed at this height with this speed, in px of the host */
  onHem: (left: number, right: number, bottom: number, speed: number) => void;
  onLost: () => void;
}

function clothGeometry(c: Cloth): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(c.pos.length), 3).setUsage(DynamicDrawUsage));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(c.pos.length), 3).setUsage(DynamicDrawUsage));
  const uv = new Float32Array(COLS * ROWS * 2);
  const index: number[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let k = 0; k < COLS; k++) {
      const i = r * COLS + k;
      uv[i * 2] = k / (COLS - 1);
      uv[i * 2 + 1] = 1 - r / (ROWS - 1);
      if (k + 1 < COLS && r + 1 < ROWS) index.push(i, i + COLS, i + 1, i + 1, i + COLS, i + COLS + 1);
    }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Copies the cloth into the mesh (y goes up there) and finds its normals from the neighbours on the grid. */
function writeMesh(c: Cloth, g: BufferGeometry) {
  const p = g.getAttribute("position") as BufferAttribute;
  const n = g.getAttribute("normal") as BufferAttribute;
  const a = p.array as Float32Array;
  const m = n.array as Float32Array;
  for (let i = 0; i < a.length; i += 3) {
    a[i] = c.pos[i];
    a[i + 1] = -c.pos[i + 1];
    a[i + 2] = c.pos[i + 2];
  }
  for (let r = 0; r < ROWS; r++)
    for (let k = 0; k < COLS; k++) {
      const i = (r * COLS + k) * 3;
      const l = (r * COLS + Math.max(0, k - 1)) * 3;
      const t = (r * COLS + Math.min(COLS - 1, k + 1)) * 3;
      const u = (Math.max(0, r - 1) * COLS + k) * 3;
      const d = (Math.min(ROWS - 1, r + 1) * COLS + k) * 3;
      const ax = a[t] - a[l], ay = a[t + 1] - a[l + 1], az = a[t + 2] - a[l + 2];
      const bx = a[u] - a[d], by = a[u + 1] - a[d + 1], bz = a[u + 2] - a[d + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const len = Math.hypot(x, y, z) || 1;
      m[i] = x / len;
      m[i + 1] = y / len;
      m[i + 2] = z / len;
    }
  p.needsUpdate = n.needsUpdate = true;
}

/** Dark lacquer, rubbed down to the metal where hooks slide. */
function wornLacquer() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#35101f";
  g.fillRect(0, 0, 1024, 64);
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 240; i++) {
    const w = 8 + rand() * 90;
    g.globalAlpha = 0.05 + rand() * 0.2;
    g.fillStyle = rand() > 0.35 ? "#b98a78" : "#16040d";
    g.fillRect(rand() * 1024, 6 + rand() * 18, w, 0.6 + rand() * 1.4);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.repeat.set(1, 1);
  return t;
}

// the hook of the drawing, as points of the 264x348 block measured from its top
const HOOK_LINE = [[111, -19], [111.600, -25], [115, -29.500], [121, -30.800], [127, -29], [130.600, -24.500], [130.600, -18], [126.500, -11.500], [121.500, -6], [120, 0], [120, 18]];
const TOP = -31;

export async function mountRail(o: RailOptions): Promise<() => void> {
  const stage = makeStage(o.host, "pointer-events-none absolute left-0 z-10 block", () => o.onLost());
  let gone = false;
  const off: (() => void)[] = [];
  const dispose = () => {
    gone = true;
    for (const f of off) f();
    for (const g of garments) {
      g.link?.style.removeProperty("transform");
      g.tag?.style.removeProperty("transform");
    }
    stage.dispose();
  };
  let garments: Garment[] = [];
  let top = 0;
  let scrollLeft = o.list.scrollLeft;

  const build = async () => {
    const host = o.host.getBoundingClientRect();
    const bar = o.bar.getBoundingClientRect();
    const items = [...o.list.children] as HTMLElement[];
    const width = items[0]?.offsetWidth ?? 0;
    if (!width) return;
    const high = (width * 348) / 264;
    const list = o.list.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 2);
    const arts = await Promise.all(o.pieces.map((p) => (p ? paintPiece(p, width * dpr * 1.1, { edge: true }) : null)));
    if (gone) return;
    clear(stage.scene.children[2] ?? new Group());
    top = bar.top - host.top - 24;
    stage.canvas.style.top = `${top}px`;
    stage.size(host.width, list.top - host.top - top + high * 1.24);
    const world = new Group();
    if (stage.scene.children[2]) stage.scene.remove(stage.scene.children[2]);
    stage.scene.add(world);

    const radius = bar.height / 2;
    const rail = new Mesh(new CylinderGeometry(radius, radius, host.width + 80, 20, 1), new MeshStandardMaterial({ map: wornLacquer(), roughness: 0.34, metalness: 0.35 }));
    const map = rail.material.map!;
    map.rotation = Math.PI / 2;
    rail.rotation.z = Math.PI / 2;
    rail.position.set(host.width / 2, -(bar.top - host.top - top + radius), -radius);
    rail.renderOrder = 1;
    world.add(rail);

    const k = width / 264;
    garments = items.map((li, i) => {
      const old = garments[i];
      const art = arts[i];
      const g: Garment = {
        li, link: li.querySelector("[data-slide]"), tag: li.querySelector("[data-tag]"),
        hanger: old?.hanger ?? { ...newHanger(), vSwing: i % 2 ? 0.9 : -1.1, vTwist: i % 2 ? -0.8 : 1 },
        home: 0, kept: old?.kept ?? 0, width, cloth: null, mesh: null, shadow: null, hook: null, stir: 0,
      };
      if (!art) return g;
      const jeans = art.cut?.kind === "cloth" && art.cut.cut === "jeans";
      // how far down the hanger holds it: the slope of the shoulders, or a straight waistband
      const held = (u: number) => (jeans ? 0.2 : 0.17 + Math.max(0, Math.abs(u - 0.5) - 0.06) * 0.36 + (Math.abs(u - 0.5) > 0.27 ? -9 : 0));
      g.cloth = newCloth(width, high, 133 / 264, (TOP + 38) / 348, held);
      const tex = paintedTexture(art.canvas);
      const base = { vertexShader: VERT, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: 2 as const };
      const geometry = clothGeometry(g.cloth);
      g.mesh = new Mesh(geometry, new ShaderMaterial({ ...base, fragmentShader: CLOTH, uniforms: { map: { value: tex }, seed: { value: i * 2.1 }, stir: { value: 0 }, lights: { value: 1 } } }));
      g.shadow = new Mesh(geometry, new ShaderMaterial({ ...base, fragmentShader: SHADOW, uniforms: { map: { value: tex } } }));
      const points = HOOK_LINE.map(([x, y]) => new Vector3((x - 121) * k, -(y - TOP) * k, 0));
      const tube = new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 40, 2.3 * k, 8), new MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.25, metalness: 0.2, depthTest: false, transparent: true }));
      g.hook = new Group().add(tube);
      g.hook.rotation.order = "ZYX";
      g.shadow.renderOrder = 10 + i * 3;
      tube.renderOrder = 11 + i * 3;
      g.mesh.renderOrder = 12 + i * 3;
      g.mesh.frustumCulled = g.shadow.frustumCulled = false;
      world.add(g.shadow, g.hook, g.mesh);
      return g;
    });
    measure();
  };

  const hookY = () => ((TOP + 38) * (garments[0]?.width ?? 0)) / 264;
  let listLeft = 0;
  let listTop = 0;
  const measure = () => {
    const host = o.host.getBoundingClientRect();
    const r = o.list.getBoundingClientRect();
    listLeft = r.left - host.left;
    listTop = r.top - host.top - top;
    for (const g of garments) g.home = g.li.offsetLeft + g.li.offsetWidth / 2;
    stage.nudge();
  };

  // ---------- what moves them ----------
  const hand = { client: 0, x: 0, y: 0, vx: 0, vy: 0, force: 0, t: 0 };
  let dragged: { g: Garment; from: number; grab: number } | null = null;
  let pageSpeed = 0;
  let lastY = scrollY;

  const move = (e: PointerEvent) => {
    const r = stage.canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const dt = Math.max(0.004, (e.timeStamp - hand.t) / 1000);
    if (dt < 0.12) {
      hand.vx = clamp((x - hand.x) / dt, -5000, 5000);
      hand.vy = clamp((y - hand.y) / dt, -5000, 5000);
      if (y > 0 && y < r.height) hand.force = Math.min(1, hand.force + Math.hypot(hand.vx, hand.vy) / 2600);
    }
    Object.assign(hand, { client: e.clientX, x, y, t: e.timeStamp });
    if (y > -60 && y < r.height + 60) stage.nudge();
  };
  const scroll = () => {
    const dy = scrollY - lastY;
    lastY = scrollY;
    pageSpeed = clamp(pageSpeed + dy * 9, -2600, 2600);
    stage.nudge();
  };
  const listScroll = () => {
    const dx = o.list.scrollLeft - scrollLeft;
    scrollLeft = o.list.scrollLeft;
    for (const g of garments) {
      g.hanger.vSwing = clamp(g.hanger.vSwing + dx * 0.03, -5, 5);
      g.hanger.vTwist += dx * 0.012;
    }
    stage.nudge();
  };
  const which = (e: Event) => garments.find((g) => g.li.contains(e.target as Node));
  const down = (e: PointerEvent) => {
    const g = which(e);
    // on touch the finger scrolls the rail itself
    if (!g || e.button || e.pointerType === "touch") return;
    dragged = { g, from: e.clientX, grab: g.home + g.hanger.x - e.clientX };
  };
  let blockClick = false;
  const dragMove = (e: PointerEvent) => {
    if (!dragged) return;
    if (!blockClick && Math.abs(e.clientX - dragged.from) > 6) {
      blockClick = true;
      o.list.style.cursor = "grabbing";
    }
    stage.nudge();
  };
  const up = () => {
    if (!dragged) return;
    dragged.g.kept = NaN; // stays where it stops
    dragged = null;
    o.list.style.removeProperty("cursor");
    setTimeout(() => (blockClick = false), 0);
    stage.nudge();
  };
  const click = (e: MouseEvent) => {
    if (!blockClick) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const enter = (e: Event) => {
    const g = which(e);
    if (!g) return;
    g.hanger.vTwist += (hand.vx >= 0 ? 1 : -1) * 1.7;
    stage.nudge();
  };
  // the art of a piece that is being opened travels alone
  const opening = (e: Event) => {
    const g = which(e);
    if (g?.mesh && g.shadow && g.hook) g.mesh.visible = g.shadow.visible = g.hook.visible = false;
    stage.renderer.render(stage.scene, stage.camera);
  };
  const on = <K extends keyof GlobalEventHandlersEventMap>(el: EventTarget, name: K | string, f: (e: never) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(name, f as EventListener, opts);
    off.push(() => el.removeEventListener(name, f as EventListener, opts));
  };
  on(window, "pointermove", move, { passive: true });
  on(window, "pointermove", dragMove, { passive: true });
  on(window, "pointerup", up);
  on(window, "pointercancel", up);
  on(window, "scroll", scroll, { passive: true });
  on(o.list, "scroll", listScroll, { passive: true });
  on(o.list, "pointerdown", down);
  on(o.list, "click", click, { capture: true });
  on(o.list, "focusin", enter);
  on(o.list, "pointerover", (e: PointerEvent) => {
    const g = which(e);
    if (g && !g.li.contains(e.relatedTarget as Node)) enter(e);
  });
  on(o.list, "piece:open", opening);
  on(o.list, "dragstart", (e: Event) => e.preventDefault());

  // now and then a draft finds one of them
  const draft = setInterval(() => {
    if (document.hidden || !garments.length) return;
    const g = garments[Math.floor(Math.random() * garments.length)];
    g.hanger.vSwing += (Math.random() - 0.5) * 0.9;
    g.hanger.vTwist += (Math.random() - 0.5) * 1.6;
    stage.nudge();
  }, 4200);
  off.push(() => clearInterval(draft));

  await build();
  if (gone) return dispose;
  let lastWidth = o.host.clientWidth;
  let t: ReturnType<typeof setTimeout>;
  const ro = new ResizeObserver(() => {
    measure();
    if (Math.abs(o.host.clientWidth - lastWidth) < 2) return;
    clearTimeout(t);
    t = setTimeout(() => {
      lastWidth = o.host.clientWidth;
      void build();
    }, 180);
  });
  ro.observe(o.host);
  off.push(() => {
    clearTimeout(t);
    ro.disconnect();
  });

  const step = (dt: number) => {
    const wide = matchMedia("(min-width: 768px)").matches;
    const homes = garments.map((g) => g.home - scrollLeft);
    let busy = Boolean(dragged) || hand.force > 0.02 || Math.abs(pageSpeed) > 5;
    hand.force *= Math.exp(-3.2 * dt);
    hand.vx *= Math.exp(-9 * dt);
    hand.vy *= Math.exp(-9 * dt);
    for (const [i, g] of garments.entries()) {
      const h = g.hanger;
      const at = listLeft + homes[i] + h.x;
      let pull = 0;
      if (dragged?.g === g && blockClick) pull = clamp((hand.client + dragged.grab - g.home - h.x) * 260 - h.vx * 22, -30000, 30000);
      else if (wide && hand.y > 10 && hand.force > 0.05) {
        // a hand between the clothes parts them
        const d = at - hand.x;
        const near = 1 - Math.abs(d) / (g.width * 0.75);
        if (near > 0) pull = Math.sign(d || 1) * near * hand.force * 2300;
      }
      if (Number.isNaN(g.kept) && h.vx === 0 && dragged?.g !== g) g.kept = h.x;
      stepHanger(h, Number.isNaN(g.kept) ? h.x : g.kept, pull, g.width * 1.3, dt);
      if (pageSpeed) {
        h.vTwist += pageSpeed * (i % 2 ? 0.0038 : -0.0045) * dt;
        h.vSwing += pageSpeed * (i % 3 === 1 ? -0.0028 : 0.0024) * dt;
      }
    }
    if (wide) pushApart(garments.map((g) => g.hanger), homes, garments[0]?.width * 0.56, garments[0]?.width * 0.3 - listLeft, stage.width - listLeft - garments[0]?.width * 0.34);
    for (const [i, g] of garments.entries()) {
      const h = g.hanger;
      const x = listLeft + homes[i] + h.x;
      const y = listTop + hookY();
      if (Math.abs(h.vx) + Math.abs(h.vSwing) * 40 + Math.abs(h.vTwist) * 30 > 1.2 || Math.abs(h.swing) > 0.004) busy = true;
      if (g.link) g.link.style.transform = g.cloth ? `translate3d(${h.x.toFixed(2)}px,0,0)` : `translate3d(${h.x.toFixed(2)}px,0,0) rotate(${((-h.swing * 180) / Math.PI).toFixed(2)}deg)`;
      if (!g.cloth || !g.mesh || !g.shadow || !g.hook) continue;
      if (hand.force > 0.03 && !dragged) brush(g.cloth, hand.x - x, hand.y - y, hand.vx * dt * 9, hand.vy * dt * 9, g.width * 0.55);
      if (pageSpeed) for (let k = 1; k < g.cloth.vel.length; k += 3) g.cloth.vel[k] -= pageSpeed * dt * 0.8 * (1 - g.cloth.hold[(k - 1) / 3]);
      const speed = stepCloth(g.cloth, h, dt);
      if (speed > 3) busy = true;
      g.stir += (Math.min(0.9, speed / 900) - g.stir) * Math.min(1, dt * 5);
      g.mesh.material.uniforms.stir.value = g.stir;
      writeMesh(g.cloth, g.mesh.geometry);
      g.mesh.position.set(x, -y, i);
      g.shadow.position.set(x + 5, -y - 13, i - 20);
      g.hook.position.set(x, -y, 2);
      g.hook.rotation.set(0, -h.twist, h.swing);

      const anchor = ((ROWS - 2) * COLS + 6) * 3;
      const { pos, rest, vel } = g.cloth;
      if (g.tag) {
        const slope = Math.atan2(pos[anchor + 4] - pos[anchor - 2], pos[anchor + 3] - pos[anchor - 3]);
        g.tag.style.transform = `translate3d(${(pos[anchor] - rest[anchor]).toFixed(2)}px,${(pos[anchor + 1] - rest[anchor + 1]).toFixed(2)}px,0) rotate(${((slope * 180) / Math.PI).toFixed(2)}deg)`;
      }
      const hem = vel[anchor];
      if (Math.abs(hem) > 60) {
        const half = g.width * 0.34;
        o.onHem(x + pos[anchor] - half, x + pos[anchor] + half, top + y + pos[anchor + 1], hem);
      }
    }
    pageSpeed *= Math.exp(-7 * dt);
    if (Math.abs(pageSpeed) < 5) pageSpeed = 0;
    return busy;
  };
  stage.run(step);
  return dispose;
}
