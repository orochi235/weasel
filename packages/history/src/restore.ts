/**
 * Turning a serialized history back into live entries: rebuilding each op,
 * and what happens to one nothing can rebuild.
 */
import { deepEqual } from '@weasel-js/registry';
import type { Op, ReplayMemory } from './op';
import { isPlain, pairedRun, plainRun, type Halves, type Run } from './runs';
import { noteRollbackSkip, rollingBack } from './rollback';
import { holdSkip } from './heldSkips';
import { textOf } from './textOf';
import {
  entryTouchedIds,
  type Entry, type HistoryLogger, type SerializedHistory, type SerializedHistoryEntry, type SerializedOp, type SerializedRun, type Stacks,
} from './serialized';

/**
 * How `restore` treats an op it cannot rebuild.
 *
 * - `'strict'`, the default: the restore throws {@link HistoryRestoreError} and the history is left
 *   as it was.
 * - `'best-effort'`: the op becomes a placeholder that changes nothing, so its entry keeps its place
 *   in the stack; the report lists it, and each undo or redo that steps past it calls `onSkip` once the step
 *   has settled, though not for the replays that put back a step that threw.
 */
export type HistoryRecovery = 'strict' | 'best-effort';

/** A restored op that could not be rebuilt, or one a best-effort replay stepped past. */
export interface UnresolvedOp {
  readonly entryId: number;
  readonly label: string;
  readonly name: string;
  readonly args: unknown;
  /** `'unknown'` when nothing rebuilds the name; otherwise what the rebuilder reported, such as a
   *  scene's `'no-adapter'`. */
  readonly reason: string;
}

/** What `restore` did. */
export interface HistoryRestoreReport {
  /** Whether the stacks were replaced. */
  readonly restored: boolean;
  /** Each op nothing could rebuild, in stack order: once per half of its entry that holds it, an op the
   *  two halves share once. */
  readonly unresolved: readonly UnresolvedOp[];
}

/** Options for `History.restore`. */
export interface RestoreOptions {
  /** Defaults to `'strict'`. */
  recovery?: HistoryRecovery;
  /** Best-effort only: called each time an undo, redo, goto, journal cancel or session discard steps past a
   *  restored op it cannot apply, or a rebuilt op reports one through `RebuildContext.skipped`. Calls wait until the
   *  step has finished and its listeners have heard of it, a step that threw included, and come in the order met, so
   *  the callback may clear, step or edit the history. None comes for the replays that put back a step that threw, or
   *  a goto's walk back. A throw from it is logged. */
  onSkip?: (skip: UnresolvedOp) => void;
  /** Asked first for each op this restore rebuilds, before the history's own `rebuildOp`; `null` falls
   *  through to it. For an owner that learns how to rebuild some ops only once the history exists. */
  rebuildOp?: RebuildOp;
}

/** A strict restore that met ops it could not rebuild, or a snapshot of the wrong shape. The history was left as it was. */
export class HistoryRestoreError extends Error {
  constructor(readonly report: HistoryRestoreReport, message?: string) {
    const listed = report.unresolved.slice(0, 3).map((u) => `"${u.name}" (${u.reason}) in entry ${u.entryId} "${u.label}"`);
    const more = report.unresolved.length > 3 ? `, and ${report.unresolved.length - 3} more` : '';
    super(message ?? `History.restore: cannot rebuild ${listed.join(', ')}${more}`);
    this.name = 'HistoryRestoreError';
  }
}

/** A rebuilder's answer for an op it recognizes but cannot make usable: the reason, reported. */
export interface UnresolvableOp {
  readonly unresolved: string;
}

/** What a rebuilder is told about the op it is asked for. */
export interface RebuildContext {
  /** The entry the op belongs to. */
  readonly entry: { readonly id: number; readonly label: string };
  readonly recovery: HistoryRecovery;
  /** Report the op skipped by a replay. A rebuilt op that degrades in best-effort recovery, rather
   *  than throw, calls this when it does. */
  skipped(name: string, args: unknown, reason: string): void;
}

