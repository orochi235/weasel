/** A place thumbs moved together could land: the track shift `d` it takes them, as a fraction, and their values there. */
export interface Placement {
  d: number;
  values: readonly number[];
}

/** How thumbs moved together find their landing: what a shift snaps them to, what is legal, and what is known up front. */
export interface TogetherSearch {
  /** Landings tried before any other, each taken where it is legal and not behind the start: the snapped landing at the
   *  request (an endless end, a magnetic stop), even one of no shift. */
  first?: Iterable<Placement>;
  /** Where a shift of `d` lands the thumbs, stops' pull aside: on the step grid or an endless end, else unsnapped. */
  landing: (d: number) => Placement;
  legal: (p: Placement) => boolean;
  /** The shifts, low and high, that the limits known exactly (the track, neighbors, fixed bounds) allow from the start. */
  cut?: readonly [number, number];
  /** Landings at fixed places (a thumb on an end of the finite range, or on an endless stop), each taken where it is
   *  legal, no farther than the landing at the request, and nearer the request than what the search found. */
  fixed?: Iterable<Placement>;
  /** Shifts between `ok`, legal, and `bad`, not, where some limit falls exactly: tried where the search closes. */
  edges?: (ok: number, bad: number) => Iterable<number>;
  /** On a step grid, the shifts from `r` back toward none where some thumb's landing changes, nearest `r` first and `r`
   *  itself where it is one; lazy, since a fine step has many. */
  steps?: (r: number) => Iterable<number>;
  /** How many of `steps`' stretches are tried one by one before halving over the rest: enough that an ordered gap the
   *  thumbs' rounding opens and closes again is met, in time that does not grow with the request. */
  walk?: number;
}

/** How many halvings close on where a stretch stops being legal: past a track fraction's precision. */
const HALVINGS = 64;
/** How far short of a rounding point a shift is read, to stand inside the stretch before it. */
const PAST = 1e-10;

const between = (x: number, a: number, b: number): boolean => (a <= b ? x >= a && x <= b : x <= a && x >= b);

/**
 * Where thumbs at `start`, asked to move together by track shift `request`, land: the legal landing nearest the request,
 * no farther back than the start, and the start where none is. Tried in order: the `first` landings, the landing at the
 * request once cut to what the exact limits allow, on a step grid the stretches just back from it, then the edge of
 * `legal` itself, found by halving between the start and what was last tried and taken exactly where a limit falls
 * there; a `fixed` landing nearer the request than that wins over it. Where legality is one stretch of shifts from the start
 * (the track, neighbors, an ordered gap, fixed bounds) that edge is the nearest landing; past a stretch some `bounds`
 * function forbids it is one of that stretch's edges. A request beyond such a stretch may land beyond it, and a start
 * that is not legal moves only to a legal landing at the request. Thumbs dragged together, a region's two or every one
 * under shift-all, are placed only through this.
 */
export function placeTogether(start: readonly number[], request: number, search: TogetherSearch): number[] {
  if (request === 0) return [...start];
  const ahead = (p: Placement) => Math.sign(p.d) !== -Math.sign(request);
  for (const p of search.first ?? []) if (ahead(p) && search.legal(p)) return [...p.values];
  const [lo, hi] = search.cut ?? [-Infinity, Infinity];
  const r = Math.min(Math.max(request, Math.min(0, lo)), Math.max(0, hi));
  if (r === 0) return [...start];
  const atR = search.landing(r);
  if (ahead(atR) && search.legal(atR)) return [...atR.values];
  if (!search.legal({ d: 0, values: start })) return [...start];
  // A landing off the search's own, nearer the request than what it found, is taken instead.
  let found = searchBack(r, search) ?? { d: 0, values: start };
  if (!ahead(found)) found = { d: 0, values: start };
  // As far as the landing at the request reached, which the grid may round past it.
  const reach = Math.max(Math.abs(r), Math.abs(atR.d)) + 1e-12;
  for (const p of search.fixed ?? []) {
    if (ahead(p) && Math.abs(p.d) <= reach && Math.abs(p.d - request) < Math.abs(found.d - request) && search.legal(p)) found = p;
  }
  return [...found.values];
}

/** Back from `r`, whose landing is not legal, toward a legal start: on a step grid the stretches nearest `r` one by
 *  one, then the edge of `legal`, found by halving and taken exactly where a limit falls there. Null for none. */
function searchBack(r: number, search: TogetherSearch): Placement | null {
  const sign = Math.sign(r);
  let last = r;
  let left = search.walk ?? 0;
  for (const b of search.steps?.(r) ?? []) {
    if (left-- <= 0) break;
    const c = b - sign * PAST;
    if (Math.sign(c) !== sign) break;
    if (Math.abs(c) >= Math.abs(last)) continue;
    const p = search.landing(c);
    if (search.legal(p)) return p;
    last = c;
  }
  let [ok, bad] = [0, last];
  for (let i = 0; i < HALVINGS; i++) {
    const mid = (ok + bad) / 2;
    if (mid === ok || mid === bad) break;
    if (search.legal(search.landing(mid))) ok = mid;
    else bad = mid;
  }
  let best = ok;
  for (const e of search.edges?.(ok, bad) ?? []) {
    if (Math.abs(e) > Math.abs(best) && between(e, ok, bad) && search.legal(search.landing(e))) best = e;
  }
  return best === 0 ? null : search.landing(best);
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
