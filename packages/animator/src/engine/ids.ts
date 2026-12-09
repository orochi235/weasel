/** Ids come in blocks of this many, each block one animator's, so no two animators issue one id. */
const BLOCK = 2 ** 20;
let blocks = 0;

/** An animator's animation ids. */
export interface Ids {
  /** A fresh id, higher than every one this animator issued before. */
  next(): number;
  /** Whether `next` has answered `id`: an id this animator never issued names another's animation. */
  issued(id: number): boolean;
}

/** A fresh animator's ids, its first block taken when it issues its first. */
export function createIds(): Ids {
  const mine: number[] = [];
  let next = 0;
  let end = 0;
  return {
    next() {
      if (next === end) {
        const at = blocks++ * BLOCK;
        mine.push(at);
        // A block's first number is never an id, so the first animator's first is 1.
        next = at + 1;
        end = at + BLOCK;
      }
      return next++;
    },
    issued(id) {
      if (!Number.isInteger(id) || id >= next) return false;
      for (const at of mine) if (id > at && id < at + BLOCK) return true;
      return false;
    },
  };
}
