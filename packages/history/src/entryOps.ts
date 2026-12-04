/**
 * The parts of a history that read or apply an entry's ops without touching
 * its stacks.
 */
import type { Op } from './op';
import { textOf } from './textOf';
import { rollBack } from './rollback';
import { touchedIdsOf, type Entry, type HistoryLogger } from './serialized';
import type { HistoryEntry, HistoryStep } from './historyTypes';

export /** Whether both lists are non-empty, every op is keyed, and the keys match as multisets. */
function sameCoalesceKeys(top: readonly Op[], incoming: readonly Op[]): boolean {
  if (top.length === 0 || incoming.length === 0 || top.length !== incoming.length) return false;
  const counts = new Map<string, number>();
  for (const op of top) {
    const k = op.coalesceKey;
    if (k === undefined) return false;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (const op of incoming) {
    const k = op.coalesceKey;
    const c = k === undefined ? 0 : counts.get(k) ?? 0;
    if (!c) return false;
    counts.set(k!, c - 1);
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
  return { kind, entries: entries.map((e, i) => ({ id: e.id, label: e.label, ops: e.forwardOps, applied: applied?.[i] ?? NONE })) };
}

/** How a failed step on a coalesced entry unwinds. `twins[i]` (or its inverse when `inverted`) undoes the
 *  step's `i`th op, for halves that line up op for op. Otherwise the step's `i`th op came from `from[i]`, and
 *  `other` is the far half in the order it lands the state the step began at, applied, or inverted when `inverted`. */
export type Settle =
  | { twins: readonly Op[]; inverted: boolean }
  | { from: readonly Op[]; other: readonly Op[]; inverted: boolean };

/** Build the all-or-nothing apply a history runs every step through, against `adapter`. */
export function createApplier(adapter: unknown, logger: HistoryLogger) {
  /** Apply `ops`, or their inverses, best-effort while unwinding a failed step: the throw
   *  being unwound is the one the caller sees, so a second one, an `invert` included, is only logged. */
  function applyUnwinding(ops: readonly Op[], inverted: boolean): void {
    rollBack(() => {
      for (const op of ops) {
        try {
          (inverted ? op.invert() : op).apply(adapter);
        } catch (err) {
          logger.warn(`unwinding a failed step: op "${op.name ?? '?'}" threw: ${textOf(err)}`);
        }
      }
    });
  }

  /** Unwind the `done` ops of a step whose halves do not pair. Inverting what ran is exact until it reaches an op
   *  the far half lacks; then only those are inverted and the far half replays, an op both halves hold only when
   *  the step reached it, so each lands once and in the far half's order. */
  function settleApart(ops: readonly Op[], done: number, { from, other, inverted }: Extract<Settle, { from: readonly Op[] }>): void {
    const shared = new Set(other);
    const own = (i: number) => !shared.has(from[i]!);
    const ran = ops.slice(0, done);
    if (!ran.some((_, i) => own(i))) return applyUnwinding(ran.reverse(), true);
    applyUnwinding(ran.filter((_, i) => own(i)).reverse(), true);
    const half = new Set(from), reached = new Set(from.slice(0, done));
    applyUnwinding(other.filter((op) => !half.has(op) || reached.has(op)), inverted);
  }

  /** Apply every op or none: when one throws, the ops that ran before it are
   *  inverted, newest first, then `settle` is applied, and the throw
   *  propagates. Returns true iff at least one op did NOT explicitly return
   *  `false` / `'noop'` — `pushOrCoalesce` skips the entry when every op in
   *  the batch was a silent no-op (e.g. reorder where the order already
   *  matched). Ops returning `undefined`/`void` count as "mutated".
   *
   *  `settle` is for a coalesced entry, whose two halves are not each
   *  other's inverse: inverting what ran lands on the other half's far side. */
  function applyAllOrNothing(ops: Op[], settle?: Settle, idle?: Op[]): boolean {
    let anyMutated = false;
    let done = 0;
    try {
      for (; done < ops.length; done++) {
        const r = ops[done]!.apply(adapter);
        if (r !== false && r !== 'noop') anyMutated = true;
        else idle?.push(ops[done]!);
      }
    } catch (err) {
      if (done > 0) {
        if (settle && 'twins' in settle) applyUnwinding(settle.twins.slice(0, done).reverse(), settle.inverted);
        else if (settle) settleApart(ops, done, settle);
        else applyUnwinding(ops.slice(0, done).reverse(), true);
      }
      throw err;
    }
    return anyMutated;
  }
  return applyAllOrNothing;
}

/** Fold `ops`, recorded under the key `top` carries, into `top`: they run after its own, so its
 *  undo inverts them first and then the state they started from. */
export function foldEntry(top: Entry, ops: Op[], at: number): void {
  const same = top.forwardOps === top.baseOps;
  top.forwardOps = [...top.forwardOps, ...ops];
  top.baseOps = same ? top.forwardOps : [...top.baseOps, ...ops];
  top.timestamp = at;
  top.pushes++;
  const merged = new Set(top.touchedIds);
  for (const id of touchedIdsOf(ops)) merged.add(id);
  top.touchedIds = merged;
}

/** The ops a push records out of the `applied` batch: the elidable ones that
 *  reported idle dropped, and each op that names what it caused replaced by
 *  those. A copy unless the caller `owned` the batch. */
export function recordedOps(applied: Op[], idle: readonly Op[], owned: boolean): Op[] {
  const kept = idle.length === 0 ? applied : applied.filter((op) => !(op.elideNoop && idle.includes(op)));
  return anyCaused(kept) ? kept.flatMap((op) => op.caused?.() ?? [op]) : owned || kept !== applied ? kept : kept.slice();
}

/** Coalesce a batch of `ops` touching `incoming` into `top`, replacing its
 *  forward half. baseOps, label and id are kept: undo returns to the
 *  pre-edit state, the original label sticks, and lists keyed on id don't
 *  flicker. */
export function coalesceEntry(top: Entry, ops: Op[], incoming: ReadonlySet<string>, at: number): void {
  top.forwardOps = ops;
  top.timestamp = at;
  top.pushes++;
  if (incoming.size > 0) {
    const merged = new Set(top.touchedIds);
    for (const id of incoming) merged.add(id);
    top.touchedIds = merged;
  }
}

/** Whether any op in `ops` records the ops it caused in its place: a loop
 *  rather than `some`, since every push asks. */
export function anyCaused(ops: readonly Op[]): boolean {
  for (let i = 0; i < ops.length; i++) if (ops[i]!.caused !== undefined) return true;
  return false;
}

/** Both halves of `entries` run end to end, as one entry would hold them: one
 *  list when nothing coalesced, since a step that throws unwinds a two-list
 *  entry by replaying its other half. `coalesceKey` is the key every entry was
 *  recorded under, when they share one. */
export function appliedHalves(entries: readonly Entry[]): { forwardOps: Op[]; baseOps: Op[]; coalesceKey?: string } {
  const forwardOps = entries.flatMap((e) => e.forwardOps);
  const key = entries[0]?.coalesceKey;
  const coalesceKey = key !== undefined && entries.every((e) => e.coalesceKey === key) ? { coalesceKey: key } : {};
  if (entries.every((e) => e.forwardOps === e.baseOps)) return { forwardOps, baseOps: forwardOps, ...coalesceKey };
  return { forwardOps, baseOps: entries.flatMap((e) => e.baseOps), ...coalesceKey };
}
