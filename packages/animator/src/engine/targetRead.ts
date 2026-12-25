import { applyOffset, composeOffsets, invertOffset, rotationBlocks, turnInto } from './offsetMath';
import type { AxisBuffer, TargetAxes, TargetState } from '../target';

/** How a target's value on screen is read from its committed value, its holds, and the voices of
 *  the animations moving it. */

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
  const blocks = rotationBlocks(s.axes as TargetAxes<unknown>);
  if (blocks) { addTurning(s, blocks, out, at); return; }
  const n = s.axes.count;
  const { slot, adjust, beside } = s;
  for (let i = 0; i < n; i++) {
    out[at + i] = out[at + i]! + (slot ? slot.cols[slot.at + i]! : 0) + adjust[i]! + (beside ? beside[i]! : 0);
  }
  const h = s.holds;
  if (s.behind.length > 0 && (s.row || h || s.dimmed)) addMoves(s, out, at, h ? h.store.cover : null, h ? h.row * n : 0);
}

/** The block-by-block part of {@link addMoving} for a target with rotations: each offset turns
 *  what `out` holds, `slot ⊗ adjust ⊗ moves ⊗ beside ⊗ committed`, where its plain axes add. */
function addTurning<T>(s: TargetState<T>, blocks: Int32Array, out: AxisBuffer, at: number): void {
  const ax = s.axes as TargetAxes<unknown>;
  // What `out` holds on each rotation before the plain axes add, put back after them. A read
  // nested in this one, through `own()`, takes an array of its own.
  const held = turning ? new Float64Array(blocks.length * 4) : heldScratch(blocks.length * 4);
  for (let k = 0; k < blocks.length; k++) for (let i = 0; i < 4; i++) held[k * 4 + i] = out[at + blocks[k]! + i]!;
  const was = turning;
  turning = true;
  try {
    turnAll(s, ax, blocks, held, out, at);
  } finally {
    turning = was;
  }
}

let heldBuf = new Float64Array(8);
let turning = false;
const heldScratch = (size: number): Float64Array =>
  heldBuf.length >= size ? heldBuf : (heldBuf = new Float64Array(size));

function turnAll<T>(
  s: TargetState<T>, ax: TargetAxes<unknown>, blocks: Int32Array, held: Float64Array, out: AxisBuffer, at: number,
): void {
  const n = ax.count;
  const { slot, adjust, beside } = s;
  for (let i = 0; i < n; i++) {
    out[at + i] = out[at + i]! + (slot ? slot.cols[slot.at + i]! : 0) + adjust[i]! + (beside ? beside[i]! : 0);
  }
  const h = s.holds;
  const cover = h ? h.store.cover : null;
  const base = h ? h.row * n : 0;
  if (s.behind.length > 0 && (s.row || h || s.dimmed)) addMoves(s, out, at, cover, base);
  for (let k = 0; k < blocks.length; k++) for (let i = 0; i < 4; i++) out[at + blocks[k]! + i] = held[k * 4 + i]!;
  if (beside) turnInto(blocks, out, at, beside, 0);
  if (s.behind.length > 0 && (s.row || h || s.dimmed)) {
    for (const mv of s.behind) {
      for (const b of blocks) {
        const one = Int32Array.of(b);
        const w = showing(mv.share[b]!, cover ? cover[base + b]! : 0, mv.kept ? mv.kept[b]! : 1);
        if (mv.slot) {
          const m = Array.from(mv.slot.cols.subarray(mv.slot.at, mv.slot.at + n));
          turnInto(one, out, at, mv.adjust ? composeOffsets(ax, m, mv.adjust) : m, 0, w);
        } else if (w !== 1) {
          // Its voices are in `slot` at full: what does not show of them comes off.
          turnInto(one, out, at, invertOffset(ax, mv.own()), 0, 1 - w);
        }
      }
    }
  }
  turnInto(blocks, out, at, adjust, 0);
  if (slot) turnInto(blocks, out, at, slot.cols, slot.at);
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
  const blocks = rotationBlocks(s.axes as TargetAxes<unknown>);
  if (blocks) return applyOffset(s.axes as TargetAxes<unknown>, a, Array.from(store.delta.subarray(at, at + a.length)));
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
  if (!axes.add || s.holds || s.dimmed || axes.rotations?.length) {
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

/** Where a moving target's read into a `Float32Array` gathers in double precision, one per axis count. */
const gathers: (Float64Array | undefined)[] = [];
/** Whether a read is gathering: one a getter or an `axes` function nests in it gets an array of its own. */
let gathering = false;

/** The value `s` shows now, as its axes, in `out` from `at`. A moving target read into a
 *  `Float32Array` is gathered in double precision and rounded once, as `read()` would answer it. */
export function readTargetInto<T>(s: TargetState<T>, out: AxisBuffer, at: number): void {
  if (s.handoff) {
    const a = s.handoff.read();
    for (let i = 0; i < a.length; i++) out[at + i] = a[i]!;
    return;
  }
  if (!(s.live > 0 && out instanceof Float32Array)) { gatherInto(s, out, at); return; }
  const n = s.axes.count;
  const was = gathering;
  const d = was ? new Float64Array(n) : (gathers[n] ??= new Float64Array(n));
  gathering = true;
  try {
    gatherInto(s, d, 0);
  } finally {
    gathering = was;
  }
  for (let i = 0; i < n; i++) out[at + i] = d[i]!;
}

/** {@link readTargetInto} past a handoff, written into `out` as it goes. */
function gatherInto<T>(s: TargetState<T>, out: AxisBuffer, at: number): void {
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
