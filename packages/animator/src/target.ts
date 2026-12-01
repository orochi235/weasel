import { axisIndexes, type AxisRef } from './axisNames';
import { axesOf } from './engine/axes';
import type { HoldStore } from './engine/holdStore';
import type { LaneColumns, LanePlace, Reader } from './engine/lanes';

/** How a target's value maps to the flat numbers an animation moves, and back. */
export interface TargetAxes<T> {
  count: number;
  to(value: T): number[];
  from(axes: ArrayLike<number>): T;
  /** Indexes of axes that are angles in radians. An animation starting from one takes the short
   *  way round to its destination. */
  angles?: readonly number[];
  /** A name for each axis, in the order `to` answers them, for `axes` options to go by. A dot
   *  makes a path: `knee.rotation` is also reached as `knee`, with the joint's other axes. */
  names?: readonly string[];
  /** Each axis's name as its path's steps, joined by dots in `names`: `['spine.001', 'rotation']`,
   *  which `spine` does not reach. Without it, every dot in a name is a step. */
  paths?: readonly (readonly string[])[];
  /** Optional. `value` with `delta` added axis by axis: what `from` answers for `to(value)`
   *  plus `delta`, built with no array between. A read of a moving target goes through it.
   *  `delta` is `count` long and is reused once the call returns: copy what must outlive it. */
  add?(value: T, delta: ArrayLike<number>): T;
  /** Optional. Puts `value`'s axes into `out` from `at`: what `to` answers, with no array
   *  built. `readInto` goes through it. */
  write?(value: T, out: AxisBuffer, at: number): void;
}

/** Somewhere a target's axes are written as numbers. */
export type AxisBuffer = Float64Array | Float32Array | number[];

/** What {@link createTarget} takes. */
export interface TargetOptions<T> {
  /** The committed value: what shows when nothing is animating. */
  get(): T;
  /** Commits a value: an animation's destination as it starts, and where a canceled one stopped. */
  set(value: T): void;
  /** How `T` maps to numbers. Default: a number, an array of numbers, or a plain object whose
   *  fields are all numbers, read from `get()` when the target is made. */
  axes?: TargetAxes<T>;
  /** Called once a frame, after the frame's animations, with the value to show: on every frame
   *  the target is moving, as an animation starts on it or is redirected, and once more as it
   *  comes to rest. Omit for a target whose reader calls `read()` itself. */
  show?(value: T): void;
  /** Called once a frame, after every target that was shown that frame: for a table that
   *  publishes many targets at once. Targets passing the same function share one call. */
  publish?(): void;
}

/**
 * One value an animator can move. Pass it as `target` to `tween`, `spring`, `physics` or `decay`.
 *
 * An animation on a target commits its destination when it starts and contributes only what is
 * left to travel, so several on one target add: a second started mid-flight bends the motion
 * toward its own destination and neither cancels the other.
 */
export interface Target<T> {
  /** The value to show: the committed value plus what every running animation has left to travel. */
  read(): T;
  /**
   * As `read`, as numbers: writes the value's `axisCount` axes into `out` from `at` (default 0),
   * in the order the target's `axes.to` answers them. For a reader of many targets that wants
   * the numbers and no value built for each.
   */
  readInto(out: AxisBuffer, at?: number): void;
  /** How many axes `readInto` writes. */
  readonly axisCount: number;
  /** How its value maps to numbers. */
  readonly axes: TargetAxes<T>;
  /**
   * The indexes of the axes `axes` names, in the order named: what a hold's or a track's `axes`
   * resolves through. A name is one of `axes.names`, or a path over several of them; an index
   * passes through. Throws on a name or an index the target has no axis for.
   */
  axisIndexes(axes: readonly AxisRef<T>[]): number[];
  /** The committed value: what shows once nothing is moving it. */
  committed(): T;
  /** Writes the committed value. Animations moving the target go on adding to the new one; with
   *  none, it is shown (`show`, then `publish`) at once. */
  commit(value: T): void;
  /** Whether any animation is moving it. */
  readonly active: boolean;
  /**
   * Stops every animation moving it. Each commits where it was, so the value on screen stays,
   * unless `commit` is false: then the committed value is left as it stands and the target
   * shows it. Pass false after something else has written the committed value mid-flight.
   */
  stop(opts?: { commit?: boolean }): void;
}

