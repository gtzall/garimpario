// The piece in your hand: one garment on its hanger, or one object, that turns
// when it is dragged, with the thickness of relief.ts.
import { BackSide, BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4, type Group } from "three";
import { clamp, spring, still, type Spring } from "@/lib/clock";
import { paintPiece } from "./art";
import { sew } from "./garment";
import { LATHE_FRAG, LATHE_VERT, VESSELS, bleed, seenFrom, turnVessel } from "./lathe";
import { REACH, heights, type Relief } from "./relief";
import { HOOK_DROP, hookMesh, makeStage, paintedTexture } from "./stage";

const VERT = /* glsl */ `
uniform float turn;
uniform float lag;
uniform float bend;
uniform float pitch;
uniform float swing;
uniform float high;
varying vec2 vUv;
varying vec3 vN;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  vUv = uv;
  vec3 p = position;
  float down = clamp(-p.y / high, 0.0, 1.2);
  float a = turn - lag * down * down;
  p.xz = rot(a) * p.xz;
  vec3 n = normal;
  n.xz = rot(a) * n.xz;
  p.x += bend * down * down;
  p.yz = rot(pitch) * p.yz;
  n.yz = rot(pitch) * n.yz;
  p.xy = rot(swing) * p.xy;
  vN = n;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform float lights;
uniform float volume;
uniform float fuzz;
uniform float shade;
varying vec2 vUv;
varying vec3 vN;
void main() {
  vec4 tex = texture2D(map, vUv);
  if (tex.a < 0.01) discard;
  vec3 n = normalize(vN);
  const vec3 L = vec3(-0.43, 0.5, 0.75);
  float light = clamp(1.0 + (dot(n, L) / 0.75 - 1.0) * volume, 0.38, 1.3);
  float shine = pow(max(0.0, dot(n, normalize(L + vec3(0.0, 0.0, 1.0)))), 30.0) * 0.1 * volume;
  // cloth catches light where it turns away, which also keeps it off a page of its own colour
  float turned = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.6) * fuzz;
  gl_FragColor = vec4((tex.rgb * light + (shine + vec3(0.62, 0.74, 0.8) * turned) * tex.a) * shade * mix(0.8, 1.0, lights), tex.a);
}`;

// The white die-cut edge belongs to the flat picture: it goes as soon as the piece turns.
const OUTLINE = /* glsl */ `
uniform sampler2D map;
uniform float turn;
uniform float lights;
uniform vec3 stay;
uniform float pitch;
varying vec2 vUv;
void main() {
  // a vessel that is tipped no longer lies on its picture either
  float tipped = stay.z * smoothstep(0.004, 0.03, abs(pitch));
  gl_FragColor = texture2D(map, vUv) * smoothstep(stay.x, stay.y, cos(turn)) * (1.0 - tipped) * vec4(vec3(mix(0.8, 1.0, lights)), 1.0);
}`;

