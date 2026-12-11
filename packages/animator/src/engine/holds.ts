import { lerp, wrapAngle } from '@weasel-js/geom';
import { axisIndexes } from '../axisNames';
import { committedInto, type TargetState } from '../target';
import type { AnimationContext } from './context';
import { createHoldStore, type HoldLayer, type HoldSources, type HoldStore } from './holdStore';
import type { HoldComposite } from '../targetTypes';
import { absorb, axesFor, setBeside } from './offsets';
import { applyOffset, invertOffset, offsetBetween, rotationBlocks, zeroOffset } from './offsetMath';

/** What {@link openHold} takes. */
export interface HoldSource<T> {
  target: TargetState<T>;
  /** The value to show in place of the committed one, read whenever the target is. */
  value(): T;
  /** Its share among the target's holds, read as `value` is. */
  weight(): number;
  /** The axes it holds, by index or by the target's names for them. Default: all of them. */
  axes?: readonly (number | string)[];
  /** True where `value` and `weight` answer the same until `touch` says otherwise. A target
   *  whose holds are all so is read again only when touched, or when its committed value moves. */
  fixed?: boolean;
  /** How it lays over the target's holds before it. Default: mixed with them by weight. */
  composite?: HoldComposite;
  /** Hears the first throw from `value` or `weight` as the hold is read; from then the hold
   *  weighs nothing. Without it the throw goes on to whoever read the target. */
  onError?(error: unknown): void;
}

/** A hold on its target, apart from any row on the animator's table. */
export interface OpenHold {
  /** Says `value` or `weight` changed outside a frame's own reading of them. */
  touch(): void;
  /** Takes the hold off the target. With `commit`, the committed value moves so that what the
   *  target shows stays where it was. */
  leave(commit: boolean): void;
}

/** Where `s`'s holds are folded: its table's store, for a row of one, or a store of its own. */
export function holdsOf(s: TargetState): { readonly store: HoldStore; readonly row: number } {
  if (s.holds) return s.holds;
  if (s.row) return (s.holds = { store: s.row.table.holds(), row: s.row.index });
  const store = createHoldStore(s.axes.count, 1, (_, out, at) => committedInto(s, out, at), s.axes.angles, s.axes.rotations);
  return (s.holds = { store, row: 0 });
}

/** Where the holds on `s` are folded, what they show against `committed`, with and without
 *  the hold `skip`. */
function both(s: TargetState, skip: HoldLayer, committed: readonly number[]) {
  const { store, row } = s.holds!;
  const n = committed.length;
  const all = { delta: new Array<number>(n), total: new Array<number>(n) };
  const rest = { delta: new Array<number>(n), total: new Array<number>(n) };
  store.fold(row, committed, 0, null, all.delta, all.total);
  store.fold(row, committed, 0, skip, rest.delta, rest.total);
  return { all, rest, own: store.valueOf(skip, row), weighs: skip.weights[row]! > 0, skip };
}

/** The share of a target left to its committed value below which a release that commits stops
 *  keeping what shows exactly, so the committed value moves at most 1 / this times as far. */
const NEARLY_COVERED = 0.01;

/** How far the committed value moves as `leaving` goes, so the target shows what it did. */
function settle(
  s: TargetState, f: ReturnType<typeof both>, covers: Uint8Array | null, committed: readonly number[], adds: boolean,
): number[] {
  const { all, rest, own, weighs } = f;
  const angles = s.axes.angles ?? [];
  const d = committed.map((c, a) => {
    if (covers && !covers[a]) return 0;
    // An added hold's share moves the committed value by what it added, whatever covers it.
    if (adds) return all.delta[a]! - rest.delta[a]!;
    // Holds that cover the committed value outright leave it nothing to show: it takes this one's,
    // unless this one weighs nothing, and so showed nothing and was never asked its value.
    const takes = !weighs ? 0 : angles.includes(a) ? wrapAngle(own[a]! - c) : own[a]! - c;
    const open = 1 - rest.total[a]!;
    if (open < 1e-9) return takes;
    const keeps = (all.delta[a]! - rest.delta[a]!) / Math.max(open, NEARLY_COVERED);
    // Where the committed value barely shows, keeping what shows would fling it far off: ease into taking this one's.
    return open >= NEARLY_COVERED ? keeps : lerp(takes, keeps, open / NEARLY_COVERED);
  });
  const blocks = rotationBlocks(s.axes);
  if (blocks) settleTurns(s, f, blocks, covers, committed, d);
  return d;
}

