/**
 * Folding an animator call into the calls still waiting for a frame. Every call a frame carries applies in order, so
 * a later pause, resume or scale settles what an earlier one of the same kind would have, unless something ran
 * consumer code between them that could read it.
 *
 * A `play` runs a program, and a `cancel`, `cancelKey` or `cancelAll` runs `onCancel` callbacks and watchers. Any of
 * them can read the animator's state: whether a run or the animator is paused, its time scale. So each is a barrier:
 * a pause, resume or scale call (by id, by key or animator-wide) folds only over calls queued after the last barrier,
 * and a barrier itself is never dropped for a later call, which keeps the order the callbacks run in.
 *
 * Two things still shrink the queue. A `cancel` or `cancelAll` of a play not yet sent drops that play and the calls on
 * its run: the run never starts. And a cancel identical to one already queued, with no play since, is dropped, so a
 * stopped frame loop holds one call per run played and not canceled, one per distinct cancel, and between each two
 * barriers one call per state.
 */
import type { AnimationOp } from './protocol';

type IdOp = Extract<AnimationOp, { id: number }>;

/** Whether `op` runs consumer code: a program, or the callbacks a cancel runs. */
const barrier = (op: AnimationOp): boolean =>
  op.op === 'play' || op.op === 'cancel' || op.op === 'cancelKey' || op.op === 'cancelAll';

const onRun = (op: AnimationOp, id: number): boolean => op.op !== 'play' && 'id' in op && op.id === id;
const toggles = (op: AnimationOp) => op.op === 'pause' || op.op === 'resume';
const keyToggles = (op: AnimationOp) => op.op === 'pauseKey' || op.op === 'resumeKey';
const allToggles = (op: AnimationOp) => op.op === 'pauseAll' || op.op === 'resumeAll';

/** Whether the state call `next` makes the queued `op` moot. */
function supersedes(next: AnimationOp, op: AnimationOp): boolean {
  switch (next.op) {
    case 'pause': case 'resume': return toggles(op) && (op as IdOp).id === next.id;
    case 'scale': return op.op === 'scale' && op.id === next.id;
    case 'pauseKey': case 'resumeKey': return keyToggles(op) && (op as { key: string }).key === next.key;
    case 'pauseAll': case 'resumeAll': return allToggles(op);
    case 'scaleAll': return op.op === 'scaleAll';
    default: return false;
  }
}

/** A queued call: the call itself, or the call with what goes beside it (its time). Anything else in the queue is
 *  a barrier no call folds across. */
export type Foldable = AnimationOp | { op: AnimationOp } | { op?: undefined };

const opOf = (item: Foldable): AnimationOp | null =>
  typeof item.op === 'string' ? item as AnimationOp : item.op ?? null;

/** Whether a cancel the same as `next` is queued with no play after it. */
function repeats(ops: readonly Foldable[], next: AnimationOp): boolean {
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = opOf(ops[i]!);
    if (!op || op.op === 'play') return false;
    if (op.op === next.op && (op as { id?: number }).id === (next as { id?: number }).id
      && (op as { key?: string }).key === (next as { key?: string }).key) return true;
  }
  return false;
}

/** Remove from `ops` each call `drop` says to, keeping the order of the rest. */
function remove(ops: Foldable[], drop: (op: AnimationOp) => boolean): void {
  let kept = 0;
  for (const item of ops) {
    const op = opOf(item);
    if (!op || !drop(op)) ops[kept++] = item;
  }
  ops.length = kept;
}

/** Add `item` to `ops`, dropping what its call makes moot. */
export function foldAnimationOp<T extends Foldable>(ops: T[], item: T): void {
  const next = opOf(item);
  if (!next) { ops.push(item); return; }
  if (next.op === 'cancel' && ops.some((q) => { const op = opOf(q); return op?.op === 'play' && op.id === next.id; })) {
    // The run never starts, so nothing it would have run or been told happens.
    remove(ops, (op) => (op.op === 'play' && op.id === next.id) || onRun(op, next.id));
    return;
  }
  if (next.op === 'cancelAll') {
    const unplayed = new Set(ops.flatMap((q) => { const op = opOf(q); return op?.op === 'play' ? [op.id] : []; }));
    if (unplayed.size > 0) remove(ops, (op) => (op.op === 'play' || 'id' in op) && unplayed.has((op as IdOp).id));
  }
  if (barrier(next)) {
    if (next.op !== 'play' && repeats(ops, next)) return;
    ops.push(item);
    return;
  }
  let from = 0;
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = opOf(ops[i]!);
    if (!op || barrier(op)) { from = i + 1; break; }
  }
  let kept = from;
  for (let i = from; i < ops.length; i++) if (!supersedes(next, opOf(ops[i]!)!)) ops[kept++] = ops[i]!;
  ops.length = kept;
  ops.push(item);
}
