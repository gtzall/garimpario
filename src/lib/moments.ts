// The score of every staged moment, in ms: what starts it, how it gathers, moves,
// lands and holds, and what may come next. One object per moment, so a correction
// touches one place. Only one thing owns the screen at a time.

/** First visit: the doors. They stay shut for `wait` ms, and then until the browser draws without a stumble, at most `ready` ms in all. Filó has the stage until `filo`, and leaves in the last `drop` ms of it, before the doors stop. */
export const OPENING = { wait: 300, ready: 1400, swing: 1120, lag: 70, bounce: 220, hurry: 7, filo: 1340, drop: 300 };

/** A piece goes into the bag: it folds (gathers), flies over, lands, and only then the count rolls. */
export const BAG = { fold: 200, flight: 520 };

/** A line of Filó: the gesture first, then word by word, then time to read it aloud. */
export const LINE = { gesture: 300, word: 85, read: 390, rest: 700 };

/** The receipt comes out of its slot line by line. Filó speaks when it is all there. */
export const RECEIPT = { wait: 350, line: 58, pause: 22, next: 350 };

/** PIX confirmed: the stamp is lifted over the receipt, falls, presses, and leaves its ink. Filó speaks last. */
export const STAMP = { wait: 600, raise: 260, fall: 120, press: 110, lift: 280, next: 500 };

/** How long a line has to stay still: until its last word is there, and then long enough to be read aloud. */
export const timeToRead = (line: string) => {
  const words = line.split(/\s+/).length;
  return LINE.gesture + words * LINE.word + words * LINE.read + LINE.rest;
};

// ---------- who waits for the doors ----------

let closed = false;
const waiting = new Set<() => void>();

export function closeDoors() {
  closed = true;
}

export function doorsOpened() {
  closed = false;
  for (const f of waiting) f();
  waiting.clear();
}

/** At once, or when the doors have opened. Returns a way to call it off. */
export function afterOpening(f: () => void): () => void {
  if (!closed) {
    f();
    return () => {};
  }
  waiting.add(f);
  return () => void waiting.delete(f);
}
