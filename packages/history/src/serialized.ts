/**
 * A history's entries, their wire form, and the trip between the two.
 */
import { reachableBranches } from './branchReachability';
import type { Op } from './op';
import { isPlain, keptRun, plainRun, type Run } from './runs';

export interface Entry {
  /** Monotonic id assigned at first push. Stable across coalesce merges
   *  (a merged entry keeps the original id) so UI lists keyed on `id` don't
   *  flicker when the underlying entry mutates. */
  id: number;
  /** Forward ops — applied on redo, reflect the latest to-state after any
   *  coalescing. Diverges from `baseOps` only after a coalesce. */
  forwardOps: Op[];
  /** Original ops at first push — their `.invert()` is what undo replays.
   *  Preserved across coalesces so undo always returns to the original
   *  pre-edit state, no matter how many coalesces happened. */
  baseOps: Op[];
  /** The runs the halves were recorded in, end to end making up each. Present exactly when they differ. */
  runs?: readonly Run[];
  label: string;
  /** `now()` at last push or coalesce: gates the coalesce window, and is the
   *  entry's place in time for `depthAt` and `prune`. */
  timestamp: number;
  /** See `HistoryEntry.pushes`. */
  pushes: number;
  /** Node ids touched by ops in this entry. See `HistoryEntry.touchedIds`. */
  touchedIds: ReadonlySet<string>;
  /** Selection as of just before this entry's ops ran; restored by undo.
   *  Undefined when nothing supplied one (no `selection` option, or a
   *  `recordEntry` call that captured none). */
  selectionBefore?: readonly string[];
  /** Selection as of just before this entry was last undone; restored by
   *  redo. Written on the way past, so it reflects where the user actually
   *  was rather than where the entry's ops left them. */
  selectionAfter?: readonly string[];
  /** The key a `recordEntry` gave it, which a later one with the same key folds into. */
  coalesceKey?: string;
}

/** Wire form of a single op inside a serialized history. The pair
 *  `(name, args)` reconstructs a live `Op` via the op-factory registry. */
export interface SerializedOp {
  name: string;
  args: unknown;
  /** What the op's `replayMemory` saved, which only that reads. Absent for an op with nothing to remember, and in
   *  snapshots that predate it. */
  state?: unknown;
}

/** Wire form of one history entry. `forwardOps` / `baseOps` mirror the
 *  in-memory entry's fields (see `Entry` above) but only carry the
 *  serializable `(name, args)` projection of each op. */
export interface SerializedHistoryEntry {
  id: number;
  label: string;
  forwardOps: SerializedOp[];
  baseOps: SerializedOp[];
  /** See `HistoryEntry.pushes`. Absent in snapshots that predate it; read as 1. */
  pushes?: number;
  /** See `HistoryEntry.timestamp`. Absent in snapshots that predate it; read as 0. */
  timestamp?: number;
  selectionBefore?: readonly string[];
  selectionAfter?: readonly string[];
  /** How the halves divide into the runs they were recorded in, in order, and which op of one stands for the same
   *  edit as which of the other. Absent when the halves are the same ops, and in snapshots that predate it. It counts
   *  and indexes the ops, so a reader that rewrites them one for one keeps it as it is. */
  runs?: SerializedRun[];
}

/** One run of a {@link SerializedHistoryEntry}'s ops. */
export interface SerializedRun {
  /** How many of the entry's `forwardOps`, and of its `baseOps`, it covers. */
  forward: number;
  base: number;
  /** For each forward op, the index within the run of the base op it stands for, or null for none. Absent when the
   *  run's ops are the same in both halves. */
  pairs?: (number | null)[];
  /** The ops' coalesce keys did not tell them all apart, so `pairs` goes by their order. */
  repeated?: true;
}

/** Snapshot of an entire `History` instance. Designed to live alongside the
 *  scene snapshot so a reload restores the undo / redo stacks to exactly
 *  where they were. Op `args` are carried by reference, so the snapshot is
 *  as serializable as they are: JSON drops a function an op's args hold,
 *  where a structured clone (IndexedDB, `postMessage`) throws on it. */
export interface SerializedHistory {
  version: 1;
  undoStack: SerializedHistoryEntry[];
  /** Stored in stack order, with the next redo entry last.
   *  `entries().redo` exposes the next redo entry first. */
  redoStack: SerializedHistoryEntry[];
  nextEntryId: number;
  /** Futures kept by a branching history, each under the id of the entry it
   *  forks from (`floor`'s for the oldest reachable state), entries in time
   *  order. Absent when none. */
  branches?: { at: number; entries: SerializedHistoryEntry[] }[];
  /** The id naming the state beneath the undo stack: that of the last undo
   *  entry evicted or left out of the snapshot. Absent, and read as 0, when
   *  the stack reaches back to the start. */
  floor?: number;
  /** Entries left out: those with an op lacking a `name`, which can't
   *  round-trip through the op-factory registry, and those only reachable
   *  across one. An entry of nothing but `sessionOnly` ops is left out
   *  without being counted. Always present (zero when nothing was dropped) so callers
   *  can detect loss without parsing the debug log. */
  droppedEntries: number;
}

