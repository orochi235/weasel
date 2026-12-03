import { angle as angleChannel, quat, role, sum, vec, type Channel, type RoleFold } from '@msb235/blits';

/**
 * One hold on each of any number of a store's rows, its values and weights kept as rows of flat
 * arrays: `values` laid out as the rows' committed values, `weights` one a row. A row's holds
 * are its layers that hold it, and they are alternatives mixed by weight.
 */
export interface HoldLayer {
  /** Row `r`'s held value at `r * axes`. A new array once the store grows. */
  readonly values: Float64Array;
  /** Row `r`'s weight, read as 0 to 1. A new array once the store grows. */
  readonly weights: Float64Array;
  /** Nonzero at each row the layer holds. */
  readonly has: Uint8Array;
}

/** Where a row's hold in a layer gets its value and weight, when the layer is not written. */
export interface HoldSources {
  /** Writes the value to hold into `out` from `at`; `false` where it could not, and the row
   *  then weighs nothing until asked again. */
  value?(out: Float64Array, at: number): boolean | void;
  weight?(): number;
  /** The axes it holds, nonzero at each; null for all of them. */
  covers?: Uint8Array | null;
  /** True where `value` and `weight` answer the same until the row is touched: they are then
   *  asked as it is held and touched, and on no frame of their own. */
  fixed?: boolean;
}

/** Holds folded per row into what they add to its committed value. */
export interface HoldStore {
  readonly axes: number;
  /** What the holds on row `r` add to its committed value, at `r * axes`: 0 where none hold it. */
  readonly delta: Float64Array;
  /** The share of each of row `r`'s axes its holds cover, 0 to 1, laid out as `delta`. */
  readonly cover: Float64Array;
  /** Row `r`'s committed value as its holds were last folded against, laid out as `delta`. */
  readonly at: Float64Array;
  /** How many holds stand on row `r`. */
  readonly count: Int32Array;
  /** The rows held, the first `size` of them, in no order. */
  readonly held: Int32Array;
  readonly size: number;
  /** Makes room for `rows` rows. */
  grow(rows: number): void;
  /** A layer of its own, holding no row yet. */
  layer(): HoldLayer;
  /** A layer that does not hold `row`, made where every one does. */
  free(row: number): HoldLayer;
  /** Takes `row` into `layer`, asking `sources` for its value and weight from here. */
  join(layer: HoldLayer, row: number, sources?: HoldSources): void;
  /** Takes `row` out of `layer`. */
  part(layer: HoldLayer, row: number): void;
  /** Drops `layer`, which holds no row. */
  drop(layer: HoldLayer): void;
  /** Asks the sources of every row held by a hold that is not fixed, and folds those rows. */
  frame(): void;
  /** Asks `row`'s sources and folds it against its committed value now. */
  refold(row: number): void;
  /** Folds `row`'s holds against `committed` from `at`, leaving out `skip`: what they add to
   *  each axis into `delta` and the weight holding it into `total`. Asks nothing. */
  fold(row: number, committed: ArrayLike<number>, at: number, skip: HoldLayer | null, delta: number[], total: number[]): void;
  /** `row`'s value in `layer`, as it was last asked or written. */
  valueOf(layer: HoldLayer, row: number): number[];
}

interface Layer extends HoldLayer {
  values: Float64Array;
  weights: Float64Array;
  has: Uint8Array;
  /** Row `r`'s held axes at `r * axes`, nonzero at each; null while every row holds all. */
  covers: Uint8Array | null;
  sources: (HoldSources | undefined)[];
  /** Made by `free`, to hold rows one at a time for whoever asks, and dropped once it holds none. */
  pooled: boolean;
  /** How many rows it holds. */
  rows: number;
  /** The rows whose sources are asked every frame. */
  asked: Set<number>;
}

const share = (w: number): number => (w > 0 ? Math.min(w, 1) : 0);

function wider<A extends Float64Array | Uint8Array | Int32Array>(a: A, length: number, fill = 0): A {
  const b = new (a.constructor as new (l: number) => A)(length);
  if (fill !== 0) b.fill(fill);
  b.set(a);
  return b;
}

function makeLayer(rows: number, n: number, pooled: boolean): Layer {
  return {
    values: new Float64Array(rows * n), weights: new Float64Array(rows), has: new Uint8Array(rows),
    covers: null, sources: [], pooled, rows: 0, asked: new Set(),
  };
}

function widenLayer(l: Layer, rows: number, n: number): void {
  l.values = wider(l.values, rows * n);
  l.weights = wider(l.weights, rows);
  l.has = wider(l.has, rows);
  // A row the store grows into holds every axis until a hold on it says otherwise, as `part` leaves one.
  if (l.covers) l.covers = wider(l.covers, rows * n, 1);
}

