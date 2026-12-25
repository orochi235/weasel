/**
 * Folding an animator call into the calls still waiting for a frame. Every call a frame carries
 * applies at one instant, and each but `play` sets a state, so a later call settles what an
 * earlier one of the same kind would have: the queue keeps only what changes the outcome.
 *
 * A queued `play` runs a program that can read the animator — whether it is paused, its time
 * scale, what runs under a key — so the animator-wide and by-key states set before a play are
 * what that program sees, and a later call does not make them moot. Those calls fold only over
 * calls queued after the last `play`. Calls by run id fold across another run's play.
 */
import type { AnimationOp } from './protocol';

type IdOp = Extract<AnimationOp, { id: number }>;
type KeyOp = Extract<AnimationOp, { key: string }>;

const byId = (op: AnimationOp): op is IdOp => op.op !== 'play' && 'id' in op;
const byKey = (op: AnimationOp): op is KeyOp => op.op !== 'play' && 'key' in op;
const toggles = (op: AnimationOp) => op.op === 'pause' || op.op === 'resume';
const keyToggles = (op: AnimationOp) => op.op === 'pauseKey' || op.op === 'resumeKey';
const allToggles = (op: AnimationOp) => op.op === 'pauseAll' || op.op === 'resumeAll';

/** Whether `next` makes the queued `op` moot. */
function supersedes(next: AnimationOp, op: AnimationOp): boolean {
  switch (next.op) {
    case 'cancel': return byId(op) && op.id === next.id;
    case 'pause': case 'resume': return byId(op) && op.id === next.id && toggles(op);
    case 'scale': return op.op === 'scale' && op.id === next.id;
    case 'cancelKey': return byKey(op) && op.key === next.key;
    case 'pauseKey': case 'resumeKey': return byKey(op) && op.key === next.key && keyToggles(op);
    // What it cancels includes what any queued call started or steered; the animator-wide
    // pause and scale are states it leaves alone.
    case 'cancelAll': return !allToggles(op) && op.op !== 'scaleAll';
    case 'pauseAll': case 'resumeAll': return allToggles(op);
    case 'scaleAll': return op.op === 'scaleAll';
    case 'play': return false;
  }
}

/** The calls whose state a program a queued `play` runs could read. */
const programReads = (op: AnimationOp): boolean =>
  allToggles(op) || op.op === 'scaleAll' || keyToggles(op) || op.op === 'cancelKey';

/** Add `next` to `ops`, dropping the queued calls it makes moot. A `cancel` of a run whose `play`
 *  is still queued drops both: the run never starts. */
export function foldAnimationOp(ops: AnimationOp[], next: AnimationOp): void {
  const unplayed = next.op === 'cancel' && ops.some((op) => op.op === 'play' && op.id === next.id);
  let from = 0;
  if (programReads(next)) {
    for (let i = ops.length - 1; i >= 0; i--) if (ops[i]!.op === 'play') { from = i + 1; break; }
  }
  let kept = 0;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]!;
    if ((i >= from && supersedes(next, op)) || (unplayed && op.op === 'play' && op.id === (next as IdOp).id)) continue;
    ops[kept++] = op;
  }
  ops.length = kept;
  if (!unplayed) ops.push(next);
}