/** Diagnostics sink for {@link CreateHistoryOptions.debug}. Messages arrive
 *  pre-formatted and unconditional; deciding whether to emit them is the
 *  caller's job. */
export interface HistoryLogger {
  log(message: string): void;
  warn(message: string): void;
}

/** The stacks a history holds, as `snapshot` reads them and `rebuilt` (`./restore`) answers. */
export interface Stacks {
  undoStack: Entry[];
  redoStack: Entry[];
  /** Futures set aside, by the id of the entry they fork from. */
  forks: Map<number, Entry[][]>;
  floorId: number;
  nextEntryId: number;
}

/** What {@link History.serialize} takes. */
export interface SerializeOptions {
  /** Keep the `sessionOnly` ops that have a `name`, each saved as any other op is, for a history put back in the same
   *  session beside what those ops wrote, such as a replay's put-back restoring the guides too. A nameless one is
   *  still left out, cutting nothing. Default false, as a saved document wants: a reload has none of what they
   *  change. */
  keepSessionOnly?: boolean;
}

/** Which ops a snapshot leaves out without cutting it: every `sessionOnly` op, or with `keep` only nameless ones. */
const leftOutBy = (keep: boolean) => (op: Op): boolean => op.sessionOnly === true && (!keep || typeof op.name !== 'string');

/** `stacks` as a snapshot: see `History.serialize` for what is left out. */
export function snapshot(stacks: Stacks, logger: HistoryLogger, options: SerializeOptions = {}): SerializedHistory {
  const { undoStack, redoStack, forks, floorId, nextEntryId } = stacks;
  const leftOut = leftOutBy(options.keepSessionOnly === true);
  const stateUnder = skippedStates(stacks, leftOut);
  let total = 0;
  const project = (entries: readonly Entry[]): (SerializedHistoryEntry | null)[] => {
    const saved = entries.filter((e) => !stateUnder.has(e.id));
    total += saved.length;
    return saved.map((e) => entryToSerial(e, logger, leftOut));
  };
  /** The state `id` names, by the id of the last entry that a snapshot holds at it. */
  const savedState = (id: number): number => {
    for (let under = stateUnder.get(id); under !== undefined; under = stateUnder.get(id)) id = under;
    return id;
  };
  // Both stacks keep the entries nearest the current state at their end,
  // so what survives a nameless entry is whatever follows the last one.
  const nearest = (stack: readonly Entry[]): SerializedHistoryEntry[] => {
    const serial = project(stack);
    return serial.slice(serial.lastIndexOf(null) + 1) as SerializedHistoryEntry[];
  };
  const undo = nearest(undoStack);
  const redo = nearest(redoStack);

  // Cutting the undo stack raises the snapshot's floor to the last entry cut.
  const saved = undoStack.filter((e) => !stateUnder.has(e.id));
  const floor = undo.length === saved.length ? floorId : saved[saved.length - undo.length - 1]!.id;
  const reachable = new Set<number>([floor, ...[...undo, ...redo].map((e) => e.id)]);
  const candidates = [...forks].flatMap(([at, kept]) => kept.map((b) => {
    const serial = project(b);
    const cut = serial.indexOf(null);
    return { at: savedState(at), entries: (cut < 0 ? serial : serial.slice(0, cut)) as SerializedHistoryEntry[] };
  })).filter((b) => b.entries.length > 0);
  const branches = [...reachableBranches(reachable, candidates)];

  const carried = undo.length + redo.length + branches.reduce((n, b) => n + b.entries.length, 0);
  return {
    version: 1,
    undoStack: undo,
    redoStack: redo,
    ...(branches.length > 0 ? { branches } : {}),
    ...(floor !== 0 ? { floor } : {}),
    nextEntryId,
    droppedEntries: total - carried,
  };
}

/** The entries made only of ops `leftOut` names, each with the id of the state it was made from: without it, the
 *  state it leaves is that one. */
function skippedStates({ undoStack, redoStack, forks, floorId }: Stacks, leftOut: (op: Op) => boolean): ReadonlyMap<number, number> {
  const under = new Map<number, number>();
  /** Walk `entries`, in time order, from state `at`; answers the state they end at. */
  const walk = (entries: Iterable<Entry>, at: number): number => {
    for (const e of entries) {
      if (isLeftOut(e, leftOut)) under.set(e.id, at);
      at = e.id;
    }
    return at;
  };
  const now = walk(undoStack, floorId);
  walk([...redoStack].reverse(), now);
  for (const [at, kept] of forks) for (const branch of kept) walk(branch, at);
  return under;
}

