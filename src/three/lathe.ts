// A cup or a bowl as the round thing it is: a wall, a lip and an inside, seen
// from as high as the camera was. Turned around its own axis its outline does
// not change, so nothing stretches; only the glaze and the drawing travel.
import { BufferAttribute, BufferGeometry } from "three";
import { clamp } from "@/lib/clock";

/** Measured on the photo (mesa.jpg): the ellipse of the rim, and the one of the foot. */
export interface Vessel {
  rim: { x: number; y: number; rx: number; ry: number };
  foot: { y: number; rx: number };
}
export const VESSELS: Record<string, Vessel> = {
  "xicara-azul": { rim: { x: 1119, y: 177, rx: 87, ry: 38 }, foot: { y: 301, rx: 50 } },
  "tigela-creme": { rim: { x: 975, y: 10, rx: 137, ry: 55 }, foot: { y: 133, rx: 50 } },
};

const AROUND = 96;
const DOWN = 14;

/** Height of the vessel and the tilt it was photographed at. */
export function seenFrom(v: Vessel) {
  const sin = v.rim.ry / v.rim.rx;
  const cos = Math.sqrt(1 - sin * sin);
  return { sin, cos, high: (v.foot.y - v.rim.y) / cos };
}

/** Radius of the wall at k (0 rim, 1 foot), read from the outline when there is one. */
export function wall(v: Vessel, outline: (y: number) => number | null): number[] {
  return Array.from({ length: DOWN + 1 }, (_, i) => {
    const k = i / DOWN;
    const plain = v.rim.rx + (v.foot.rx - v.rim.rx) * k;
    const seen = k === 0 || k === 1 ? null : outline(v.rim.y + (v.foot.y - v.rim.y) * k);
    return seen === null ? plain : clamp(seen, v.foot.rx, v.rim.rx);
  });
}

/**
 * `ring` holds radius, angle and depth of each point: the shader finds from it
 * where that bit of glaze is on the photo. Positions are around the middle.
 */
function surface(profile: [radius: number, depth: number][], high: number, inward: boolean): BufferGeometry {
  const ring: number[] = [];
  const pos: number[] = [];
  const index: number[] = [];
  profile.forEach(([radius, depth], i) => {
    for (let j = 0; j <= AROUND; j++) {
      const t = (j / AROUND) * Math.PI * 2 - Math.PI;
      ring.push(radius, t, depth);
      pos.push(radius * Math.sin(t), high / 2 - depth, radius * Math.cos(t));
      if (i && j) {
        const d = i * (AROUND + 1) + j;
        const [a, b, c] = [d - AROUND - 2, d - AROUND - 1, d - 1];
        index.push(...(inward ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("ring", new BufferAttribute(new Float32Array(ring), 3));
  g.setIndex(index);
  return g;
}

/** From far to near: the inside, the lip, the wall. */
export function turnVessel(v: Vessel, outline: (y: number) => number | null): { inside: BufferGeometry; lip: BufferGeometry; outside: BufferGeometry } {
  const { high } = seenFrom(v);
  const radii = wall(v, outline);
  const inner = v.rim.rx * 0.94;
  const bowl = radii.slice(0, 11).map((r, i): [number, number] => [Math.max(2, (r / v.rim.rx) * inner * Math.cos((i / 10) ** 3 * Math.PI * 0.5)), (i / DOWN) * high * 0.6]);
  return {
    inside: surface(bowl, high, true),
    lip: surface([[inner, 0], [(inner + v.rim.rx) / 2, -1.5], [v.rim.rx, 0]], high, false),
    outside: surface(radii.map((r, i): [number, number] => [r, (i / DOWN) * high]), high, false),
  };
}

/** Lets the colour at the edge of a cutout run outwards, so that no point of the wall reads an empty pixel. */
export function bleed(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const g = canvas.getContext("2d")!;
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const c = copy.getContext("2d")!;
  g.globalCompositeOperation = "destination-over";
  for (let far = canvas.width * 0.006; far < canvas.width * 0.12; far *= 1.6) {
    c.clearRect(0, 0, copy.width, copy.height);
    c.drawImage(canvas, 0, 0);
    for (let k = 0; k < 16; k++) g.drawImage(copy, Math.cos((k * Math.PI) / 8) * far, Math.sin((k * Math.PI) / 8) * far);
  }
  // and whatever is still empty gets the mean colour of the piece
  c.clearRect(0, 0, copy.width, copy.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(canvas, 0, 0, 1, 1);
  const [r, green, b] = c.getImageData(0, 0, 1, 1).data;
  g.fillStyle = `rgb(${r} ${green} ${b})`;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = "source-over";
  return canvas;
}

export const LATHE_VERT = /* glsl */ `
attribute vec3 ring;
uniform float turn;
uniform float pitch;
uniform float swing;
uniform float within;
uniform vec4 rim;
uniform vec2 tilt;
uniform vec4 frame;
uniform vec2 middle;
varying vec2 vUv;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  // the glaze that has come round to here; past the edge of the photo it is seen mirrored, in a sliver at the side.
  // the plain inside keeps its light: that comes from the room, not from the bowl
  float t = ring.y - (within > 0.5 ? 0.0 : turn);
  t = mod(t + 3.14159265, 6.2831853) - 3.14159265;
  bool hidden = within > 0.5 ? abs(t) < 1.5707963 : abs(t) > 1.5707963;
  if (hidden) t = (t < 0.0 ? -1.0 : 1.0) * 3.14159265 - t;
  // a touch inside the outline, where the photo is sharp
  float r = ring.x * (within > 0.5 ? 0.97 : 0.955);
  vec2 at = vec2(rim.x + r * sin(t), rim.y + ring.z * tilt.y + r * cos(t) * tilt.x);
  if (within > 0.5) {
    // the front lip hides the rest of the inside: never read the wall below it
    float across = clamp((at.x - rim.x) / (rim.z * 0.9), -1.0, 1.0);
    at.y = min(at.y, rim.y + rim.w * 0.82 * sqrt(1.0 - across * across));
  }
  vUv = vec2((at.x - frame.x) / frame.z, 1.0 - (at.y - frame.y) / frame.w);
  vec3 p = position;
  p.yz = rot(asin(tilt.x) + pitch) * p.yz;
  // in a hand it never turns perfectly upright
  p.xy = rot(swing - turn * 0.16) * p.xy;
  // flat towards the camera: the ellipses were measured without perspective, and nothing here needs depth
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p.xy + middle, 0.0, 1.0);
}`;

export const LATHE_FRAG = /* glsl */ `
uniform sampler2D map;
uniform float lights;
uniform float within;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(texture2D(map, vUv).rgb * mix(0.8, 1.0, lights), 1.0);
}`;