/** The animator moving a target, as the target reaches it. */
export interface TargetOwner {
  /** Cancels every animation on `s`. */
  stop(s: TargetState): void;
  /** The voices kept in `group`'s lane as the last frame read them; null where none is. */
  columns(group: object): LaneColumns | null;
  /** Says `s.adjust` holds something, for the next frame's reading to clear. */
  adjusted(s: TargetState): void;
}

/** What an animator needs of a table of targets, to show its rows in one pass. */
export interface RowTable {
  /** Says row `index` shows something the pass over the table's columns will not give: an
   *  animation started, stopped, or was redirected since the last frame, or it has a hold. */
  mark(index: number): void;
  /** Called once a frame's voices are read: a mark that reading took in is dropped. */
  settle(): void;
  /** Fills every moving row's value on screen from the voices `columns` answers for the
   *  table's rows and for its moves, with the table's holds. */
  fill(columns: (group: object) => LaneColumns | null): void;
  /** An animation's move on row `index`, of which `share` of its voices is the move, per axis.
   *  The pass shows its voices in `place` by how much the row's holds leave of the move. */
  move(index: number, share: readonly number[]): RowMove;
  /** Says what waits beside row `index`'s holds; null for nothing. */
  beside(index: number, value: readonly number[] | null): void;
  /** The holds on the table's rows, made the first time they are asked for. */
  holds(): HoldStore;
  /** The rows in use. */
  rows(): number[];
  /** Fills its rows' values on screen again from the columns the last frame gave it, for new holds. */
  refill(): void;
}

/** An animation's move on a table's row, as the table keeps it for its pass. */
export interface RowMove {
  /** Where its voices run: a lane of the table's moves. */
  readonly place: LanePlace;
  /** Says the share of the move still to show, per axis, has changed. */
  kept(kept: readonly number[]): void;
  leave(): void;
}

/**
 * An animation with a destination on a target: the move its destination made in the committed
 * value is behind the target's holds, which cover it as they cover the committed value, and the
 * rest of its offset shows on top of them.
 */
export interface Behind {
  /** What is left of the move its destination made in the committed value. */
  left(): readonly number[];
  /** Its voices' sum: its whole offset. */
  own(): readonly number[];
  /** The share of each axis of its voices that is that move: 1 where all of it is. */
  readonly share: readonly number[];
  /** The share of that still to show, per axis, once a hold released over it has committed what
   *  showed; null for all of it. */
  kept: number[] | null;
  /** The sum of its voices as the last frame read it, where they run on a subject of their own,
   *  as a table's row's do; null where they run among its target's, in its `slot`. */
  slot: Reader | null;
  /** What that sum has changed by since; null for nothing. */
  adjust: number[] | null;
  /** Its place in its table's moves, for a row of one. */
  move: RowMove | null;
}

/** A run handed to the browser's compositor, as the target it moves reaches it. */
export interface Handoff {
  /** Its axes now, on its own clock, and its velocity in axis units per second where it holds `key`. */
  read(): number[];
  velocity(key: string): number[] | null;
  /** Takes it back to the main thread for the rest of its run, where it adds to what else moves the target. */
  release(): void;
  /** Cancels it, as `Target.stop` does. */
  stop(): void;
  /** The animator it runs on, as `TargetState.owner` names one. */
  readonly owner: TargetOwner;
}