function isLeftOut({ forwardOps, baseOps }: Entry, leftOut: (op: Op) => boolean): boolean {
  return forwardOps.length > 0 && forwardOps.every(leftOut) && (baseOps === forwardOps || baseOps.every(leftOut));
}

/** Extract node ids from an op's `args`. Handles the common patterns:
 *  - `args.id` (string) — transform, setPath, reparent
 *  - `args.node.id` (string) — insert, delete
 *  - `args.nodes[].id` (string) — an op that takes several nodes at once
 *  Ops that match none of them contribute nothing. */
export function touchedIdsOf(ops: readonly Op[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const op of ops) {
    if (op.args === null || typeof op.args !== 'object') continue;
    const a = op.args as Record<string, unknown>;
    if (typeof a['id'] === 'string') {
      ids.add(a['id']);
    } else if (a['node'] !== null && typeof a['node'] === 'object') {
      const n = a['node'] as Record<string, unknown>;
      if (typeof n['id'] === 'string') ids.add(n['id']);
    } else if (Array.isArray(a['nodes'])) {
      for (const n of a['nodes'] as unknown[]) {
        const id = n !== null && typeof n === 'object' ? (n as Record<string, unknown>)['id'] : undefined;
        if (typeof id === 'string') ids.add(id);
      }
    }
  }
  return ids;
}

/** Project an `Op` to its `(name, args)` wire form. Returns `null` for ops
 *  missing `name` — the caller drops the containing entry. */
function opToSerial(op: Op): SerializedOp | null {
  if (typeof op.name !== 'string') return null;
  const state = op.replayMemory?.save();
  return state === undefined ? { name: op.name, args: op.args } : { name: op.name, args: op.args, state };
}

/** Each op of `ops` a snapshot saves in its wire form, or `null` when one can't be serialized. */
function opsToSerial(
  ops: readonly Op[], e: Entry, half: 'forwardOp' | 'baseOp', logger: HistoryLogger, leftOut: (op: Op) => boolean,
): SerializedOp[] | null {
  const out: SerializedOp[] = [];
  for (const op of ops) {
    if (leftOut(op)) continue;
    const s = opToSerial(op);
    if (s === null) {
      logger.log(`serialize: dropping entry id=${e.id} "${e.label}" — ${half} without name`);
      return null;
    }
    out.push(s);
  }
  return out;
}

/** `run` without the ops `leftOut` names. */
function savedRun(run: Run, leftOut: (op: Op) => boolean): Run {
  const savedOp = (op: Op): boolean => !leftOut(op);
  if (run.forwardOps.every(savedOp) && run.baseOps.every(savedOp)) return run;
  if (isPlain(run)) return plainRun(run.forwardOps.filter(savedOp));
  return keptRun(run, (i) => savedOp(run.forwardOps[i]!), (j) => savedOp(run.baseOps[j]!));
}

function runToSerial({ forwardOps, baseOps, pairs, repeated }: Run): SerializedRun {
  return { forward: forwardOps.length, base: baseOps.length, ...(pairs ? { pairs: [...pairs] } : {}), ...(repeated ? { repeated } : {}) };
}

/** Project a runtime entry to its serialized form, its `sessionOnly` ops left out, or `null` if any other op in
 *  the entry can't be serialized (we drop the whole entry then — a partially
 *  serializable entry would invert against the wrong baseline on undo). */
function entryToSerial(e: Entry, logger: HistoryLogger, leftOut: (op: Op) => boolean): SerializedHistoryEntry | null {
  const forwardOps = opsToSerial(e.forwardOps, e, 'forwardOp', logger, leftOut);
  if (forwardOps === null) return null;
  const runs = e.runs?.map((run) => savedRun(run, leftOut)).filter((run) => run.forwardOps.length + run.baseOps.length > 0);
  // An entry whose halves are the same ops holds one list as both, and so does its wire form.
  const split = runs !== undefined && !runs.every(isPlain);
  const baseOps = split ? opsToSerial(e.baseOps, e, 'baseOp', logger, leftOut) : forwardOps;
  if (baseOps === null) return null;
  return {
    id: e.id, label: e.label, forwardOps, baseOps, pushes: e.pushes, timestamp: e.timestamp,
    ...(e.selectionBefore ? { selectionBefore: e.selectionBefore } : {}),
    ...(e.selectionAfter ? { selectionAfter: e.selectionAfter } : {}),
    ...(split ? { runs: runs.map(runToSerial) } : {}),
  };
}

