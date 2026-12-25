/** A place thumbs moved together could land: the track shift `d` it takes them, as a fraction, and their values there. */
export interface Placement {
  d: number;
  values: readonly number[];
}

/**
 * Where thumbs at `start`, asked to move together by track shift `request`, land: the first of `candidates` (each
 * caller yields them nearest the request first) on the request's side of the start whose final values `legal` takes.
 * The start itself where none is, and for a request of no shift. Thumbs dragged together, a region's two or every one
 * under shift-all, are placed only through this: each step that proposes a landing is checked on the values it leaves.
 */
export function placeTogether(
  start: readonly number[],
  request: number,
  candidates: Iterable<Placement>,
  legal: (p: Placement) => boolean,
): number[] {
  if (request === 0) return [...start];
  for (const p of candidates) {
    if (p.d * request <= 0) continue;
    if (legal(p)) return [...p.values];
  }
  return [...start];
}

/** Whether a thumb may rest at `v`: on the track `min` to `max`, and inside the finite `range` or exactly on the stop an
 *  endless end adds past it. The gap between the finite end and that stop is not a value. */
export function restsAt(v: number, { min, max }: { min: number; max: number }, range: readonly [number, number]): boolean {
  if (v === min && min < range[0]) return true;
  if (v === max && max > range[1]) return true;
  const slack = 1e-9 * Math.max(1, Math.abs(range[1] - range[0]));
  return v >= range[0] - slack && v <= range[1] + slack;
}

/** `a` and `b`, two streams each sorted by `key` ascending, as one sorted stream. */
export function* mergeBy<T>(a: Iterable<T>, b: Iterable<T>, key: (x: T) => number): Generator<T> {
  const ia = a[Symbol.iterator]();
  const ib = b[Symbol.iterator]();
  let na = ia.next();
  let nb = ib.next();
  while (!na.done || !nb.done) {
    if (nb.done || (!na.done && key(na.value) <= key(nb.value))) {
      yield na.value as T;
      na = ia.next();
    } else {
      yield nb.value;
      nb = ib.next();
    }
  }
}
