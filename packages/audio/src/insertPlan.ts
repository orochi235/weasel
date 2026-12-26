import type { Slot } from './insertSlot';

/** One crossfade: take a slot out of the graph, or splice one in at `at`. */
export type Step =
  | { kind: 'out'; slot: Slot }
  | { kind: 'in'; slot: Slot; at: number };

/** Desc-sorted `a` before desc-sorted `b`, of equal length: the one whose most recent stamp is older. */
function olderFirst(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}

/** `xs` with `x` inserted, kept sorted descending. */
function withStamp(xs: readonly number[], x: number): number[] {
  const out = [...xs];
  let i = 0;
  while (i < out.length && out[i] >= x) i += 1;
  out.splice(i, 0, x);
  return out;
}

/** How good a run already in order is: unmoved slots it keeps first, then its length, then (by `olderFirst`) how long
 *  ago the moved slots it keeps were moved. */
interface Run { unmoved: number; len: number; kept: number[] }

/** Whether run `a` beats run `b`. */
function beats(a: Run, b: Run): boolean {
  if (a.unmoved !== b.unmoved) return a.unmoved > b.unmoved;
  if (a.len !== b.len) return a.len > b.len;
  return olderFirst(a.kept, b.kept);
}

/**
 * The indices of a strictly rising subsequence of `xs` to keep in the graph. Unmoved slots (stamp 0) are always in
 * relative order already, so the best run keeps every one of them, and only moved slots that do not fit come out:
 * the run keeping the most unmoved slots first, then the longest, then the one keeping the least recently moved slots
 * by `stamps` (their kept stamps, sorted descending, compared in turn); then the earliest-ending.
 */
function longestInOrder(xs: readonly number[], stamps: readonly number[]): Set<number> {
  // Already in order, as a chain is between edits and while a rack is restored by `add`: the whole list keeps every
  // unmoved slot and is the longest run there is, so nothing needs scoring, which costs time cubic in its length.
  let rising = true;
  for (let i = 1; i < xs.length && rising; i += 1) rising = xs[i - 1] < xs[i];
  if (rising) return new Set(xs.keys());
  const runs: Run[] = [];
  const prev: number[] = [];
  let end = -1;
  for (let i = 0; i < xs.length; i += 1) {
    const own = stamps[i] === 0 ? 1 : 0;
    runs[i] = { unmoved: own, len: 1, kept: [stamps[i]] };
    prev[i] = -1;
    for (let j = 0; j < i; j += 1) {
      if (xs[j] >= xs[i]) continue;
      const r = { unmoved: runs[j].unmoved + own, len: runs[j].len + 1, kept: withStamp(runs[j].kept, stamps[i]) };
      if (beats(r, runs[i])) {
        runs[i] = r;
        prev[i] = j;
      }
    }
    if (end < 0 || beats(runs[i], runs[end])) end = i;
  }
  const keep = new Set<number>();
  for (let i = end; i >= 0; i = prev[i]) keep.add(i);
  return keep;
}

/** The next step bringing the graph's `live` slots toward the edited `order`, or null once they match. */
export function nextStep(order: readonly Slot[], live: readonly Slot[]): Step | null {
  const stale = live.find((s) => s.removed);
  if (stale) return { kind: 'out', slot: stale };
  // Out now, back in at its place on a later step: every live slot outside the run kept in `order`'s relative order,
  // so a move takes out only moved slots and every slot nobody moved keeps sounding.
  const keep = longestInOrder(live.map((s) => order.indexOf(s)), live.map((s) => s.moved));
  // Every slot outside the run was moved, so the stamps decide which leaves first: the most recently moved.
  let out: Slot | null = null;
  for (let k = 0; k < live.length; k += 1) {
    if (!keep.has(k) && (out === null || live[k].moved > out.moved)) out = live[k];
  }
  if (out) return { kind: 'out', slot: out };
  const i = order.findIndex((s) => !live.includes(s));
  if (i < 0) return null;
  let at = 0;
  for (let j = i - 1; j >= 0; j -= 1) {
    const k = live.indexOf(order[j]);
    if (k >= 0) { at = k + 1; break; }
  }
  return { kind: 'in', slot: order[i], at };
}