/** The ids an entry touches: its forward half's, and its base half's when coalescing split the two. */
export function entryTouchedIds(forwardOps: readonly Op[], baseOps: readonly Op[]): ReadonlySet<string> {
  return touchedIdsOf(baseOps === forwardOps ? forwardOps : [...baseOps, ...forwardOps]);
}

/**
 * `saved` without the ops `drop` names, projected as `snapshot` projects a history's `sessionOnly` ops: each entry
 * loses them from both halves, its runs keep their counts and pairs over what is left, an entry left with no op is
 * dropped, and a branch forked from a dropped entry forks from the state that entry was made from. For a snapshot
 * written before some ops were left out of one. `droppedEntries` does not count what this leaves out.
 */
export function withoutSerializedOps<T extends SerializedHistory>(
  saved: T,
  drop: (op: SerializedOp) => boolean,
): T {
  const emptied = new Set<number>();
  let changed = false;
  const project = (entries: readonly SerializedHistoryEntry[]): SerializedHistoryEntry[] => {
    const out: SerializedHistoryEntry[] = [];
    for (const e of entries) {
      const kept = entryWithout(e, drop);
      if (kept !== e) changed = true;
      if (kept) out.push(kept);
      else emptied.add(e.id);
    }
    return out;
  };
  const undoStack = project(saved.undoStack);
  const redoStack = project(saved.redoStack);
  const branches = saved.branches?.map((b) => ({ at: b.at, entries: project(b.entries) }));
  if (!changed) return saved;

  // Each dropped entry's id, by the state it was made from, walking every line in time order.
  const under = new Map<number, number>();
  const walk = (entries: readonly SerializedHistoryEntry[], at: number): number => {
    for (const e of entries) {
      if (emptied.has(e.id)) under.set(e.id, at);
      at = e.id;
    }
    return at;
  };
  const now = walk(saved.undoStack, saved.floor ?? 0);
  walk([...saved.redoStack].reverse(), now);
  for (const b of saved.branches ?? []) walk(b.entries, b.at);
  const stateOf = (id: number): number => {
    for (let below = under.get(id); below !== undefined; below = under.get(id)) id = below;
    return id;
  };
  const kept = branches
    ?.filter((b) => b.entries.length > 0)
    .map((b) => ({ at: stateOf(b.at), entries: b.entries }));
  const { branches: _was, ...rest } = saved;
  return { ...rest, undoStack, redoStack, ...(kept && kept.length > 0 ? { branches: kept } : {}) } as T;
}

/** `e` without the ops `drop` names, or null when none is left. */
function entryWithout(
  e: SerializedHistoryEntry,
  drop: (op: SerializedOp) => boolean,
): SerializedHistoryEntry | null {
  const keep = (op: SerializedOp): boolean => !drop(op);
  if (e.forwardOps.every(keep) && e.baseOps.every(keep)) return e;
  const hadOps = e.forwardOps.length + e.baseOps.length > 0;
  const { runs: _runs, ...rest } = e;
  let forwardOps: SerializedOp[];
  let baseOps: SerializedOp[];
  let runs: SerializedRun[] | undefined;
  if (!e.runs) {
    forwardOps = e.forwardOps.filter(keep);
    baseOps = e.baseOps.filter(keep);
  } else {
    forwardOps = [];
    baseOps = [];
    runs = [];
    let f = 0;
    let b = 0;
    for (const run of e.runs) {
      const forward = e.forwardOps.slice(f, f + run.forward);
      const base = e.baseOps.slice(b, b + run.base);
      f += run.forward;
      b += run.base;
      const fwd = forward.filter(keep);
      const bse = base.filter(keep);
      forwardOps.push(...fwd);
      baseOps.push(...bse);
      if (fwd.length + bse.length === 0) continue;
      if (!run.pairs) {
        runs.push({ forward: fwd.length, base: bse.length });
        continue;
      }
      const baseAt = new Map<number, number>();
      base.forEach((op, j) => {
        if (keep(op)) baseAt.set(j, baseAt.size);
      });
      const pairs = run.pairs
        .filter((_, i) => forward[i] !== undefined && keep(forward[i]))
        .map((j) => (j === null ? null : (baseAt.get(j) ?? null)));
      runs.push({
        forward: fwd.length,
        base: bse.length,
        pairs,
        ...(run.repeated ? { repeated: run.repeated } : {}),
      });
    }
    // Runs whose halves are the same ops are the same as no runs, which is how a snapshot writes them.
    if (runs.every((r) => !r.pairs)) runs = undefined;
  }
  if (hadOps && forwardOps.length === 0 && baseOps.length === 0) return null;
  return { ...rest, forwardOps, baseOps, ...(runs ? { runs } : {}) };
}