/** Signature of `CreateHistoryOptions.rebuildOp`: the op `name` and `args` describe, `null` for a
 *  name it does not know, or an {@link UnresolvableOp}. */
export type RebuildOp = (name: string, args: unknown, context: RebuildContext) => Op | UnresolvableOp | null;

/** A placeholder's apply changes nothing and reports itself; it is its own inverse. It is saved again as it was. */
function placeholderOp(so: SerializedOp, label: string, skip: () => void): Op {
  const replayMemory: ReplayMemory = { save: () => so.state, load: () => {}, pass: () => {} };
  const op: Op = {
    name: so.name,
    args: so.args,
    replayMemory,
    label,
    apply: () => {
      skip();
      return 'noop' as const;
    },
    invert: () => op,
  };
  return op;
}

/** The stacks `snapshot` describes, each op rebuilt through `rebuild`, and the ops it could not;
 *  without `branching`, the snapshot's branches are dropped unread. Throws {@link HistoryRestoreError}
 *  for any op it could not rebuild under strict recovery. */
export function rebuilt(
  snapshot: SerializedHistory, rebuild: RebuildOp | undefined, options: RestoreOptions, logger: HistoryLogger,
  branching: boolean,
): { stacks: Stacks; unresolved: UnresolvedOp[] } {
  const recovery = options.recovery ?? 'strict';
  const unresolved: UnresolvedOp[] = [];
  const memories: ReplayMemory[] = [];
  const saved: unknown[] = [];
  const issue = (se: SerializedHistoryEntry, name: string, args: unknown, reason: string): UnresolvedOp =>
    ({ entryId: se.id, label: se.label, name, args, reason });

  function reportSkip(skip: UnresolvedOp): void {
    if (recovery !== 'best-effort') return;
    if (rollingBack()) return noteRollbackSkip();
    const { onSkip } = options;
    if (!onSkip) return;
    const deliver = (): void => {
      try {
        onSkip(skip);
      } catch (err) {
        logger.warn(`onSkip callback threw for "${skip.name}" in entry id=${skip.entryId} "${skip.label}": ${textOf(err)}`);
      }
    };
    if (!holdSkip(deliver)) deliver();
  }

  function op(so: SerializedOp, se: SerializedHistoryEntry): Op {
    const context: RebuildContext = {
      entry: { id: se.id, label: se.label },
      recovery,
      skipped: (name, args, reason) => reportSkip(issue(se, name, args, reason)),
    };
    const got = rebuild?.(so.name, so.args, context) ?? null;
    if (got !== null && !('unresolved' in got)) {
      if (got.replayMemory) {
        memories.push(got.replayMemory);
        saved.push(so.state);
      }
      return got;
    }
    const u = issue(se, so.name, so.args, got === null ? 'unknown' : got.unresolved);
    unresolved.push(u);
    logger.log(`restore: cannot rebuild "${so.name}" (${u.reason}) — substituting no-op placeholder`);
    return placeholderOp(so, se.label, () => reportSkip(u));
  }

  const entry = (se: SerializedHistoryEntry): Entry => serialToEntry(se, op);
  const undoStack = snapshot.undoStack.map(entry);
  const redoStack = snapshot.redoStack.map(entry);
  const forks = new Map<number, Entry[][]>();
  const branches = snapshot.branches ?? [];
  if (!branching && branches.length > 0) logger.warn('restore: dropped the snapshot\'s branches — this history does not keep them');
  for (const b of branching ? branches : []) {
    const entries = b.entries.map(entry);
    const kept = forks.get(b.at);
    if (kept) kept.push(entries);
    else forks.set(b.at, [entries]);
  }
  if (unresolved.length > 0 && recovery === 'strict') throw new HistoryRestoreError({ restored: false, unresolved });
  memories.forEach((memory, i) => memory.load(saved[i]));
  // Seed nextEntryId from the snapshot, then bump past every id it names, the
  // floor and fork points included: a new entry taking one would inherit its branches.
  let nextEntryId = snapshot.nextEntryId;
  const past = (id: number): void => { if (id >= nextEntryId) nextEntryId = id + 1; };
  past(snapshot.floor ?? 0);
  for (const b of branches) {
    past(b.at);
    for (const e of b.entries) past(e.id);
  }
  for (const entries of [undoStack, redoStack]) for (const e of entries) past(e.id);
  return { stacks: { undoStack, redoStack, forks, floorId: snapshot.floor ?? 0, nextEntryId }, unresolved };
}

