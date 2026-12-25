import type { LayoutChild, LayoutContainer } from '@weasel-js/core';
import type { Sequencer } from './sequence';

/** How many `place` calls a batch arrival may spend searching once inserting each at its nearest index fails. */
const SEARCH_BUDGET = 4096;

const withAt = <T,>(list: readonly T[], index: number, item: T): T[] => [
  ...list.slice(0, index),
  item,
  ...list.slice(index),
];

/** What one scan of a child's indices found: those the container holds it at, nearest where it is now first (ties to
 *  the lower index), and the rest in index order. */
interface Ranked {
  held: number[];
  refused: number[];
}

/** `sequence`'s indices for `child`, ranked, each costing one `place` call from `budget`, the scan ending when it is
 *  spent. */
function rankedIndices<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  sequence: ReadonlyArray<LayoutChild<TPose>>,
  child: LayoutChild<TPose>,
  budget: { left: number },
): Ranked {
  const at = seq.centerOf(child.pose);
  const ranked: { i: number; d: number }[] = [];
  const refused: number[] = [];
  for (let i = 0; i <= sequence.length && budget.left > 0; i++) {
    budget.left--;
    const pose = seq.place(container, withAt(sequence, i, child))?.get(child.id);
    const p = pose === undefined ? undefined : seq.centerOf(pose);
    const d = p === undefined ? Infinity : (p.x - at.x) ** 2 + (p.y - at.y) ** 2;
    if (d < Infinity) ranked.push({ i, d });
    else refused.push(i);
  }
  return { held: ranked.sort((a, b) => a.d - b.d || a.i - b.i).map((r) => r.i), refused };
}

/** Each of `joining` inserted into `held` in turn at its nearest index, or null when one finds none. */
function insertNearest<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  held: ReadonlyArray<LayoutChild<TPose>>,
  joining: ReadonlyArray<LayoutChild<TPose>>,
): LayoutChild<TPose>[] | null {
  let sequence = [...held];
  const unbounded = { left: Infinity };
  for (const c of joining) {
    const index = rankedIndices(seq, container, sequence, c, unbounded).held[0];
    if (index === undefined) return null;
    sequence = withAt(sequence, index, c);
  }
  return sequence;
}

/**
 * The first sequence holding every one of `joining`, found by trying each arrival but the last at every index, those
 * the container holds it at nearest first and then the rest, and backing up when the last finds none. Only the
 * complete sequence has to be held: shelving is not monotone, so a later arrival can make room an earlier one
 * lacked. Null when there is none within {@link SEARCH_BUDGET} `place` calls, and for a single arrival, which
 * {@link insertNearest} has already tried at every index.
 */
function searchInserts<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  held: ReadonlyArray<LayoutChild<TPose>>,
  joining: ReadonlyArray<LayoutChild<TPose>>,
): LayoutChild<TPose>[] | null {
  if (joining.length < 2) return null;
  const budget = { left: SEARCH_BUDGET };
  const from = (sequence: ReadonlyArray<LayoutChild<TPose>>, k: number): LayoutChild<TPose>[] | null => {
    const child = joining[k]!;
    const ranked = rankedIndices(seq, container, sequence, child, budget);
    // The last arrival completes the sequence, so an index the container holds it at, even one found in a scan the
    // budget cut short, is an answer.
    if (k === joining.length - 1) return ranked.held.length > 0 ? withAt(sequence, ranked.held[0]!, child) : null;
    for (const i of [...ranked.held, ...ranked.refused]) {
      if (budget.left <= 0) return null;
      const found = from(withAt(sequence, i, child), k + 1);
      if (found) return found;
    }
    return null;
  };
  return from(held, 0);
}

/**
 * `held` with `joining` inserted, in order, each at the index that lands it nearest where it was put. When that
 * leaves a later arrival nowhere, earlier ones try their other indices, even those the container refuses them at
 * before the rest arrive; null when nothing holds them all within the search budget.
 */
export function sequenceWithArrivals<TPose>(
  seq: Sequencer<TPose>,
  container: LayoutContainer,
  held: ReadonlyArray<LayoutChild<TPose>>,
  joining: ReadonlyArray<LayoutChild<TPose>>,
): LayoutChild<TPose>[] | null {
  return insertNearest(seq, container, held, joining) ?? searchInserts(seq, container, held, joining);
}
