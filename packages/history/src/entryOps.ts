/**
 * The parts of a history that read or apply an entry's ops without touching
 * its stacks.
 */
import type { Op } from './op';
import { coalescedRun, isPlain, pairedRun, runsOf, withPlain, type Halves, type Run } from './runs';
import { entryTouchedIds, type Entry } from './serialized';
import type { HistoryEntry, HistoryStep } from './historyTypes';

/** Whether `op` edits what `earlier`, which shares its coalesce key, does. */
function continues(op: Op, earlier: Op): boolean {
  const memory = op.replayMemory, before = earlier.replayMemory;
  return memory === undefined || before === undefined || memory.continues?.(before) !== false;
}

/** Whether both lists are non-empty, every op is keyed, the keys match as multisets, and the ops under each key all
 *  edit one thing. */
export function sameCoalesceKeys(top: readonly Op[], incoming: readonly Op[]): boolean {
  if (top.length === 0 || incoming.length === 0 || top.length !== incoming.length) return false;
  const byKey = new Map<string, { first: Op; count: number }>();
  for (const op of top) {
    const k = op.coalesceKey;
    if (k === undefined) return false;
    const held = byKey.get(k);
    if (held === undefined) byKey.set(k, { first: op, count: 1 });
    else if (continues(op, held.first)) held.count++;
    else return false;
  }
  for (const op of incoming) {
    const held = op.coalesceKey === undefined ? undefined : byKey.get(op.coalesceKey);
    if (held === undefined || held.count === 0 || !continues(op, held.first)) return false;
    held.count--;
  }
  return true;
}

export function entryView(e: Entry): HistoryEntry {
  return {
    id: e.id, label: e.label, timestamp: e.timestamp, pushes: e.pushes, touchedIds: e.touchedIds,
    ...(e.selectionBefore ? { selectionBefore: e.selectionBefore } : {}),
    ...(e.selectionAfter ? { selectionAfter: e.selectionAfter } : {}),
  };
}

const NONE: readonly Op[] = [];

/** `applied[i]` is what the step applied for `entries[i]`; omitted, it applied nothing. */
export function stepOf(
  kind: HistoryStep['kind'], entries: readonly Entry[] = [], applied?: readonly (readonly Op[])[],
): HistoryStep {
  return { kind, entries: entries.map((e, i) => ({ id: e.id, label: e.label, ops: e.forwardOps, baseOps: e.baseOps, applied: applied?.[i] ?? NONE })) };
}

/** Fold `added`, recorded under the key `top` carries, into `top`: its ops run after `top`'s own, so its
 *  undo inverts them first and then the state they started from. */
export function foldEntry(top: Entry, added: Halves, at: number): void {
  const same = isPlain(top) && isPlain(added);
  if (!same) {
    top.runs = runsOf(added).reduce<readonly Run[]>(
      (runs, run) => (isPlain(run) ? withPlain(runs, run.forwardOps) : [...runs, run]), runsOf(top),
    );
  }
  const forwardOps = [...top.forwardOps, ...added.forwardOps];
  top.baseOps = same ? forwardOps : [...top.baseOps, ...added.baseOps];
  top.forwardOps = forwardOps;
  top.timestamp = at;
  top.pushes++;
  top.touchedIds = new Set([...top.touchedIds, ...entryTouchedIds(added.forwardOps, added.baseOps)]);
}

/** What a push records out of the `applied` batch, `moved` of which changed something (all, when omitted): `ops`, with
 *  the elidable ones that did not dropped and each op that names what it caused replaced by those, and `changed`, the
 *  ones of them that did. A copy unless the caller `owned` the batch. */
export function recordedOps(applied: Op[], moved: readonly number[] | undefined, owned: boolean): { ops: Op[]; changed: Op[] } {
  if (moved && moved.length < applied.length) {
    const ran = new Set(moved);
    const ops: Op[] = [], changed: Op[] = [];
    applied.forEach((op, i) => {
      if (op.elideNoop && !ran.has(i)) return;
      const left = op.caused?.() ?? [op];
      ops.push(...left);
      if (ran.has(i)) changed.push(...left);
    });
    return { ops, changed };
  }
  const ops = anyCaused(applied) ? applied.flatMap((op) => op.caused?.() ?? [op]) : owned ? applied : applied.slice();
  return { ops, changed: ops };
}

/** Coalesce a batch of `ops` into `top`, replacing its
 *  forward half. baseOps, label and id are kept: undo returns to the
 *  pre-edit state, the original label sticks, and lists keyed on id don't
 *  flicker. */
export function coalesceEntry(top: Entry, ops: Op[], at: number): void {
  const [run, ...more] = runsOf(top);
  top.runs = [run && more.length === 0 ? coalescedRun(run, ops) : pairedRun(ops, top.baseOps)];
  top.forwardOps = ops;
  top.timestamp = at;
  top.pushes++;
  top.touchedIds = entryTouchedIds(top.forwardOps, top.baseOps);
}

/** Whether any op in `ops` records the ops it caused in its place: a loop
 *  rather than `some`, since every push asks. */
export function anyCaused(ops: readonly Op[]): boolean {
  for (let i = 0; i < ops.length; i++) if (ops[i]!.caused !== undefined) return true;
  return false;
}

/** Both halves of `entries` run end to end, as one entry would hold them: one
 *  list when nothing coalesced, and otherwise the runs each entry was recorded in.
 *  `coalesceKey` is the key every entry was recorded under, when they share one. */
export function appliedHalves(entries: readonly (Halves & { coalesceKey?: string })[]): Halves & { coalesceKey?: string } {
  const forwardOps = entries.flatMap((e) => e.forwardOps);
  const key = entries[0]?.coalesceKey;
  const coalesceKey = key !== undefined && entries.every((e) => e.coalesceKey === key) ? { coalesceKey: key } : {};
  if (entries.every((e) => e.forwardOps === e.baseOps)) return { forwardOps, baseOps: forwardOps, ...coalesceKey };
  return { forwardOps, baseOps: entries.flatMap((e) => e.baseOps), runs: entries.flatMap(runsOf), ...coalesceKey };
}