/** Asks `row`'s sources in `l`: the weight first, and the value only where it weighs something. */
function ask(l: Layer, row: number, n: number): void {
  const src = l.sources[row];
  if (!src) return;
  if (src.weight) l.weights[row] = src.weight();
  if (src.value && share(l.weights[row]!) > 0 && src.value(l.values, row * n) === false) l.weights[row] = 0;
}

/** How a row's holds fold: as members of one blits role over an `axes`-wide channel, so they
 *  are alternatives. Each axis takes `w / max(1, total)` of each hold's distance from the
 *  committed value, and an angle meets the others at the direction they average to, the short
 *  way round. */
function holdRole(n: number, angle: Uint8Array): RoleFold {
  const turn = angle.some((a) => a) ? angleChannel({ turn: 2 * Math.PI }) : null;
  const each: Channel<number>[] = Array.from({ length: n }, (_, a) => (angle[a] ? turn! : sum()));
  return role(vec(each) as unknown as Channel<number[]>);
}

/** Folds a row's holds against a committed value, as {@link HoldStore.fold} does: the row's
 *  layers among `layersOf()`, `countOf(row)` of them, through one role over its axes, and each
 *  rotation in `blocks` through `role(quat())`. */
function createFold(
  n: number, angle: Uint8Array, blocks: Int32Array | null, layersOf: () => readonly Layer[], countOf: (row: number) => number,
): HoldStore['fold'] {
  const turnFold = blocks ? role(quat()) : null;
  const holdFold = holdRole(n, angle);
  /** One row's holds as `holdFold` reads them, axis by axis: grown to the most a row has had. */
  let values = new Float64Array(n);
  let weights = new Float64Array(n);
  const out = new Float64Array(n);
  const taken = new Float64Array(n);

  return (row, committed, at, skip, delta, total) => {
    const k = countOf(row);
    if (values.length < k * n) {
      values = new Float64Array(k * n);
      weights = new Float64Array(k * n);
    }
    let m = 0;
    for (const l of layersOf()) {
      if (!l.has[row]) continue;
      const from = row * n;
      const w = l === skip ? 0 : share(l.weights[row]!);
      for (let a = 0; a < n; a++) {
        values[a * k + m] = l.values[from + a]! - committed[at + a]!;
        weights[a * k + m] = l.covers && !l.covers[from + a] ? 0 : w;
      }
      // A rotation's distance is the turn from the committed value to the held one: v ⊗ c⁻¹.
      if (blocks) for (const b of blocks) heldTurn(l.values, from + b, committed, at + b, values, b * k + m, k);
      m++;
    }
    holdFold(values, weights, m, out, 0, taken, 0);
    // Laid out axis by axis, a block's members are role(quat())'s own layout from `b * k`.
    if (blocks) for (const b of blocks) turnFold!(values.subarray(b * k), weights.subarray(b * k), m, out, b, taken, b);
    for (let a = 0; a < n; a++) {
      total[a] = taken[a]!;
      delta[a] = taken[a]! > 0 ? out[a]! : 0;
    }
    if (blocks) for (const b of blocks) if (!(taken[b]! > 0)) delta[b + 3] = 1;
  };
}

/** The turn from the rotation from `ct` in `c` to the one from `vt` in `v`, `v ⊗ c⁻¹`, written into
 *  `out` axis by axis from `ot`, `stride` apart, as a role's members are laid out. */
function heldTurn(v: ArrayLike<number>, vt: number, c: ArrayLike<number>, ct: number, out: Float64Array, ot: number, stride: number): void {
  const ax = v[vt]!, ay = v[vt + 1]!, az = v[vt + 2]!, aw = v[vt + 3]!;
  const bx = -c[ct]!, by = -c[ct + 1]!, bz = -c[ct + 2]!, bw = c[ct + 3]!;
  out[ot] = aw * bx + ax * bw + ay * bz - az * by;
  out[ot + stride] = aw * by - ax * bz + ay * bw + az * bx;
  out[ot + 2 * stride] = aw * bz + ax * by - ay * bx + az * bw;
  out[ot + 3 * stride] = aw * bw - ax * bx - ay * by - az * bz;
}

/** `read` writes row `row`'s committed value into `out` from `at`. `angles` are the axes that
 *  are angles, where holds meet at the direction they average to; `rotations` the first axis of
 *  each block of four that is a unit quaternion, where they meet along the arcs between them and
 *  `delta` holds the rotation they turn the committed value by, the identity where none holds it. */