/**
 * `settle` on each rotation in `blocks`, into `d`. What shows is `all ⊗ committed`; the committed
 * value moves to the `c` the other holds, folded against it, show the same at: `rest(c) ⊗ c`.
 * Their fold slerps, so `c` is found by turning it back by `rest(c)` until it stops moving, which
 * it does while they cover less than all of it.
 */
function settleTurns(
  s: TargetState, f: ReturnType<typeof both>, blocks: Int32Array, covers: Uint8Array | null,
  committed: readonly number[], d: number[],
): void {
  const { all, rest, own, weighs, skip } = f;
  const ax = s.axes;
  const shown = applyOffset(ax, committed, all.delta);
  const still = zeroOffset(ax);
  for (const at of blocks) {
    const put = (from: readonly number[]): void => { for (let i = at; i < at + 4; i++) d[i] = from[i]!; };
    if ((covers && !covers[at]) || (rest.total[at]! >= 1 - 1e-9 && !weighs)) { put(still); continue; }
    if (rest.total[at]! >= 1 - 1e-9) { put(offsetBetween(ax, own, committed)); continue; }
    const { store, row } = s.holds!;
    const n = committed.length;
    const delta = new Array<number>(n);
    const total = new Array<number>(n);
    let c = committed.slice();
    for (let k = 0; k < 32; k++) {
      store.fold(row, c, 0, skip, delta, total);
      const next = applyOffset(ax, shown, invertOffset(ax, delta));
      let moved = 0;
      for (let i = at; i < at + 4; i++) moved = Math.max(moved, Math.abs(next[i]! - c[i]!));
      c = next;
      if (moved < 1e-12) break;
    }
    put(offsetBetween(ax, c, committed));
  }
}

/**
 * Keeps what shows of each move behind `s`'s holds as their weights go from `before` to
 * `after` on a release that commits: a hold that covered a share of a move takes that share
 * with it, so the move goes on as far as it was showing and no further.
 */
function dim(s: TargetState, before: readonly number[], after: readonly number[]): void {
  for (const b of s.behind) {
    for (let a = 0; a < before.length; a++) {
      const open = 1 - Math.min(after[a]!, 1);
      const was = 1 - Math.min(before[a]!, 1);
      if (open < 1e-9 || open === was) continue;
      b.kept ??= new Array<number>(before.length).fill(1);
      b.kept[a] = (b.kept[a]! * was) / open;
      s.dimmed = true;
    }
    if (b.kept) b.move?.kept(b.kept);
  }
}

export function coverOf(wanted: readonly (number | string)[] | undefined, axes: TargetState['axes']): Uint8Array | null {
  if (!wanted) return null;
  const covers = new Uint8Array(axes.count);
  for (const a of axisIndexes(axes, wanted)) covers[a] = 1;
  // Half a quaternion is no rotation: a hold takes a block whole or not at all.
  for (const at of rotationBlocks(axes) ?? []) {
    const some = covers[at]! + covers[at + 1]! + covers[at + 2]! + covers[at + 3]!;
    if (some !== 0 && some !== 4) throw new Error(`animator: a hold covers part of the rotation at axis ${at}; name all four of its axes or none`);
  }
  return covers;
}