function sameSerialOps(a: readonly SerializedOp[], b: readonly SerializedOp[]): boolean {
  return a === b || deepEqual(a, b);
}

/** The base half of a snapshot that predates `runs`, reusing `forwardOps`' ops where the two halves share one. Coalescing replaces a run with
 *  one of the same length, so in halves of one length a shared op sits at the same index in both; otherwise
 *  only the prefix and suffix they share are found. */
function sharedHalf(se: SerializedHistoryEntry, forwardOps: Op[], op: (so: SerializedOp, se: SerializedHistoryEntry) => Op): Op[] {
  const f = se.forwardOps;
  const b = se.baseOps;
  if (f.length === b.length) return b.map((so, i) => deepEqual(f[i], so) ? forwardOps[i]! : op(so, se));
  const most = Math.min(f.length, b.length);
  let head = 0;
  while (head < most && deepEqual(f[head], b[head])) head++;
  let tail = 0;
  while (tail < most - head && deepEqual(f[f.length - 1 - tail], b[b.length - 1 - tail])) tail++;
  return [
    ...forwardOps.slice(0, head),
    ...b.slice(head, b.length - tail).map((so) => op(so, se)),
    ...forwardOps.slice(f.length - tail),
  ];
}

/** Both halves cut into the runs `se` says they were recorded in, each op a run holds in both halves built once. */
function halvesByRuns(se: SerializedHistoryEntry, runs: readonly SerializedRun[], forwardOps: Op[], op: (so: SerializedOp) => Op): Halves {
  let f = 0;
  let b = 0;
  const rebuilt = runs.map(({ forward, base, pairs, repeated }): Run => {
    const ops = forwardOps.slice(f, f += forward);
    const from = b;
    b += base;
    if (!pairs) return plainRun(ops);
    return { forwardOps: ops, baseOps: se.baseOps.slice(from, b).map(op), pairs, ...(repeated ? { repeated } : {}) };
  });
  if (rebuilt.every(isPlain)) return { forwardOps, baseOps: forwardOps };
  return { forwardOps, baseOps: rebuilt.flatMap((run) => run.baseOps), runs: rebuilt };
}

function halvesOf(se: SerializedHistoryEntry, op: (so: SerializedOp, se: SerializedHistoryEntry) => Op): Halves {
  const forwardOps = se.forwardOps.map((so) => op(so, se));
  if (se.runs) return halvesByRuns(se, se.runs, forwardOps, (so) => op(so, se));
  if (sameSerialOps(se.forwardOps, se.baseOps)) return { forwardOps, baseOps: forwardOps };
  const baseOps = sharedHalf(se, forwardOps, op);
  return { forwardOps, baseOps, runs: [pairedRun(forwardOps, baseOps)] };
}

/** Rebuild a runtime entry from its serialized form. */
function serialToEntry(se: SerializedHistoryEntry, op: (so: SerializedOp, se: SerializedHistoryEntry) => Op): Entry {
  const { forwardOps, baseOps, runs } = halvesOf(se, op);
  return {
    id: se.id,
    label: se.label,
    forwardOps,
    baseOps,
    ...(runs ? { runs } : {}),
    timestamp: se.timestamp ?? 0,
    pushes: se.pushes ?? 1,
    // Re-derive touchedIds from the rebuilt ops rather than trying to
    // round-trip the Set through the serialized form (Sets aren't JSON-safe).
    touchedIds: entryTouchedIds(forwardOps, baseOps),
    ...(se.selectionBefore ? { selectionBefore: [...se.selectionBefore] } : {}),
    ...(se.selectionAfter ? { selectionAfter: [...se.selectionAfter] } : {}),
  };
}
