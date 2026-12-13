// The headline gives way when a garment swings into it.
import { clamp, rest, spring, still, wake, type Spring } from "./clock";

interface Letter {
  el: HTMLElement;
  left: number;
  right: number;
  top: number;
  bottom: number;
  lean: Spring;
  push: Spring;
}

export interface Letters {
  /** a hem between left and right, reaching down to bottom, moving at speed (px in the box of `host`) */
  hit: (left: number, right: number, bottom: number, speed: number) => void;
  measure: () => void;
  stop: () => void;
}

export function loosenLetters(heading: HTMLElement, host: HTMLElement): Letters {
  const letters: Letter[] = [...heading.querySelectorAll<HTMLElement>("[data-letter]")].map((el) => ({ el, left: 0, right: 0, top: 0, bottom: 0, lean: { x: 0, v: 0 }, push: { x: 0, v: 0 } }));
  const measure = () => {
    const o = host.getBoundingClientRect();
    for (const l of letters) {
      l.el.style.transform = "";
      const r = l.el.getBoundingClientRect();
      Object.assign(l, { left: r.left - o.left, right: r.right - o.left, top: r.top - o.top + r.height * 0.18, bottom: r.bottom - o.top });
    }
  };
  const step = (dt: number) => {
    let busy = false;
    letters.forEach((l, i) => {
      // a letter that leans far touches the next one
      for (const n of [letters[i - 1], letters[i + 1]]) if (n && Math.abs(n.lean.x) > 5) l.lean.v += n.lean.x * 2.4 * dt;
      spring(l.lean, 0, 150, 7.5, dt);
      spring(l.push, 0, 190, 10, dt);
      if (still(l.lean, 0) && still(l.push, 0)) {
        l.lean = { x: 0, v: 0 };
        l.push = { x: 0, v: 0 };
        l.el.style.transform = "";
        return;
      }
      busy = true;
      l.el.style.transform = `translate3d(${clamp(l.push.x, -16, 16).toFixed(2)}px,0,0) rotate(${clamp(l.lean.x, -15, 15).toFixed(2)}deg)`;
    });
    return busy;
  };
  measure();
  return {
    measure,
    hit(left, right, bottom, speed) {
      let touched = false;
      for (const l of letters) {
        if (right < l.left || left > l.right || bottom < l.top) continue;
        const force = clamp(speed, -900, 900);
        l.lean.v = clamp(l.lean.v + force * 0.016, -150, 150);
        l.push.v = clamp(l.push.v + force * 0.02, -160, 160);
        touched = true;
      }
      if (touched) wake(step);
    },
    stop: () => {
      rest(step);
      for (const l of letters) l.el.style.transform = "";
    },
  };
}
