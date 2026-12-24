/**
 * How an entry's two halves were recorded: the runs they are made of, and which op of one half stands for the same
 * edit as which op of the other.
 */
import type { Op } from './op';

/** Ops of an entry recorded together. Both halves are one list when nothing coalesced into them; otherwise a batch
 *  replaced the first one whole, and `pairs` says which op took each one's place. */
export interface Run {
  readonly forwardOps: readonly Op[];
  readonly baseOps: readonly Op[];
  /** For each forward op, the index of the base op it stands for, or null for none. Absent when the halves are one
   *  list. */
  readonly pairs?: readonly (number | null)[];
  /** Ops share a coalesce key, or lack one, so `pairs` goes by their order and may name the wrong op. */
  readonly repeated?: true;
}

export interface Halves {
  forwardOps: Op[];
  baseOps: Op[];
  /** Present exactly when the halves differ. */
  runs?: readonly Run[];
}

export const isPlain = (run: Run): boolean => run.forwardOps === run.baseOps;

export const plainRun = (ops: readonly Op[]): Run => ({ forwardOps: ops, baseOps: ops });

export const runsOf = (halves: Halves): readonly Run[] => halves.runs ?? [plainRun(halves.forwardOps)];

function repeatsKey(ops: readonly Op[]): boolean {
  return ops.length > 1 && new Set(ops.map((op) => op.coalesceKey)).size < ops.length;
}

/** Pair two halves: an op both hold with itself, the rest by coalesce key, a repeated one in order. */
export function pairedRun(forwardOps: readonly Op[], baseOps: readonly Op[]): Run {
  const repeated = repeatsKey(forwardOps) || repeatsKey(baseOps) ? { repeated: true as const } : {};
  if (forwardOps.length === 1 && baseOps.length === 1 && forwardOps[0]!.coalesceKey === baseOps[0]!.coalesceKey) {
    return { forwardOps, baseOps, pairs: [0] };
  }
  const pairs: (number | null)[] = forwardOps.map(() => null);
  const free = new Set(baseOps.keys());
  const pairBy = (of: (op: Op) => unknown): void => {
    const waiting = new Map<unknown, number[]>();
    for (const j of free) {
      const name = of(baseOps[j]!);
      const same = waiting.get(name);
      if (same) same.push(j);
      else waiting.set(name, [j]);
    }
    forwardOps.forEach((op, i) => {
      const name = of(op);
      if (pairs[i] !== null || name === undefined) return;
      const j = waiting.get(name)?.shift();
      if (j === undefined) return;
      pairs[i] = j;
      free.delete(j);
    });
  };
  pairBy((op) => op);
  if (free.size > 0) pairBy((op) => op.coalesceKey);
  return { forwardOps, baseOps, pairs, ...repeated };
}

/** `run` once `ops`, keyed as its forward half is, replace that half. A drag lists its keys in one order from batch to
 *  batch, so the pairing it had usually still holds. */
export function coalescedRun(run: Run, ops: readonly Op[]): Run {
  const { forwardOps, baseOps, pairs, repeated } = run;
  if (ops.length !== forwardOps.length) return pairedRun(ops, baseOps);
  for (let i = 0; i < ops.length; i++) if (ops[i]!.coalesceKey !== forwardOps[i]!.coalesceKey) return pairedRun(ops, baseOps);
  if (pairs) return { forwardOps: ops, baseOps, pairs, ...(repeated ? { repeated } : {}) };
  return { forwardOps: ops, baseOps, pairs: ops.map((_, i) => i), ...(repeatsKey(ops) ? { repeated: true as const } : {}) };
}

/** `runs` with the plain `ops` run after them. */
export function withPlain(runs: readonly Run[], ops: readonly Op[]): Run[] {
  const last = runs[runs.length - 1];
  return last && isPlain(last) ? [...runs.slice(0, -1), plainRun([...last.forwardOps, ...ops])] : [...runs, plainRun(ops)];
}

/** Whether each op of one half undoes a failed step over the op at its index in the other. */
export function isAligned({ forwardOps, baseOps, pairs, repeated }: Run): boolean {
  return !repeated && forwardOps.length === baseOps.length && pairs !== undefined && pairs.every((j, i) => j === i);
}

/** What `run` moved in a step `back` or forward that changed something only at `moved`, the indices in the half it
 *  ran: `run` without the ops that reported a no-op and the ones they stand for. */
export function movedRun(run: Run, back: boolean, moved: readonly number[]): Run {
  const ran = back ? run.baseOps : run.forwardOps;
  if (moved.length === ran.length) return run;
  if (moved.length === 0) return plainRun([]);
  const kept = new Set(moved);
  if (isPlain(run)) return plainRun(ran.filter((_, i) => kept.has(i)));
  // Dropping the wrong partner would lose an edit that did move.
  if (run.repeated) return run;
  const pairs = run.pairs!;
  const partnerOf = back ? new Map(pairs.map((j, i) => [j, i])) : undefined;
  const idle = ran.map((_, i) => i).filter((i) => !kept.has(i));
  const idlePartners = new Set(idle.map((i) => (partnerOf ? partnerOf.get(i) : pairs[i])));
  const forwardGone: ReadonlySet<unknown> = back ? idlePartners : new Set(idle);
  const baseGone: ReadonlySet<unknown> = back ? new Set(idle) : idlePartners;
  return keptRun(run, (i) => !forwardGone.has(i), (j) => !baseGone.has(j));
}

/** `run` with only the ops of each half that `forward` and `base` keep, by index, still paired as they were. */
export function keptRun(run: Run, forward: (i: number) => boolean, base: (j: number) => boolean): Run {
  const baseAt = new Map<number, number>();
  for (let j = 0; j < run.baseOps.length; j++) if (base(j)) baseAt.set(j, baseAt.size);
  return {
    ...run,
    forwardOps: run.forwardOps.filter((_, i) => forward(i)),
    baseOps: run.baseOps.filter((_, j) => base(j)),
    pairs: run.pairs!.filter((_, i) => forward(i)).map((j) => (j === null ? null : baseAt.get(j) ?? null)),
  };
}

/** After a step over `run`, hand what each op's owner remembers of it to the op that stands for the same edit in the
 *  half the step the other way runs. */
export function passMemory({ forwardOps, baseOps, pairs }: Run, back: boolean): void {
  pairs?.forEach((j, i) => {
    if (j === null) return;
    const forward = forwardOps[i]!.replayMemory, base = baseOps[j]!.replayMemory;
    if (forward === undefined || base === undefined || forward === base) return;
    if (back) base.pass(forward);
    else forward.pass(base);
  });
}