const SHADOW = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
void main() {
  float a = texture2D(map, vUv, 4.0).a * 0.5 + texture2D(map, vUv, 5.2).a * 0.5;
  vec2 rim = smoothstep(vec2(0.0), vec2(0.07), vUv) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - vUv);
  a *= rim.x * rim.y * 0.36;
  gl_FragColor = vec4(vec3(0.1, 0.03, 0.08) * a, a);
}`;

export interface HandOptions {
  /** positioned box the piece is fitted into, the same way its drawing is */
  host: HTMLElement;
  images: string[];
  relief: Relief;
  /** printed on the label sewn inside the collar */
  size: string | null;
  /** points to follow, in 0..1 of the cutout; reported in px of the host with how much they face the visitor (1 is full front) */
  points: [number, number][];
  onPoints: (at: { x: number; y: number; facing: number }[]) => void;
  onTurn: (degrees: number) => void;
  onLost: () => void;
}

export interface Hand {
  /** turns it by this many degrees, or back to the front with null */
  turn: (degrees: number | null) => void;
  dispose: () => void;
}

const MARGIN = 0.22;

/** The label inside the collar: size and how to wash it without harm. */
function sewLabel(canvas: HTMLCanvasElement, k: number, size: string) {
  const g = canvas.getContext("2d")!;
  g.save();
  g.resetTransform();
  g.scale(k, k);
  g.translate(132, 62);
  // painted the other way round, because it is read from behind
  g.scale(-1, 1);
  g.rotate(0.02);
  g.fillStyle = "#f6fafc";
  g.fillRect(-24, 0, 48, 37);
  g.strokeStyle = "#b3261a";
  g.lineWidth = 1;
  g.setLineDash([2.6, 2]);
  g.strokeRect(-21.5, 2.500, 43, 32);
  g.setLineDash([]);
  g.fillStyle = "#260a1c";
  g.textAlign = "center";
  g.font = `${size.length > 3 ? 9 : 15}px Caprasimo, Georgia, serif`;
  g.fillText(size, 0, 17);
  g.strokeStyle = "#260a1c";
  g.lineWidth = 1.1;
  g.lineJoin = "round";
  // wash by hand; no bleach
  g.stroke(new Path2D("M-15 22l1.600 8h9.400l1.600 -8M-15 24.500q2.500 1.600 6.200 0t6.200 0M-9 25v-4"));
  g.stroke(new Path2D("M9 21.500l5 8.800h-10ZM4.500 22l9.500 8.500M13.500 22l-9.500 8.500"));
  g.restore();
}

export async function mountHand(o: HandOptions): Promise<Hand> {
  const box = o.host.getBoundingClientRect();
  const stage = makeStage(o.host, "pointer-events-none absolute block max-w-none", () => o.onLost());
  const cloth = o.relief === "cloth";
  const px = Math.min(1100, Math.max(box.width, 320) * Math.min(devicePixelRatio, 2));
  const [front, plain, back] = await Promise.all([
    paintPiece(o.images, px, { edge: true }),
    paintPiece(o.images, 96, { edge: false }),
    cloth ? paintPiece(o.images, px * 0.8, { bleed: true, back: true }) : null,
  ]);
  const skin = cloth ? await paintPiece(o.images, px, { bleed: true }) : null;
  const bare = o.relief === "lathe" ? await paintPiece(o.images, px, { edge: false }) : null;
  if (!front || !plain) {
    stage.dispose();
    throw new Error("nothing to show");
  }
  const [, , bw, bh] = front.box;

  // ---------- the relief ----------
  const cols = 96;
  const rows = Math.max(2, Math.round((96 * bh) / bw));
  const alpha = plain.canvas.getContext("2d")!.getImageData(0, 0, plain.canvas.width, plain.canvas.height);
  const solid = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const sx = Math.min(alpha.width - 1, Math.round((x / (cols - 1)) * alpha.width));
      const sy = Math.min(alpha.height - 1, Math.round((y / (rows - 1)) * alpha.height));
      solid[y * cols + x] = alpha.data[(sy * alpha.width + sx) * 4 + 3] > 120 ? 1 : 0;
    }
  const z = heights(solid, cols, rows, o.relief);

  // drawing units, hanging from the hook (garments) or held by the middle (objects)
  const pivot = cloth ? [133, HOOK_DROP] : [bw / 2, bh / 2];
  const side = (dir: 1 | -1) => {
    const geometry = new BufferGeometry();
    const pos = new Float32Array(cols * rows * 3);
    const nor = new Float32Array(cols * rows * 3);
    const uv = new Float32Array(cols * rows * 2);
    const index: number[] = [];
    const cell = bw / (cols - 1);
    const depth = dir === 1 || cloth ? 1 : 0.35;
    const h = (x: number, y: number) => z[clamp(y, 0, rows - 1) * cols + clamp(x, 0, cols - 1)] * depth;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        pos.set([(x / (cols - 1)) * bw - pivot[0], pivot[1] - (y / (rows - 1)) * bh, h(x, y) * cell * dir], i * 3);
        const gx = (h(x + 1, y) - h(x - 1, y)) / 2;
        const gy = (h(x, y + 1) - h(x, y - 1)) / 2;
        const len = Math.hypot(gx, gy, 1);
        nor.set([-gx / len, gy / len, dir / len], i * 3);
        uv.set([x / (cols - 1), 1 - y / (rows - 1)], i * 2);
        if (x + 1 < cols && y + 1 < rows) index.push(...(dir === 1 ? [i, i + cols, i + 1, i + 1, i + cols, i + cols + 1] : [i, i + 1, i + cols, i + 1, i + cols + 1, i + cols]));
      }
    geometry.setAttribute("position", new BufferAttribute(pos, 3));
    geometry.setAttribute("normal", new BufferAttribute(nor, 3));
    geometry.setAttribute("uv", new BufferAttribute(uv, 2));
    geometry.setIndex(index);
    return geometry;
  };
  if (back && o.size) sewLabel(back.canvas, back.canvas.width / bw, o.size);
  const vessel = o.relief === "lathe" ? VESSELS[o.images[0].match(/([a-z-]+)\.jpg$/)?.[1] ?? ""] : undefined;
  if (!cloth) {
    // nobody photographed the other side, and it says so
    const c = document.createElement("canvas");
    Object.assign(c, { width: 512, height: Math.round((512 * bh) / bw) });
    const g = c.getContext("2d")!;
    g.drawImage(front.canvas, 0, 0, c.width, c.height);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#dfe9ee";
    g.fillRect(0, 0, c.width, c.height);
    plain.canvas = c;
  }
  const garment = cloth && front.cut?.kind === "cloth" ? sew(front.cut, [pivot[0] + front.box[0], pivot[1] + front.box[1]]) : null;
  const flat = (): BufferGeometry => new PlaneGeometry(bw, bh).translate(bw / 2 - pivot[0], pivot[1] - bh / 2, 0);
  const U = { turn: { value: 0 }, lag: { value: 0 }, bend: { value: 0 }, pitch: { value: 0 }, swing: { value: 0 }, high: { value: bh }, lights: stage.lights, shade: { value: 1 }, fuzz: { value: cloth ? 0.5 : 0 }, volume: { value: cloth ? 0.75 : o.relief === "slab" ? 0.3 : 0.6 }, stay: { value: cloth ? new Vector3(0.8, 0.985, 0) : new Vector3(0.992, 0.9995, 1) } };
  const base = { vertexShader: VERT, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false };
  const frontMap = paintedTexture(front.canvas);
  // the uniforms in U are the same objects in all three, so one write moves them together
  const faces: Mesh<BufferGeometry, ShaderMaterial>[] = [new Mesh(flat(), new ShaderMaterial({ ...base, fragmentShader: SHADOW, side: 2, uniforms: { ...U, map: { value: frontMap } } }))];
  const backMap = { value: paintedTexture((back ?? plain).canvas) };
  const sleeves: { side: number; meshes: Mesh[] }[] = [];
  if (garment && skin) {
    const skinMap = { value: paintedTexture(skin.canvas) };
    const inside = { ...U, shade: { value: 0.42 }, fuzz: { value: 0 } };
    faces.push(new Mesh(flat(), new ShaderMaterial({ ...base, fragmentShader: OUTLINE, uniforms: { ...U, map: { value: frontMap } } })));
    for (const p of garment.parts) {
      // every part is a convex tube: far wall from the inside first, then what faces the visitor
      const meshes = [
        new Mesh(p.back, new ShaderMaterial({ ...base, fragmentShader: FRAG, side: BackSide, uniforms: { ...inside, map: backMap } })),
        new Mesh(p.front, new ShaderMaterial({ ...base, fragmentShader: FRAG, side: BackSide, uniforms: { ...inside, map: skinMap } })),
        new Mesh(p.back, new ShaderMaterial({ ...base, fragmentShader: FRAG, uniforms: { ...U, map: backMap } })),
        new Mesh(p.front, new ShaderMaterial({ ...base, fragmentShader: FRAG, uniforms: { ...U, map: skinMap } })),
      ];
      faces.push(...meshes);
      if (p.side) sleeves.push({ side: p.side, meshes });
    }
  } else if (vessel) {
    const [fx, fy] = front.box;
    const { sin, cos, high } = seenFrom(vessel);
    const half = (y: number) => {
      const row = clamp(Math.round(((y - fy) / bh) * (rows - 1)), 0, rows - 1) * cols;
      const line = solid.subarray(row, row + cols);
      const axis = ((vessel.rim.x - fx) / bw) * (cols - 1);
      // the nearer side, so the wall never stands outside its photo
      return line.includes(1) ? Math.min(axis - line.indexOf(1), line.lastIndexOf(1) - axis) * (bw / (cols - 1)) : null;
    };
    const parts = turnVessel(vessel, half);
    const glaze = {
      ...U, map: { value: paintedTexture(bleed(bare!.canvas)) },
      rim: { value: new Vector4(vessel.rim.x, vessel.rim.y, vessel.rim.rx, vessel.rim.ry) }, tilt: { value: new Vector2(sin, cos) }, frame: { value: new Vector4(fx, fy, bw, bh) },
      middle: { value: new Vector2(vessel.rim.x - fx - pivot[0], pivot[1] - (vessel.rim.y - fy + (high / 2) * cos)) },
    };
    const part = (g: BufferGeometry, within: number) => new Mesh(g, new ShaderMaterial({ ...base, vertexShader: LATHE_VERT, fragmentShader: LATHE_FRAG, uniforms: { ...glaze, within: { value: within } } }));
    faces.push(new Mesh(flat(), new ShaderMaterial({ ...base, fragmentShader: OUTLINE, uniforms: { ...U, map: { value: frontMap } } })), part(parts.inside, 1), part(parts.lip, 0), part(parts.outside, 0));
  } else
    faces.push(
      new Mesh(side(-1), new ShaderMaterial({ ...base, fragmentShader: FRAG, uniforms: { ...U, map: backMap } })),
      new Mesh(side(1), new ShaderMaterial({ ...base, fragmentShader: FRAG, uniforms: { ...U, map: { value: frontMap } } })),
    );
  /** Nothing writes depth, so the parts are painted from far to near. */
  const sort = () => {
    const s = Math.sin(turn.x);
    for (const p of sleeves) p.meshes.forEach((m, i) => (m.renderOrder = (Math.abs(s) > 0.3 && p.side * s > 0 ? 300 : 20) + (p.side * s > 0 ? 10 : 0) + i));
  };
  faces.forEach((m, i) => {
    // two sleeves at most: the body, sewn last, stays in between
    m.renderOrder = i === 0 ? 0 : i === 1 && garment ? 1 : 100 + i;
    m.frustumCulled = false;
    stage.scene.add(m);
  });
  let hook: Group | null = null;
  if (cloth) {
    hook = hookMesh(1);
    hook.children[0].renderOrder = 2;
    stage.scene.add(hook);
  }

  // ---------- fitting ----------
  let scale = 1;
  let cx = 0;
  let cy = 0;
  let pad = 0;
  const fit = () => {
    const w = o.host.clientWidth;
    const h = o.host.clientHeight;
    if (!w || !h) return;
    pad = Math.round(Math.max(w, h) * MARGIN);
    stage.size(w + pad * 2, h + pad * 2);
    stage.canvas.style.left = stage.canvas.style.top = `${-pad}px`;
    scale = Math.min(w / bw, h / bh);
    cx = pad + (w - bw * scale) / 2 + pivot[0] * scale;
    cy = pad + (h - bh * scale) / 2 + pivot[1] * scale;
    faces.forEach((m, i) => {
      m.scale.setScalar(scale);
      m.position.set(cx + (i ? 0 : 7 * scale ** 0.5), -cy - (i ? 0 : 20 * scale ** 0.5), i ? 0 : -60);
    });
    hook?.scale.setScalar(scale);
    hook?.position.set(cx, -cy, 0);
    stage.nudge();
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(o.host);

  // ---------- turning it ----------
  const LIMIT = o.relief === "cloth" ? Infinity : REACH[o.relief];
  const turn: Spring = { x: cloth ? -0.5 : -0.6 * LIMIT, v: 0 };
  const lag: Spring = { x: 0, v: 0 };
  const swing: Spring = { x: 0, v: cloth ? 0.9 : 0 };
  const bend: Spring = { x: 0, v: 0 };
  const pitch: Spring = { x: 0, v: 0 };
  // how much it follows a pointer that only passes by
  const lean = Math.min(0.5, LIMIT * 0.6);
  let goal = 0;
  let held: { x: number; y: number; from: number; touch: boolean } | null = null;
  let free = false;
  let aimX = 0;
  let aimY = 0;
  let told = NaN;

  const down = (e: PointerEvent) => {
    if (e.button || (e.target as Element).closest("button,a")) return;
    held = { x: e.clientX, y: e.clientY, from: turn.x, touch: e.pointerType === "touch" };
    o.host.setPointerCapture(e.pointerId);
    stage.nudge();
  };
  const move = (e: PointerEvent) => {
    const r = o.host.getBoundingClientRect();
    aimX = clamp((e.clientX - r.left - r.width / 2) / innerWidth, -0.5, 0.5);
    aimY = clamp((e.clientY - r.top - r.height / 2) / innerHeight, -0.5, 0.5);
    if (held) {
      let to = held.from + (e.clientX - held.x) / (r.width * 0.3);
      // an object resists near the side nobody photographed
      if (!cloth && Math.abs(to) > LIMIT) to = Math.sign(to) * (LIMIT + Math.tanh((Math.abs(to) - LIMIT) * 0.8) * LIMIT * 0.2);
      goal = to;
    }
    stage.nudge();
  };
  const up = (e: PointerEvent) => {
    if (!held) return;
    const tap = e.type === "pointerup" && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6;
    held = null;
    // a tap shows the other side of a garment, or an object from the side and back
    if (tap) goal = cloth ? (Math.round(turn.x / Math.PI) + 1) * Math.PI : Math.abs(goal) > 0.1 ? 0 : LIMIT * 0.85;
    else if (cloth) free = true;
    else goal = 0;
    stage.nudge();
  };
  let lastY = scrollY;
  const scroll = () => {
    swing.v += clamp((scrollY - lastY) * 0.004, -0.4, 0.4);
    lag.v += clamp((scrollY - lastY) * 0.01, -1, 1);
    lastY = scrollY;
    stage.nudge();
  };
  o.host.addEventListener("pointerdown", down);
  o.host.addEventListener("pointerup", up);
  o.host.addEventListener("pointercancel", up);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("scroll", scroll, { passive: true });

  stage.run((dt) => {
    const speed = turn.v;
    if (free) {
      // let go: it spins on, slows down and stops at the nearest side
      turn.v *= Math.exp(-1.9 * dt);
      turn.x += turn.v * dt;
      if (Math.abs(turn.v) < 2.2) {
        free = false;
        goal = Math.round((turn.x + turn.v * 0.35) / Math.PI) * Math.PI;
      }
    } else spring(turn, goal + (held ? 0 : aimX * lean), held ? 260 : 30, held ? 30 : 6.5, dt);
    const push = (turn.v - speed) / dt;
    if (cloth) {
      spring(lag, clamp(turn.v * 0.16, -0.9, 0.9), 70, 7, dt);
      swing.v += clamp(push * 0.0012, -0.06, 0.06);
      spring(swing, held ? clamp(turn.v * -0.02, -0.12, 0.12) : 0, 26, 1.9, dt);
      spring(bend, -swing.v * 26, 60, 6, dt);
    } else spring(swing, clamp(turn.v * -0.02, -0.08, 0.08), 60, 8, dt);
    spring(pitch, aimY * (held ? 0.6 : 0.22), 40, 8, dt);
    U.turn.value = turn.x;
    sort();
    U.lag.value = lag.x;
    U.swing.value = swing.x;
    U.bend.value = bend.x;
    U.pitch.value = pitch.x;
    hook?.rotation.set(0, -turn.x, swing.x);

    const degrees = Math.round((turn.x * 180) / Math.PI / 10) * 10;
    if (degrees !== told) o.onTurn((told = degrees));
    if (o.points.length)
      o.onPoints(
        o.points.map(([u, v]) => {
          // the vertex shader again, for a handful of points
          const gx = Math.round(u * (cols - 1));
          const gy = Math.round(v * (rows - 1));
          let x = u * bw - pivot[0];
          let y = pivot[1] - v * bh;
          let d = garment ? garment.depth(u * bw + front.box[0], v * bh + front.box[1]) : z[gy * cols + gx] * (bw / (cols - 1));
          const below = clamp(-y / bh, 0, 1.2);
          const a = turn.x - lag.x * below * below;
          [x, d] = [x * Math.cos(a) - d * Math.sin(a), x * Math.sin(a) + d * Math.cos(a)];
          x += bend.x * below * below;
          [y, d] = [y * Math.cos(pitch.x) - d * Math.sin(pitch.x), y * Math.sin(pitch.x) + d * Math.cos(pitch.x)];
          [x, y] = [x * Math.cos(swing.x) - y * Math.sin(swing.x), x * Math.sin(swing.x) + y * Math.cos(swing.x)];
          const k = 1500 / (1500 - d * scale);
          const X = cx + x * scale;
          const Y = cy - y * scale;
          return { x: stage.width / 2 + (X - stage.width / 2) * k - pad, y: stage.height / 2 + (Y - stage.height / 2) * k - pad, facing: Math.cos(a) };
        }),
      );
    const aim = goal + aimX * lean;
    return Boolean(held) || free || !still(turn, aim, 0.002, 0.01) || !still(swing, 0, 0.001, 0.005) || !still(lag, 0, 0.003, 0.02) || !still(pitch, aimY * 0.22, 0.002, 0.01);
  });

  await stage.warm();
  return {
    turn(degrees) {
      free = false;
      const to = degrees === null ? 0 : goal + (degrees * Math.PI) / 180;
      goal = cloth ? to : clamp(to, -LIMIT, LIMIT);
      stage.nudge();
    },
    dispose() {
      ro.disconnect();
      o.host.removeEventListener("pointerdown", down);
      o.host.removeEventListener("pointerup", up);
      o.host.removeEventListener("pointercancel", up);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
      stage.dispose();
    },
  };
}
