import type { LayoutChild, LayoutContainer } from '@weasel-js/core';
import type { Sequencer } from './sequence';

/** How many `place` calls a batch arrival may spend searching once inserting each at its nearest index fails. */
const SEARCH_BUDGET = 4096;

const withAt = <T,>(list: readonly T[], index: number, item: T): T[] => [
  ...list.slice(0, index),
  item,
  ...list.slice(index),
];

/** The indices of `sequence` the container can hold `child` at, nearest where it is now first; ties go to the
 *  lower index. `spend` hears each `place` call. */
function rankedIndices<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  sequence: ReadonlyArray<LayoutChild<TPose>>,
  child: LayoutChild<TPose>,
  spend: () => void,
): number[] {
  const at = seq.centerOf(child.pose);
  const ranked: { i: number; d: number }[] = [];
  for (let i = 0; i <= sequence.length; i++) {
    spend();
    const pose = seq.place(container, withAt(sequence, i, child))?.get(child.id);
    if (pose === undefined) continue;
    const p = seq.centerOf(pose);
    const d = (p.x - at.x) ** 2 + (p.y - at.y) ** 2;
    if (d < Infinity) ranked.push({ i, d });
  }
  return ranked.sort((a, b) => a.d - b.d || a.i - b.i).map((r) => r.i);
}

/** Each of `joining` inserted into `held` in turn at its nearest index, or null when one finds none. */
function insertNearest<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  held: ReadonlyArray<LayoutChild<TPose>>,
  joining: ReadonlyArray<LayoutChild<TPose>>,
): LayoutChild<TPose>[] | null {
  let sequence = [...held];
  for (const c of joining) {
    const index = rankedIndices(seq, container, sequence, c, () => {})[0];
    if (index === undefined) return null;
    sequence = withAt(sequence, index, c);
  }
  return sequence;
}

/** The first sequence holding every one of `joining`, each tried at its indices nearest first in turn, backing up
 *  when a later one finds none; null when there is none, or none within the search budget. */
function searchInserts<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  held: ReadonlyArray<LayoutChild<TPose>>,
  joining: ReadonlyArray<LayoutChild<TPose>>,
): LayoutChild<TPose>[] | null {
  let spent = 0;
  const spend = () => void spent++;
  const from = (sequence: ReadonlyArray<LayoutChild<TPose>>, k: number): LayoutChild<TPose>[] | null => {
    if (k === joining.length) return [...sequence];
    if (spent >= SEARCH_BUDGET) return null;
    const child = joining[k]!;
    for (const i of rankedIndices(seq, container, sequence, child, spend)) {
      const found = from(withAt(sequence, i, child), k + 1);
      if (found || spent >= SEARCH_BUDGET) return found;
    }
    return null;
  };
  return from(held, 0);
}

/**
 * `held` with `joining` inserted, in order, each at the index that lands it nearest where it was put. When that
 * leaves a later arrival nowhere, earlier ones try their next-nearest indices; null when nothing holds them all.
 */
export function sequenceWithArrivals<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  held: ReadonlyArray<LayoutChild<TPose>>,
  joining: ReadonlyArray<LayoutChild<TPose>>,
): LayoutChild<TPose>[] | null {
  return insertNearest(seq, container, held, joining) ?? searchInserts(seq, container, held, joining);
}