/** What an animator keeps on a target it is moving. */
export interface TargetState<T = unknown> {
  readonly get: () => T;
  readonly set: (value: T) => void;
  readonly show: ((value: T) => void) | undefined;
  readonly publish: (() => void) | undefined;
  readonly axes: TargetAxes<T>;
  /** Writes the committed value's axes into `out` from `at` with no value built, for a target
   *  that keeps them as numbers already; null where `get` and `axes` are the way. */
  write: ((out: AxisBuffer, at: number) => void) | null;
  /** The animator moving it, by its own token; null while none is. */
  owner: TargetOwner | null;
  /** True while its animations are being stopped without committing where they were. */
  discard: boolean;
  /** How many holds stand in for its committed value. */
  held: number;
  /** Where its holds are folded, while it has any: the row of its table, or a store of its own. */
  holds: { readonly store: HoldStore; readonly row: number } | null;
  /** The animations with a destination on it. A destination moves the committed value at once
   *  and the animation shows what is left of that move, so a hold covers it as it covers the
   *  committed value. */
  behind: Behind[];
  /** Whether any of `behind` has a `kept`. */
  dimmed: boolean;
  /** What animations stopped under those holds were showing on top of them: how far a coast
   *  had gone, or what was left of a `from` away from the committed value. It waits here, on
   *  screen, until the holds go or an animation with a destination takes it up. */
  beside: number[] | null;
  /** What animations over many targets, which the table of animations does not file under
   *  this one, do to let it go when it is stopped. */
  parts: Set<() => void>;
  /** Its place in a table of targets, for a row of one. */
  row: { readonly table: RowTable; readonly index: number } | null;
  /** How many animations are moving it. */
  live: number;
  /** The sum of their voices but those of `behind`, as the last frame read it. */
  slot: Reader | null;
  /** What that sum has changed by since: animations started, stopped or redirected. */
  adjust: number[];
  /** The run handed to the compositor that alone moves it; null while none does. */
  handoff: Handoff | null;
  /** Whether its owner has been told `adjust` holds something. */
  stale: boolean;
}

const states = new WeakMap<object, TargetState>();

/** Where a read gathers what a target's animations add for `axes.add`, one per axis count. */
const scratches: (Float64Array | undefined)[] = [];
/** Whether an `axes.add` is running: one that reads another target gets a `delta` of its own. */
let adding = false;

/** How much of the voices of an animation with destination its target shows, on one axis: all
 *  but the share that is its move, which shows by what `cover` of holds leave of it and `kept`
 *  of those released over it. */
export const showing = (share: number, cover: number, kept: number): number =>
  1 - share * (1 - (1 - cover) * kept);

/**
 * Adds into `out` from `at` what `s`'s animations with a destination show past its holds, whose
 * `cover` is from `base`, null where none stand. One whose voices run on a subject of its own
 * adds them by how much of them shows; one whose voices run among `s`'s own, in `slot` at
 * full already, takes off what does not show.
 */
function addMoves<T>(s: TargetState<T>, out: AxisBuffer, at: number, cover: Float64Array | null, base: number): void {
  const n = s.axes.count;
  const { behind } = s;
  for (let j = 0; j < behind.length; j++) {
    const b = behind[j]!;
    const { slot, adjust, kept, share } = b;
    if (slot) {
      for (let i = 0; i < n; i++) {
        const m = slot.cols[slot.at + i]! + (adjust ? adjust[i]! : 0);
        out[at + i] = out[at + i]! + (cover || kept
          ? m * showing(share[i]!, cover ? cover[base + i]! : 0, kept ? kept[i]! : 1)
          : m);
      }
    } else if (cover || kept) {
      const own = b.own();
      for (let i = 0; i < n; i++) {
        out[at + i] = out[at + i]! - own[i]! * (1 - showing(share[i]!, cover ? cover[base + i]! : 0, kept ? kept[i]! : 1));
      }
    }
  }
}

/** Adds into `out` from `at` what `s`'s animations add to what it shows. */
function addMoving<T>(s: TargetState<T>, out: AxisBuffer, at: number): void {
  const n = s.axes.count;
  const { slot, adjust, beside } = s;
  for (let i = 0; i < n; i++) {
    out[at + i] = out[at + i]! + (slot ? slot.cols[slot.at + i]! : 0) + adjust[i]! + (beside ? beside[i]! : 0);
  }
  const h = s.holds;
  if (s.behind.length > 0 && (s.row || h || s.dimmed)) addMoves(s, out, at, h ? h.store.cover : null, h ? h.row * n : 0);
}

/** Puts `s`'s committed value's axes into `out` from `at`. */
export function committedInto<T>(s: TargetState<T>, out: AxisBuffer, at: number): void {
  if (s.write) s.write(out, at);
  else if (s.axes.write) s.axes.write(s.get(), out, at);
  else {
    const a = s.axes.to(s.get());
    for (let i = 0; i < a.length; i++) out[at + i] = a[i]!;
  }
}

/** `committed`'s axes, plus what `s`'s holds add to them, folded again where the committed
 *  value has moved under them. */
