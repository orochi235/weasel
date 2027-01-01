/**
 * How an entry's two halves were recorded: the runs they are made of, and which op of one half stands for the same
 * edit as which op of the other.
 */
import type { Op } from './op';
import { touchedIdsOf } from './serialized';

/** Ops of an entry recorded together. Both halves are one list when nothing coalesced into them; otherwise a batch
 *  replaced the first one whole, and `pairs` says which op took each one's place. */
export interface Run {
  readonly forwardOps: readonly Op[];
  readonly baseOps: readonly Op[];
  /** For each forward op, the index of the base op it stands for, or null for none. Absent when the halves are one
   *  list. */
  readonly pairs?: readonly (number | null)[];
  /** Neither the ops themselves nor the edits they make tell them apart, so `pairs` goes by their order and may name
   *  the wrong op. */
  readonly repeated?: true;
}

export interface Halves {
  forwardOps: Op[];
  baseOps: Op[];
  /** Present exactly when the halves differ. */
  runs?: readonly Run[];
}

export const isPlain = (run: Pick<Run, 'forwardOps' | 'baseOps'>): boolean => run.forwardOps === run.baseOps;

export const plainRun = (ops: readonly Op[]): Run => ({ forwardOps: ops, baseOps: ops });

export const runsOf = (halves: Halves): readonly Run[] => halves.runs ?? [plainRun(halves.forwardOps)];

/** What tells an op's edit apart from the others under its coalesce key: the key, the op's name, and the ids it
 *  touches. Undefined for an op with no key, which pairs only with itself. */
function editOf(op: Op): string | undefined {
  if (op.coalesceKey === undefined) return undefined;
  return JSON.stringify([op.coalesceKey, op.name ?? '', [...touchedIdsOf([op])].sort()]);
}

/** Pair two halves: an op both hold with itself, then by the edit `editOf` names, then by coalesce key, each in order.
 *  The run is `repeated` when either of the last two steps had more than one candidate for an op, or ops are left
 *  unpaired in both halves, since then `pairs` may name the wrong op. */
export function pairedRun(forwardOps: readonly Op[], baseOps: readonly Op[]): Run {
  if (forwardOps.length === 1 && baseOps.length === 1 && forwardOps[0]!.coalesceKey === baseOps[0]!.coalesceKey) {
    return { forwardOps, baseOps, pairs: [0] };
  }
  const pairs: (number | null)[] = forwardOps.map(() => null);
  const free = new Set(baseOps.keys());
  let guessed = false;
  const pairBy = (of: (op: Op) => unknown, guessing: boolean): void => {
    const waiting = new Map<unknown, number[]>();
    for (const j of free) {
      const name = of(baseOps[j]!);
      if (name === undefined) continue;
      const same = waiting.get(name);
      if (same) same.push(j);
      else waiting.set(name, [j]);
    }
    if (guessing) {
      const asking = new Map<unknown, number>();
      forwardOps.forEach((op, i) => {
        const name = of(op);
        if (pairs[i] === null && name !== undefined && waiting.has(name)) asking.set(name, (asking.get(name) ?? 0) + 1);
      });
      for (const [name, n] of asking) if (n > 1 || waiting.get(name)!.length > 1) guessed = true;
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
  pairBy((op) => op, false);
  if (free.size > 0) pairBy(editOf, true);
  if (free.size > 0) pairBy((op) => op.coalesceKey, true);
  const unsure = guessed || (free.size > 0 && pairs.includes(null));
  return { forwardOps, baseOps, pairs, ...(unsure ? { repeated: true as const } : {}) };
}

/** `run` once `ops` replace its forward half. A drag lists its edits in one order from batch to batch, so when each of
 *  `ops` is the edit its forward op at that index was, and no two are the same edit, the pairing it had still holds. */
export function coalescedRun(run: Run, ops: readonly Op[]): Run {
  const { forwardOps, baseOps, pairs, repeated } = run;
  if (ops.length !== forwardOps.length) return pairedRun(ops, baseOps);
  const edits = ops.map(editOf);
  if (new Set(edits).size < edits.length || edits.some((edit, i) => edit === undefined || edit !== editOf(forwardOps[i]!))) {
    return pairedRun(ops, baseOps);
  }
  if (pairs) return { forwardOps: ops, baseOps, pairs, ...(repeated ? { repeated } : {}) };
  return { forwardOps: ops, baseOps, pairs: ops.map((_, i) => i) };
}

/** `runs` with the plain `ops` run after them. */
export function withPlain(runs: readonly Run[], ops: readonly Op[]): Run[] {
  const last = runs[runs.length - 1];
  return last && isPlain(last) ? [...runs.slice(0, -1), plainRun([...last.forwardOps, ...ops])] : [...runs, plainRun(ops)];
}

/** What `run` moved in a step `back` or forward that changed something only at `moved`, the indices in the half it
 *  ran: `run` without the ops that reported a no-op and the ones they stand for. */
export function movedRun(run: Run, back: boolean, moved: readonly number[]): Run {
  const ran = back ? run.baseOps : run.forwardOps;
  if (moved.length === ran.length) return run;
  if (moved.length === 0) return plainRun([]);
  const kept = new Set(moved);
  if (isPlain(run)) return plainRun(ran.filter((_, i) => kept.has(i)));
  // Dropping a guessed partner could lose an edit that did move; an op both halves hold is its own partner.
  if (run.repeated) {
    const far = new Set(back ? run.forwardOps : run.baseOps);
    const idle = new Set(ran.filter((op, i) => !kept.has(i) && far.has(op)));
    return idle.size === 0 ? run : keptRun(run, (i) => !idle.has(run.forwardOps[i]!), (j) => !idle.has(run.baseOps[j]!));
  }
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
 *  half the step the other way runs; in a `repeated` run, only between an op and itself, since a guessed partner
 *  would carry one edit's memory to another. `only`, when given, picks the forward ops whose pair hands it over. */
export function passMemory({ forwardOps, baseOps, pairs, repeated }: Run, back: boolean, only?: (i: number) => boolean): void {
  if (repeated) return;
  pairs?.forEach((j, i) => {
    if (j === null || (only && !only(i))) return;
    const forward = forwardOps[i]!.replayMemory, base = baseOps[j]!.replayMemory;
    if (forward === undefined || base === undefined || forward === base) return;
    if (back) base.pass(forward);
    else forward.pass(base);
  });
}
