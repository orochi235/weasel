/**
 * The halves one entry holding a journal's edits records, in the order they were written: what its commit records,
 * and what a save with it open saves.
 */
import { appliedHalves } from './entryOps';
import { inverses } from './replay';
import { isPlain, plainRun, type Halves, type Run } from './runs';
import type { Entry } from './serialized';
import { appliedAs, isInside, isLeftover, type Write, type WriteScope } from './writeLog';

/** One part of what a journal's entry folds together, in the order its stacks hold them: an entry on its undo stack,
 *  or what a journal still open inside it would commit. */
export interface FoldPart {
  halves: Halves & { coalesceKey?: string };
  /** The undo entry it is. */
  entry?: Entry;
  /** The scope of the open journal it is. */
  scope?: WriteScope;
}

/** `runs` stepped `back` or forward, each as a run of its own whose forward half is what that step applies and whose
 *  undo makes the step the other way, in the order they apply. A coalesced run's two halves are different edits, so
 *  its step back is undone by its forward half, not by its base half inverted again. */
export function asSteps(runs: readonly Run[], back: boolean): Run[] {
  return (back ? [...runs].reverse() : runs).map((run) => {
    const ops = back ? inverses(run.baseOps) : [...run.forwardOps];
    if (isPlain(run)) return plainRun(ops);
    const undo = back ? run.forwardOps : inverses(run.baseOps);
    return { forwardOps: ops, baseOps: inverses(undo), pairs: ops.map(() => null) };
  });
}

/** Which of `parts` the write `w`, made in `scope` or inside it, belongs to; undefined for one that belongs to none (an
 *  edit since undone, or one a failed step left). */
function partOf(w: Write, scope: WriteScope, parts: readonly FoldPart[]): number | undefined {
  if (w.scope === scope) {
    const entry = appliedAs(w);
    const k = entry ? parts.findIndex((p) => p.entry === entry) : -1;
    return k < 0 ? undefined : k;
  }
  let child = w.scope;
  while (child.within !== scope) child = child.within!;
  const k = parts.findIndex((p) => p.scope === child);
  return k < 0 ? undefined : k;
}

/** `parts` folded into one entry's halves. With every part's writes one stretch of `scope`'s log, in the order the parts
 *  come, that is the parts end to end, each kept whole, ops that reported a no-op included. Otherwise the halves follow
 *  the log: a part whose writes are one stretch goes in whole at it, and every other write goes in as the step it was. What
 *  a push or a step that threw left in the document is in the log alone, so it goes in even with no parts. */
export function inWriteOrder(scope: WriteScope | undefined, parts: readonly FoldPart[]): Halves & { coalesceKey?: string } {
  const stacked = (): Halves & { coalesceKey?: string } => appliedHalves(parts.map((p) => p.halves));
  if (!scope) return stacked();
  const writes = scope.log.filter((w) => isInside(w.scope, scope));
  const leftovers = writes.some(isLeftover);
  if (parts.length === 0 && !leftovers) return stacked();
  const of = writes.map((w) => partOf(w, scope, parts));
  const first = new Map<number, number>(), last = new Map<number, number>(), count = new Map<number, number>();
  of.forEach((k, i) => {
    if (k === undefined) return;
    if (!first.has(k)) first.set(k, i);
    last.set(k, i);
    count.set(k, (count.get(k) ?? 0) + 1);
  });
  const whole = (k: number): boolean => last.get(k)! - first.get(k)! + 1 === count.get(k);
  const inOrder = of.every((k, i) => k !== undefined && (i === 0 || k >= of[i - 1]!));
  // A part no write is left of (its edits all reported no-ops) has nowhere to go in the log: keep the stacks' order,
  // unless that would lose a leftover.
  if ((first.size < parts.length && !leftovers) || (inOrder && parts.every((_, k) => whole(k)))) return stacked();
  const out: Halves[] = [];
  writes.forEach((w, i) => {
    const k = of[i];
    if (k !== undefined && whole(k)) {
      if (first.get(k) === i) out.push(parts[k]!.halves);
      return;
    }
    const runs = asSteps(w.runs, w.back);
    out.push({ forwardOps: runs.flatMap((r) => r.forwardOps), baseOps: runs.flatMap((r) => r.baseOps), runs });
  });
  // The coalesce key goes only with a commit made of one keyed run, which these parts in another order are not.
  const { coalesceKey: _key, ...halves } = appliedHalves(out);
  return halves;
}