export function createHoldStore(
  axes: number, rows: number, read: (row: number, out: Float64Array, at: number) => void,
  angles?: readonly number[], rotations?: readonly number[],
): HoldStore {
  const n = axes;
  const blocks = rotations && rotations.length > 0 ? Int32Array.from(rotations) : null;
  const angle = new Uint8Array(n);
  for (const a of angles ?? []) angle[a] = 1;
  let cap = Math.max(rows, 1);
  // Replaced, never edited, as a layer is dropped: a source that lets go of a hold mid-frame leaves the frame's walk whole.
  let layers: readonly Layer[] = [];
  let size = 0;
  const store = {
    delta: new Float64Array(cap * n),
    cover: new Float64Array(cap * n),
    at: new Float64Array(cap * n),
    count: new Int32Array(cap),
    held: new Int32Array(cap),
    /** Each row's place in `held`; -1 for one not held. */
    place: new Int32Array(cap).fill(-1),
    /** The frame each row was last folded on. */
    folded: new Int32Array(cap),
  };
  let pass = 0;

  const fold = createFold(n, angle, blocks, () => layers, (row) => store.count[row]!);

  const scratchDelta = new Array<number>(n);
  const scratchTotal = new Array<number>(n);
  /** Folds `row` against its committed value now, into the store's own arrays. */
  const settle = (row: number): void => {
    const base = row * n;
    read(row, store.at, base);
    fold(row, store.at, base, null, scratchDelta, scratchTotal);
    for (let a = 0; a < n; a++) {
      store.delta[base + a] = scratchDelta[a]!;
      store.cover[base + a] = Math.min(scratchTotal[a]!, 1);
    }
  };
  const made = (pooled: boolean): Layer => {
    const l = makeLayer(cap, n, pooled);
    layers = [...layers, l];
    return l;
  };
  const drop = (l: HoldLayer): void => { layers = layers.filter((x) => x !== l); };

  return {
    axes: n,
    get delta() { return store.delta; },
    get cover() { return store.cover; },
    get at() { return store.at; },
    get count() { return store.count; },
    get held() { return store.held; },
    get size() { return size; },
    grow(want) {
      if (want <= cap) return;
      cap = Math.max(want, cap * 2);
      for (const k of ['delta', 'cover', 'at'] as const) store[k] = wider(store[k], cap * n);
      for (const k of ['count', 'held', 'folded'] as const) store[k] = wider(store[k], cap);
      store.place = wider(store.place, cap, -1);
      for (const l of layers) widenLayer(l, cap, n);
    },
    layer: () => made(false),
    free(row) {
      for (const l of layers) if (l.pooled && !l.has[row]) return l;
      return made(true);
    },
    join(layer, row, sources) {
      const l = layer as Layer;
      if (l.has[row]) throw new Error(`holds: row ${row} is held by this layer already`);
      l.has[row] = 1;
      l.rows += 1;
      if (sources) {
        l.sources[row] = sources;
        if (!sources.fixed) l.asked.add(row);
        if (sources.covers) (l.covers ??= new Uint8Array(cap * n).fill(1)).set(sources.covers, row * n);
      }
      if (store.count[row]++ > 0) return;
      store.place[row] = size;
      store.held[size++] = row;
    },
    part(layer, row) {
      const l = layer as Layer;
      if (!l.has[row]) return;
      l.has[row] = 0;
      if (--l.rows === 0 && l.pooled) drop(l);
      l.sources[row] = undefined;
      l.asked.delete(row);
      l.covers?.fill(1, row * n, (row + 1) * n);
      if (--store.count[row]! > 0) return;
      const at = store.place[row]!;
      const last = store.held[--size]!;
      store.held[at] = last;
      store.place[last] = at;
      store.place[row] = -1;
      store.delta.fill(0, row * n, (row + 1) * n);
      if (blocks) for (const b of blocks) store.delta[row * n + b + 3] = 1;
      store.cover.fill(0, row * n, (row + 1) * n);
    },
    drop,
    frame() {
      for (const l of layers) for (const row of l.asked) ask(l, row, n);
      // A row asked in two layers is folded once.
      pass += 1;
      for (const l of layers) {
        for (const row of l.asked) {
          if (store.folded[row] === pass) continue;
          store.folded[row] = pass;
          settle(row);
        }
      }
    },
    refold(row) {
      for (const l of layers) if (l.has[row]) ask(l, row, n);
      settle(row);
    },
    fold,
    valueOf: (layer, row) => Array.from(layer.values.subarray(row * n, (row + 1) * n)),
  };
}