function heldAxes<T>(s: TargetState<T>, committed: T): number[] {
  const a = s.axes.to(committed);
  const h = s.holds;
  if (!h) return a;
  const at = h.row * a.length;
  const { store } = h;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === store.at[at + i]) continue;
    store.refold(h.row);
    break;
  }
  for (let i = 0; i < a.length; i++) a[i] = a[i]! + store.delta[at + i]!;
  return a;
}

// Each read below keeps a loop of its own over one kind of array: one loop shared between a
// plain array and a typed one measured slower than building the array it was there to save.

/** The value `s` shows now. */
export function readTarget<T>(s: TargetState<T>): T {
  if (s.handoff) return s.axes.from(s.handoff.read());
  const committed = s.get();
  if (s.live === 0) return committed;
  const { axes } = s;
  // A hold answers how far it is from the committed value, which takes that value's axes to check.
  if (!axes.add || s.holds || s.dimmed) {
    const a = heldAxes(s, committed);
    addMoving(s, a, 0);
    return axes.from(a);
  }
  const n = axes.count;
  const d = adding ? new Float64Array(n) : (scratches[n] ??= new Float64Array(n)).fill(0);
  addMoving(s, d, 0);
  if (adding) return axes.add(committed, d);
  adding = true;
  try { return axes.add(committed, d); } finally { adding = false; }
}

/** The value `s` shows now, as its axes, in `out` from `at`. */
export function readTargetInto<T>(s: TargetState<T>, out: AxisBuffer, at: number): void {
  if (s.handoff) {
    const a = s.handoff.read();
    for (let i = 0; i < a.length; i++) out[at + i] = a[i]!;
    return;
  }
  const committed = s.get();
  const { axes } = s;
  const moving = s.live > 0;
  if (axes.write && !(moving && s.holds)) axes.write(committed, out, at);
  else {
    const a = moving ? heldAxes(s, committed) : axes.to(committed);
    for (let i = 0; i < a.length; i++) out[at + i] = a[i]!;
  }
  if (moving) addMoving(s, out, at);
}

/** Whether `x` is a target `createTarget` made. */
export function isTarget(x: unknown): x is Target<unknown> {
  return typeof x === 'object' && x !== null && states.has(x);
}

/** The state behind a target `createTarget` made. */
export function stateOf<T>(target: Target<T>): TargetState<T> {
  const s = states.get(target);
  if (!s) throw new Error('animator: `target` was not made by createTarget');
  return s as unknown as TargetState<T>;
}

/** Make a {@link Target} over a value the caller owns. */
export function createTarget<T>(opts: TargetOptions<T>): Target<T> {
  const axes = opts.axes ?? (axesOf(opts.get()) as TargetAxes<T> | null);
  if (!axes) {
    throw new Error('createTarget: `axes` is required for a value that is not a number, an array of numbers, or an object of numeric fields');
  }
  const s: TargetState<T> = {
    get: opts.get,
    set: opts.set,
    show: opts.show,
    publish: opts.publish,
    axes,
    write: null,
    owner: null,
    discard: false,
    held: 0,
    holds: null,
    behind: [],
    dimmed: false,
    beside: null,
    parts: new Set(),
    row: null,
    live: 0,
    slot: null,
    adjust: new Array<number>(axes.count).fill(0),
    stale: false,
    handoff: null,
  };
  const target: Target<T> = {
    read: () => readTarget(s),
    readInto: (out, at = 0) => readTargetInto(s, out, at),
    axisCount: axes.count,
    axes,
    axisIndexes: (wanted) => axisIndexes(axes, wanted),
    committed: opts.get,
    commit: (value) => {
      s.handoff?.release();
      opts.set(value);
      // No frame will show it with nothing moving it, so it is shown here, as one coming to rest.
      if (s.live === 0 && s.handoff === null && s.show) { s.show(readTarget(s)); s.publish?.(); }
    },
    get active() { return s.live > 0 || s.handoff !== null; },
    stop(o) {
      if (!s.owner && !s.handoff) return;
      s.discard = o?.commit === false;
      try {
        s.handoff?.stop();
        s.owner?.stop(s as unknown as TargetState);
      } finally { s.discard = false; }
    },
  };
  states.set(target, s as unknown as TargetState);
  return target;
}
