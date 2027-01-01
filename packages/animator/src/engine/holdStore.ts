import type { TargetOwner } from '../target';
import { ADD, createFold, MIX, REPLACE, type FoldLayer, type HoldComposite } from './holdFold';

/**
 * One hold on each of any number of a store's rows, its values and weights kept as rows of flat
 * arrays: `values` laid out as the rows' committed values, `weights` one a row. A row's holds
 * are its layers that hold it: alternatives mixed by weight, unless one composites onto those
 * that joined before it.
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
  /** How it lays over the holds that joined the row before it. Default: mixed with them by weight. */
  composite?: HoldComposite;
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
  frame(owner?: TargetOwner): void;
  /** Asks `row`'s sources and folds it against its committed value now. */
  refold(row: number): void;
  /** Folds `row`'s holds against `committed` from `at`, leaving out `skip`: what they add to
   *  each axis into `delta` and the weight holding it into `total`. Asks nothing. */
  fold(row: number, committed: ArrayLike<number>, at: number, skip: HoldLayer | null, delta: number[], total: number[]): void;
  /** `row`'s value in `layer`, as it was last asked or written. */
  valueOf(layer: HoldLayer, row: number): number[];
}

interface Layer extends HoldLayer, FoldLayer {
  values: Float64Array;
  weights: Float64Array;
  has: Uint8Array;
  covers: Uint8Array | null;
  order: Float64Array;
  modes: Uint8Array;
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
    order: new Float64Array(rows), modes: new Uint8Array(rows), covers: null, sources: [], pooled, rows: 0, asked: new Set(),
  };
}

function widenLayer(l: Layer, rows: number, n: number): void {
  l.values = wider(l.values, rows * n);
  l.weights = wider(l.weights, rows);
  l.has = wider(l.has, rows);
  l.order = wider(l.order, rows);
  l.modes = wider(l.modes, rows);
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

interface HoldRowOwners {
  alone(owner: TargetOwner): boolean;
  owns(owner: TargetOwner, row: number): boolean;
}

function sampleRows(
  layers: readonly Layer[], n: number, pass: number, store: { folded: Int32Array }, settle: (row: number) => void,
  owners: HoldRowOwners | undefined, owner: TargetOwner | undefined,
): void {
  if (!owner || !owners || owners.alone(owner)) {
    for (const l of layers) for (const row of l.asked) ask(l, row, n);
    for (const l of layers) for (const row of l.asked) {
      if (store.folded[row] === pass) continue;
      store.folded[row] = pass;
      settle(row);
    }
    return;
  }
  for (const l of layers) for (const row of l.asked) {
    if (owners.owns(owner, row)) ask(l, row, n);
  }
  for (const l of layers) for (const row of l.asked) {
    if (store.folded[row] === pass || !owners.owns(owner, row)) continue;
    store.folded[row] = pass;
    settle(row);
  }
}

/** `read` writes row `row`'s committed value into `out` from `at`. `angles` are the axes that
 *  are angles, where holds meet at the direction they average to; `rotations` the first axis of
 *  each block of four that is a unit quaternion, where they meet along the arcs between them and
 *  `delta` holds the rotation they turn the committed value by, the identity where none holds it. */
export function createHoldStore(
  axes: number, rows: number, read: (row: number, out: Float64Array, at: number) => void,
  angles?: readonly number[], rotations?: readonly number[],
  owners?: HoldRowOwners,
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
    /** How many holds on each row composite onto those under them. */
    stacked: new Int32Array(cap),
  };
  let pass = 0;
  let joins = 0;

  const fold = createFold(n, angle, blocks, () => layers, (row) => store.count[row]!, (row) => store.stacked[row]!);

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
      for (const k of ['count', 'held', 'folded', 'stacked'] as const) store[k] = wider(store[k], cap);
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
      l.order[row] = ++joins;
      l.modes[row] = sources?.composite === 'add' ? ADD : sources?.composite === 'replace' ? REPLACE : MIX;
      if (l.modes[row] !== MIX) store.stacked[row]! += 1;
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
      if (l.modes[row] !== MIX) store.stacked[row]! -= 1;
      l.modes[row] = MIX;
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
    frame(owner) {
      sampleRows(layers, n, ++pass, store, settle, owners, owner);
    },
    refold(row) {
      for (const l of layers) if (l.has[row]) ask(l, row, n);
      settle(row);
    },
    fold,
    valueOf: (layer, row) => Array.from(layer.values.subarray(row * n, (row + 1) * n)),
  };
}