/** Puts a hold on `s` in `layer` of the store its holds fold in. The caller folds it in. */
export function enterHold(
  ctx: AnimationContext, s: TargetState, layer: (store: HoldStore, row: number) => HoldLayer, sources: HoldSources,
): { store: HoldStore; row: number; layer: HoldLayer } {
  ctx.targets.attach(s);
  s.held += 1;
  const { store, row } = holdsOf(s);
  const l = layer(store, row);
  store.join(l, row, sources);
  ctx.targets.holding(store, 1);
  return { store, row, layer: l };
}

/** Takes `s`'s hold in `layer` off it. With `commit`, the committed value moves so that what
 *  `s` shows stays where it was. The caller shows what is left. */
export function leaveHold(
  ctx: AnimationContext, s: TargetState, layer: HoldLayer, covers: Uint8Array | null, commit: boolean, adds = false,
): void {
  const { store, row } = s.holds!;
  // A setter that throws as it commits still takes the hold off the target.
  try {
    try {
      if (commit && !s.discard) {
        store.refold(row);
        const committed = s.axes.to(s.get());
        const f = both(s, layer, committed);
        absorb(s, settle(s, f, covers, committed, adds));
        dim(s, f.all.total, f.rest.total);
      }
    } finally {
      store.part(layer, row);
      ctx.targets.holding(store, -1);
      s.held -= 1;
      if (s.held === 0) s.holds = null;
      // Nothing stands in front of the committed value now, so it takes what waited beside it.
      const beside = s.held === 0 ? s.beside : null;
      if (beside) {
        setBeside(s, null);
        absorb(s, beside);
      }
    }
  } finally {
    ctx.targets.detach(s);
  }
}

/** Throws where a hold of `value` over `axes` on `s` would be refused as it opens; answers the
 *  axes it covers. */
export function checkHold(
  ctx: AnimationContext, s: TargetState, value: unknown, axes: readonly (number | string)[] | undefined,
): Uint8Array | null {
  ctx.targets.check(s);
  axesFor(s.axes, value, 'value');
  return coverOf(axes, s.axes);
}

/** Holds a value on a target: it shows `value` where the committed value would show. */
export function openHold<T>(ctx: AnimationContext, o: HoldSource<T>): OpenHold {
  const s = o.target;
  const ax = s.axes;
  const state = s as unknown as TargetState;
  const covers = checkHold(ctx, state, o.value(), o.axes);
  const adds = o.composite === 'add';
  // Read as `value` is, so a weight that throws as the hold opens goes to whoever opened it.
  o.weight();
  state.handoff?.release();
  let gone = false;
  let broken = false;
  const fail = (error: unknown): void => {
    if (!o.onError) throw error;
    if (!broken) o.onError(error);
    broken = true;
  };
  const write = ax.write
    ? (out: Float64Array, at: number) => ax.write!(o.value(), out, at)
    : (out: Float64Array, at: number) => out.set(ax.to(o.value()), at);
  const { layer } = enterHold(ctx, state, (store, row) => store.free(row), {
    value: (out, at) => {
      if (broken) return false;
      try { write(out, at); return true; } catch (error) { fail(error); return false; }
    },
    weight: () => {
      if (broken) return 0;
      try { return o.weight(); } catch (error) { fail(error); return 0; }
    },
    covers,
    fixed: o.fixed === true,
    composite: o.composite,
  });
  try {
    ctx.touch(state, true);
  } catch (error) {
    leaveHold(ctx, state, layer, covers, false, adds);
    throw error;
  }

  const leave = (commit: boolean): void => {
    if (gone) return;
    gone = true;
    state.parts.delete(stop);
    try {
      leaveHold(ctx, state, layer, covers, commit, adds);
    } finally {
      ctx.touch(state, true);
    }
  };
  // Whatever stops the target (its `stop`, its row's removal, a `show` that throws) lets go of it.
  const stop = (): void => leave(true);
  state.parts.add(stop);
  return { touch: () => { if (!gone) ctx.touch(state); }, leave };
}
