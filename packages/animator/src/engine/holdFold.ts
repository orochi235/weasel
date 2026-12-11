import { add, angle as angleChannel, quat, role, sum, vec, type Channel, type RoleFold } from '@msb235/blits';

import type { HoldComposite } from '../targetTypes';

export type { HoldComposite };

/** A hold's {@link HoldComposite} as a layer keeps it per row. */
export const MIX = 0;
export const REPLACE = 1;
export const ADD = 2;

/** What a fold reads of a layer. */
export interface FoldLayer {
  readonly values: Float64Array;
  readonly weights: Float64Array;
  readonly has: Uint8Array;
  /** Row `r`'s held axes at `r * axes`, nonzero at each; null while every row holds all. */
  readonly covers: Uint8Array | null;
  /** When row `r` joined the layer, against the store's other joins. */
  readonly order: Float64Array;
  /** Row `r`'s composite: {@link MIX}, {@link REPLACE} or {@link ADD}. */
  readonly modes: Uint8Array;
}

/** Folds `row`'s holds against `committed` from `at`, as `HoldStore.fold` does. */
export type Fold = (
  row: number, committed: ArrayLike<number>, at: number, skip: object | null, delta: number[], total: number[],
) => void;

const share = (w: number): number => (w > 0 ? Math.min(w, 1) : 0);

/** How a row's mixing holds fold: as members of one blits role over an `axes`-wide channel, so they
 *  are alternatives. Each axis takes `w / max(1, total)` of each hold's distance from the
 *  committed value, and an angle meets the others at the direction they average to, the short
 *  way round. */
function holdRole(n: number, angle: Uint8Array): RoleFold {
  const turn = angle.some((a) => a) ? angleChannel({ turn: 2 * Math.PI }) : null;
  const each: Channel<number>[] = Array.from({ length: n }, (_, a) => (angle[a] ? turn! : sum()));
  return role(vec(each) as unknown as Channel<number[]>);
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

/** Folds a row's holds against a committed value: the row's layers among `layersOf()`, `countOf(row)`
 *  of them, and each rotation in `blocks` through `role(quat())`, every hold an alternative there. A row
 *  with no hold that composites (`stackedOf(row)` 0) folds through one role over its axes; one with any
 *  folds its holds in the order they joined, each run of mixing holds through that role and each adding
 *  hold through blits' `add`, onto what the holds before it show. */
export function createFold(
  n: number, angle: Uint8Array, blocks: Int32Array | null, layersOf: () => readonly FoldLayer[],
  countOf: (row: number) => number, stackedOf: (row: number) => number,
): Fold {
  const turnFold = blocks ? role(quat()) : null;
  const holdFold = holdRole(n, angle);
  const addFold = role(vec(Array.from({ length: n }, () => add())) as unknown as Channel<number[]>);
  /** One row's holds as `holdFold` reads them, axis by axis: grown to the most a row has had. */
  let values = new Float64Array(n);
  let weights = new Float64Array(n);
  const out = new Float64Array(n);
  const taken = new Float64Array(n);
  /** A row's layers in the order they joined it, for a row whose holds composite. */
  let ordered: FoldLayer[] = [];
  const shown = new Float64Array(n);
  const open = new Float64Array(n);

  const grow = (k: number): void => {
    if (values.length >= k * n) return;
    values = new Float64Array(k * n);
    weights = new Float64Array(k * n);
  };

  /** Writes member `m` of `k` from `l`'s row at `from`: its distance from `base` (or its own value where
   *  `base` is null) and its weight, axis by axis. */
  const member = (l: FoldLayer, from: number, w: number, base: ArrayLike<number> | null, at: number, k: number, m: number): void => {
    for (let a = 0; a < n; a++) {
      values[a * k + m] = base ? l.values[from + a]! - base[at + a]! : l.values[from + a]!;
      weights[a * k + m] = l.covers && !l.covers[from + a] ? 0 : w;
    }
  };

  const turns = (row: number, committed: ArrayLike<number>, at: number, skip: object | null, k: number, delta: number[]): void => {
    if (!blocks) return;
    let m = 0;
    for (const l of layersOf()) {
      if (!l.has[row]) continue;
      const w = l === skip ? 0 : share(l.weights[row]!);
      for (const b of blocks) {
        heldTurn(l.values, row * n + b, committed, at + b, values, b * k + m, k);
        for (let i = 0; i < 4; i++) weights[(b + i) * k + m] = l.covers && !l.covers[row * n + b] ? 0 : w;
      }
      m++;
    }
    for (const b of blocks) {
      // Laid out axis by axis, a block's members are role(quat())'s own layout from `b * k`.
      turnFold!(values.subarray(b * k), weights.subarray(b * k), m, out, b, taken, b);
      for (let i = 0; i < 4; i++) delta[b + i] = taken[b]! > 0 ? out[b + i]! : i === 3 ? 1 : 0;
    }
  };

  const stacked: Fold = (row, committed, at, skip, delta, total) => {
    const k = countOf(row);
    grow(k);
    ordered.length = 0;
    for (const l of layersOf()) if (l.has[row]) ordered.push(l);
    ordered = ordered.sort((x, y) => x.order[row]! - y.order[row]!);
    for (let a = 0; a < n; a++) {
      delta[a] = 0;
      open[a] = 1;
    }
    let i = 0;
    while (i < ordered.length) {
      const mode = ordered[i]!.modes[row]!;
      // A run of mixing holds folds as one role; a replacing or adding hold is a run of its own.
      let j = i + 1;
      if (mode === MIX) while (j < ordered.length && ordered[j]!.modes[row] === MIX) j++;
      for (let a = 0; a < n; a++) shown[a] = committed[at + a]! + delta[a]!;
      const m = j - i;
      for (let x = 0; x < m; x++) {
        const l = ordered[i + x]!;
        member(l, row * n, l === skip ? 0 : share(l.weights[row]!), mode === ADD ? null : shown, 0, m, x);
      }
      (mode === ADD ? addFold : holdFold)(values, weights, m, out, 0, taken, 0);
      for (let a = 0; a < n; a++) {
        if (!(taken[a]! > 0)) continue;
        delta[a] += out[a]!;
        // What an added hold adds leaves what is under it showing.
        if (mode !== ADD) open[a] *= 1 - Math.min(taken[a]!, 1);
      }
      i = j;
    }
    for (let a = 0; a < n; a++) total[a] = 1 - open[a]!;
    turns(row, committed, at, skip, k, delta);
  };

  // Written out apart from `stacked`, through no helper: the fold every hold takes, and a frame's hottest loop.
  return (row, committed, at, skip, delta, total) => {
    if (stackedOf(row) > 0) {
      stacked(row, committed, at, skip, delta, total);
      return;
    }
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
