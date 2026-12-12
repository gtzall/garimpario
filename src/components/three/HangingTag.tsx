import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

export interface TagText {
  price: string;
  title: string;
  detail: string;
}

const W = 1.5;
const H = 2.3;
const STRING = 1.15;
const DEPTH = 0.02;

function tagShape(withHole: boolean) {
  const s = new THREE.Shape();
  const c = 0.32; // chamfered top corners
  s.moveTo(-W / 2 + c, 0);
  s.lineTo(W / 2 - c, 0);
  s.lineTo(W / 2, -c);
  s.lineTo(W / 2, -H);
  s.lineTo(-W / 2, -H);
  s.lineTo(-W / 2, -c);
  s.closePath();
  if (withHole) {
    const hole = new THREE.Path();
    hole.absarc(0, -0.24, 0.075, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  return s;
}

function kraftCanvas(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const w = 600;
  const h = Math.round((w * H) / W);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c9a06f";
  ctx.fillRect(0, 0, w, h);
  // paper fibres
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(${Math.random() > 0.5 ? "70,45,20" : "255,240,215"},${Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 14 + 2, 1);
  }
  ctx.fillStyle = "#1d1814";
  ctx.textAlign = "center";
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // shape coordinates (x in [-W/2, W/2], y in [-H, 0]) become UVs
  tex.repeat.set(1 / W, 1 / H);
  tex.offset.set(0.5, 1);
  return tex;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > max && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}

function Tag({ text, pointer, flip }: { text: TagText; pointer: React.MutableRefObject<{ x: number; y: number; vx: number }>; flip: React.MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const tag = useRef<THREE.Group>(null);
  const state = useRef({ z: 0.25, vz: 0, y: 0, vy: 0 });

  const { body, face, front, back } = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(tagShape(true), { depth: DEPTH, bevelEnabled: false });
    body.translate(0, 0, -DEPTH / 2);
    const face = new THREE.ShapeGeometry(tagShape(true));
    const front = kraftCanvas((ctx, w) => {
      ctx.font = 'italic 600 58px "Fraunces"';
      ctx.fillText("garimpário", w / 2, 210);
      ctx.fillRect(70, 250, w - 140, 3);
      ctx.font = '700 128px "Courier Prime"';
      ctx.fillText(text.price, w / 2, 450);
      ctx.font = 'italic 46px "Fraunces"';
      wrap(ctx, text.title, w / 2, 560, w - 110, 54);
      ctx.font = '400 34px "Courier Prime"';
      ctx.fillText(text.detail, w / 2, 800);
    });
    const back = kraftCanvas((ctx, w) => {
      ctx.font = 'italic 64px "Fraunces"';
      ctx.fillText("Quando sai,", w / 2, 430);
      ctx.fillText("saiu.", w / 2, 510);
      ctx.font = '400 32px "Courier Prime"';
      ctx.fillText("uma peça de cada", w / 2, 760);
    });
    return { body, face, front, back };
  }, [text]);

  useEffect(() => () => [body, face, front, back].forEach((d) => d.dispose()), [body, face, front, back]);

  useFrame((_, dt) => {
    const s = state.current;
    const p = pointer.current;
    const step = Math.min(dt, 1 / 30);
    // swing: pushed by cursor speed, leans a little toward the cursor
    const targetZ = p.x * 0.12 - p.vx * 0.9;
    s.vz += (-(s.z - targetZ) * 26 - s.vz * 1.6) * step;
    s.z += s.vz * step;
    // twist: follows the cursor sideways; a click spins it to the back
    const targetY = p.x * 0.75 + flip.current;
    s.vy += (-(s.y - targetY) * 18 - s.vy * 2.4) * step;
    s.y += s.vy * step;
    p.vx *= 0.9;
    if (group.current) group.current.rotation.z = s.z;
    if (tag.current) {
      tag.current.rotation.y = s.y;
      tag.current.rotation.x = p.y * 0.12;
    }
  });

  return (
    <group ref={group} position={[0, 2.05, 0]}>
      <mesh position={[0, -STRING / 2, 0]}>
        <cylinderGeometry args={[0.007, 0.007, STRING, 6]} />
        <meshStandardMaterial color="#3a2a1c" roughness={1} />
      </mesh>
      <group ref={tag} position={[0, -STRING + 0.24, 0]}>
        <mesh geometry={body}>
          <meshStandardMaterial color="#b88d5c" roughness={0.95} />
        </mesh>
        <mesh geometry={face} position={[0, 0, DEPTH / 2 + 0.001]}>
          <meshStandardMaterial map={front} roughness={0.92} />
        </mesh>
        <mesh geometry={face} position={[0, 0, -DEPTH / 2 - 0.001]} rotation={[0, Math.PI, 0]}>
          <meshStandardMaterial map={back} roughness={0.92} />
        </mesh>
        <mesh position={[0, -0.24, 0]}>
          <torusGeometry args={[0.095, 0.022, 10, 32]} />
          <meshStandardMaterial color="#a8824a" metalness={0.7} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

export default function HangingTag({ text, onReady }: { text: TagText; onReady?: () => void }) {
  const pointer = useRef({ x: 0, y: 0, vx: 0 });
  const flip = useRef(0);
  const [fontsReady, setFontsReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([document.fonts.load('700 128px "Courier Prime"'), document.fonts.load('italic 46px "Fraunces"'), document.fonts.load('italic 600 58px "Fraunces"')])
      .catch(() => undefined)
      .then(() => setFontsReady(true));
  }, []);

  useEffect(() => {
    let lastX = 0;
    const move = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.vx = Math.max(-3, Math.min(3, pointer.current.vx + (x - lastX) * 4));
      pointer.current.x = x;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      lastX = x;
    };
    window.addEventListener("pointermove", move, { passive: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrapRef.current) io.observe(wrapRef.current);
    return () => {
      window.removeEventListener("pointermove", move);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="h-full w-full">
      {fontsReady && (
        <Canvas
          dpr={[1, 2]}
          frameloop={visible ? "always" : "never"}
          camera={{ position: [0, -0.3, 7.4], fov: 32 }}
          onCreated={() => onReady?.()}
          onClick={() => (flip.current = flip.current === 0 ? Math.PI : 0)}
          aria-hidden
          style={{ cursor: "pointer", touchAction: "pan-y" }}
        >
          <ambientLight intensity={1.4} />
          <directionalLight position={[-3, 4, 5]} intensity={2.2} color="#fff1dc" />
          <directionalLight position={[3, -2, -4]} intensity={0.6} color="#d9c4a3" />
          <Tag text={text} pointer={pointer} flip={flip} />
        </Canvas>
      )}
    </div>
  );
}
