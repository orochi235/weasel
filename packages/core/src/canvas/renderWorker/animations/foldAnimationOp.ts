import type { AnimationOp, FrameTime } from '../wire/protocol';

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
export type Foldable = AnimationOp | { op: AnimationOp; at?: FrameTime } | { op?: undefined; at?: FrameTime };

const opOf = (item: Foldable): AnimationOp | null =>
  typeof item.op === 'string' ? item as AnimationOp : item.op ?? null;

const stampOf = (item: Foldable): FrameTime | undefined => 'at' in item ? item.at : undefined;

export function sameTime(a: FrameTime | undefined, b: FrameTime | undefined): boolean {
  if (!a || !b) return a === b;
  return 'time' in a
    ? 'time' in b && a.time === b.time
    : !('time' in b) && a.elapsed === b.elapsed && a.rate === b.rate;
}

function repeatsCancel(ops: readonly Foldable[], item: Foldable, id: number): boolean {
  for (let i = ops.length - 1; i >= 0; i--) {
    const queued = ops[i]!;
    const op = opOf(queued);
    if (!op || op.op === 'play' || !sameTime(stampOf(queued), stampOf(item))) return false;
    if (op.op === 'cancel' && op.id === id) return true;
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

/** Fold only unobservable calls: each distinct time can advance the animator, and each play
 *  or cancel can run consumer code. A play abandoned before sending never runs. */
export function foldAnimationOp<T extends Foldable>(ops: T[], item: T, delivery: 'unsent' | 'sent' = 'unsent'): void {
  const next = opOf(item);
  if (!next || delivery === 'sent') { ops.push(item); return; }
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
    if (next.op === 'cancel' && repeatsCancel(ops, item, next.id)) return;
    ops.push(item);
    return;
  }
  let from = 0;
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = opOf(ops[i]!);
    if (!op || barrier(op) || !sameTime(stampOf(ops[i]!), stampOf(item))) { from = i + 1; break; }
  }
  let kept = from;
  for (let i = from; i < ops.length; i++) if (!supersedes(next, opOf(ops[i]!)!)) ops[kept++] = ops[i]!;
  ops.length = kept;
  ops.push(item);
}
