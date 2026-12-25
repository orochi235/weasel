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

/**
 * The indices of a longest strictly rising subsequence of `xs`. Among the longest, the one keeping the least recently
 * moved slots by `stamps` (their kept stamps, sorted descending, compared in turn), so the slot a move takes out is
 * the one that was moved; then the earliest-ending.
 */
function longestInOrder(xs: readonly number[], stamps: readonly number[]): Set<number> {
  const len: number[] = [];
  const prev: number[] = [];
  const kept: number[][] = [];
  let end = -1;
  for (let i = 0; i < xs.length; i += 1) {
    len[i] = 1;
    prev[i] = -1;
    kept[i] = [stamps[i]];
    for (let j = 0; j < i; j += 1) {
      if (xs[j] >= xs[i]) continue;
      const k = withStamp(kept[j], stamps[i]);
      if (len[j] + 1 > len[i] || (len[j] + 1 === len[i] && olderFirst(k, kept[i]))) {
        len[i] = len[j] + 1;
        prev[i] = j;
        kept[i] = k;
      }
    }
    if (end < 0 || len[i] > len[end] || (len[i] === len[end] && olderFirst(kept[i], kept[end]))) end = i;
  }
  const keep = new Set<number>();
  for (let i = end; i >= 0; i = prev[i]) keep.add(i);
  return keep;
}

/** The next step bringing the graph's `live` slots toward the edited `order`, or null once they match. */
export function nextStep(order: readonly Slot[], live: readonly Slot[]): Step | null {
  const stale = live.find((s) => s.removed);
  if (stale) return { kind: 'out', slot: stale };
  // Out now, back in at its place on a later step: every live slot outside the longest run already in
  // `order`'s relative order, so a move takes out only the moved slot and the rest keep sounding.
  const keep = longestInOrder(live.map((s) => order.indexOf(s)), live.map((s) => s.moved));
  const out = live.find((_, k) => !keep.has(k));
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
