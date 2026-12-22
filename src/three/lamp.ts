// The lamp at the bottom of the wardrobe: enamel shade, bulb and ball chain.
// components/Lamp.tsx owns the physics and tells this how everything hangs.
import { BackSide, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, SphereGeometry, TorusGeometry, Vector2 } from "three";
import { NODES } from "@/lib/cord";
import { makeStage } from "./stage";

export interface Hanging {
  /** the swing of the lamp, radians */
  swing: number;
  /** nodes of the chain, x and y from the hanging point, y down */
  chain: Float32Array;
  /** 0 dark, 1 lit */
  glow: number;
}

const BEADS = 30;
const SHADE: [number, number][] = [[8, 40], [13, 43], [17, 49], [34, 55], [52, 68], [61, 84], [63, 91]];

/** `width` and `height` are in drawing units; the lamp hangs from the middle of the top edge. */
export function mountLamp(host: HTMLElement, width: number, height: number, onLost: () => void): { ready: Promise<void>; draw: (h: Hanging) => void; fit: (unit: number) => void; dispose: () => void } {
  const stage = makeStage(host, "pointer-events-none absolute inset-0", onLost);
  const lathe = (points: [number, number][]) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, -y)), 44);
  const brass = new MeshStandardMaterial({ color: 0xd9a44a, roughness: 0.28, metalness: 0.4, side: DoubleSide });
  const enamel = new MeshStandardMaterial({ color: 0xbde4f4, roughness: 0.22, side: DoubleSide });
  const inside = new MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.6, side: BackSide, emissive: 0xffc46b });
  const bulb = new MeshBasicMaterial({ color: 0xffffff });

  const lamp = new Group();
  const wire = new Mesh(new CylinderGeometry(1.3, 1.3, 42, 8), new MeshStandardMaterial({ color: 0xffe2c8, roughness: 0.7 }));
  wire.position.y = -21;
  const rim = new Mesh(new TorusGeometry(63, 1.5, 8, 52).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0xb3261a, roughness: 0.3 }));
  rim.position.y = -91;
  const ball = new Mesh(new SphereGeometry(15, 24, 18), bulb);
  ball.position.y = -82;
  const light = new PointLight(0xffd9a0, 0, 0, 0);
  light.position.set(0, -80, 40);

  // a soft halo, painted once
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, "rgb(255 236 190 / .85)");
  r.addColorStop(0.25, "rgb(255 214 140 / .34)");
  r.addColorStop(1, "rgb(255 190 100 / 0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const halo = new Mesh(new PlaneGeometry(210, 210), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false }));
  halo.position.set(0, -86, 66);
  lamp.add(wire, new Mesh(lathe([[0, 34], [5, 34], [8, 37], [8.6, 42]]), brass), new Mesh(lathe(SHADE), enamel), new Mesh(lathe(SHADE.map(([x, y]) => [x - 0.8, y + 0.4])), inside), rim, new Mesh(lathe([[0, 58], [7, 58], [7.5, 68], [6, 71]]), brass), ball, light, halo);

  const chain = new InstancedMesh(new SphereGeometry(1.75, 8, 6), brass, BEADS);
  chain.frustumCulled = false;
  const pull = new Mesh(lathe([[0, -2], [3, -1], [4.4, 5], [6.6, 14], [6.2, 19], [3, 22], [0, 22.5]]), new MeshStandardMaterial({ color: 0xc22c1e, roughness: 0.3, side: DoubleSide }));
  const root = new Group().add(lamp, chain, pull);
  stage.scene.add(root);

  const at = new Matrix4();
  const dark = new Color(0x3a2030);
  const bright = new Color(0xfff4d8);
  let last: Hanging | null = null;
  stage.run(() => {
    if (!last) return false;
    const { swing, chain: p, glow } = last;
    // seen a little from below, so the light inside the shade shows
    lamp.rotation.set(-0.2, 0, swing);
    inside.emissiveIntensity = glow * 1.1;
    bulb.color.lerpColors(dark, bright, glow);
    light.intensity = glow * 2.2;
    halo.material.opacity = glow;
    halo.visible = glow > 0.02;
    for (let i = 0; i < BEADS; i++) {
      const k = (i / (BEADS - 1)) * (NODES - 1);
      const n = Math.min(NODES - 2, Math.floor(k));
      const f = k - n;
      chain.setMatrixAt(i, at.makeTranslation(p[n * 2] + (p[n * 2 + 2] - p[n * 2]) * f, -(p[n * 2 + 1] + (p[n * 2 + 3] - p[n * 2 + 1]) * f), 34));
    }
    chain.instanceMatrix.needsUpdate = true;
    const e = (NODES - 1) * 2;
    pull.position.set(p[e], -p[e + 1], 34);
    pull.rotation.z = Math.atan2(p[e] - p[e - 2], p[e + 1] - p[e - 1]);
    return false;
  });
  return {
    ready: stage.warm(),
    draw(h) {
      last = h;
      stage.nudge();
    },
    fit(unit) {
      stage.size(width * unit, height * unit);
      root.scale.setScalar(unit);
      root.position.set((width * unit) / 2, 0, 0);
      stage.nudge();
    },
    dispose: stage.dispose,
  };
}
