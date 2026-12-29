/**
 * The futures a history set aside and the floor beneath its undo stack:
 * keeping a redo stack as a branch, switching between branches, and evicting
 * entries off the bottom along with every branch that forks from them.
 */
import { appendAll } from '@weasel-js/registry';
import type { Entry, HistoryLogger } from './serialized';
import { textOf } from './textOf';
import type { EvictedEntry, HistoryBranch } from './historyTypes';

export interface ForksEnv {
  undoStack: Entry[];
  redoStack: Entry[];
  /** Keep a retired redo stack as a branch rather than evicting it. */
  branching: boolean;
  /** The most entries the kept branches may hold together: `historyLimit`. */
  branchLimit: number;
  onEvict: ((entry: EvictedEntry) => void) | undefined;
  logger: HistoryLogger;
}

const NONE: readonly Entry[] = [];

function branchView(entries: readonly Entry[], current: boolean): HistoryBranch {
  const first = entries[0]!;
  return { id: first.id, label: first.label, timestamp: first.timestamp, length: entries.length, current };
}

function keptEntries(forks: ReadonlyMap<number, Entry[][]>): number {
  let n = 0;
  for (const kept of forks.values()) for (const branch of kept) n += branch.length;
  return n;
}

/** Take the oldest branches out of `forks`, handing each to `evict`, until the rest hold at most `limit` entries. */
function evictBranchesPast(forks: Map<number, Entry[][]>, limit: number, evict: (branch: Entry[]) => void): void {
  if (limit === Infinity) return;
  while (forks.size > 0 && keptEntries(forks) > limit) {
    let oldest: { at: number; i: number; id: number } | undefined;
    for (const [at, kept] of forks) {
      kept.forEach((b, i) => { if (!oldest || b[0]!.id < oldest.id) oldest = { at, i, id: b[0]!.id }; });
    }
    const kept = forks.get(oldest!.at)!;
    const [branch] = kept.splice(oldest!.i, 1);
    if (kept.length === 0) forks.delete(oldest!.at);
    evict(branch!);
  }
}

/** Take entry `id` and those after it out of the branch in `forks` holding it, and the branch itself once it is empty. */
function cutBranch(forks: Map<number, Entry[][]>, id: number): Entry[] | undefined {
  for (const [at, kept] of forks) {
    for (const [i, branch] of kept.entries()) {
      const k = branch.findIndex((e) => e.id === id);
      if (k < 0) continue;
      const cut = branch.splice(k);
      if (k === 0) kept.splice(i, 1);
      if (kept.length === 0) forks.delete(at);
      return cut;
    }
  }
  return undefined;
}

/** Report entries that just became permanently unreachable. A throwing
 *  callback must not desync the stacks mid-mutation, so failures are
 *  contained and surfaced via the debug flag. */
function reportEvicted(entries: Entry[], onEvict: ForksEnv['onEvict'], logger: HistoryLogger): void {
  if (!onEvict) return;
  for (const e of entries) {
    try {
      onEvict({ id: e.id, label: e.label, forwardOps: e.forwardOps, baseOps: e.baseOps });
    } catch (err) {
      logger.warn(`onEvict callback threw for entry id=${e.id} "${e.label}": ${textOf(err)}`);
    }
  }
}

/** Evict a batch and every descendant branch in depth-first order. */
function evictTree(forks: Map<number, Entry[][]>, entries: Entry[], collect: (entries: Entry[]) => void): void {
  const pending = [entries];
  while (pending.length > 0) {
    const batch = pending.pop()!;
    collect(batch);
    for (let i = batch.length - 1; i >= 0; i--) {
      const id = batch[i]!.id;
      const kept = forks.get(id);
      if (!kept) continue;
      forks.delete(id);
      for (let j = kept.length - 1; j >= 0; j--) pending.push(kept[j]!);
    }
  }
}

export function createForks(env: ForksEnv) {
  const { undoStack, redoStack, branching, branchLimit, onEvict, logger } = env;
  let deferrals = 0;
  /** Futures a push set aside, by the id of the entry they fork from (the floor's for the oldest
   *  reachable state), each in time order. Only a branching history adds to it. */
  const forks = new Map<number, Entry[][]>();
  /** Names the state beneath the undo stack: 0 at the start, then the id of
   *  the last undo entry evicted. */
  let floorId = 0;
  let evictions: Entry[] = [];
  /** Hears every entry evicted, whether or not anything is told of it, and whether it went off the bottom of the undo
   *  stack. A session keeps this to know what it can put back. */
  let tap: ((entries: readonly Entry[], floor: boolean) => void) | undefined;

  function evict(entries: Entry[]): void {
    evictTree(forks, entries, (batch) => {
      tap?.(batch, false);
      if (onEvict) for (const entry of batch) evictions.push(entry);
    });
  }

  /** Evict `entries` off the bottom of the undo stack, oldest first. Each one
   *  raises the floor to the state it leaves: the futures forking from the old
   *  floor go with it, and the ones forking from the entry now fork from the
   *  floor. */
  function evictFloor(entries: Entry[]): void {
    for (const e of entries) {
      tap?.([e], true);
      if (onEvict) evictions.push(e);
      const stranded = forks.size > 0 ? forks.get(floorId) : undefined;
      if (stranded !== undefined) forks.delete(floorId);
      floorId = e.id;
      if (stranded !== undefined) for (const branch of stranded) evict(branch);
    }
  }

  /** The id of the entry the history stands on, the floor's beneath them all. */
  function forkPoint(): number {
    return undoStack[undoStack.length - 1]?.id ?? floorId;
  }

  /** Clear the redo stack after a push forking from `at`: kept as a branch
   *  when branching, else dropped and reported. Returns what it held, next redo first. The caller caps the branches
   *  after, with `evictPast`, once the undo stack has given up the entries a branch can be stranded with. */
  function retireRedo(at: number): readonly Entry[] {
    if (redoStack.length === 0) return NONE;
    const future = redoStack.splice(0);
    const retired = [...future].reverse();
    if (!branching) {
      evict(future);
      return retired;
    }
    const kept = forks.get(at);
    if (kept) kept.push(future.reverse());
    else forks.set(at, [future.reverse()]);
    return retired;
  }

  const capBranches = () => { if (deferrals === 0) evictBranchesPast(forks, branchLimit, evict); };

  return {
    forkPoint,
    deferBranchLimit(): () => Entry[] {
      deferrals++;
      let released = false;
      return () => {
        if (released) return [];
        released = true;
        deferrals--;
        const dropped: Entry[] = [];
        if (deferrals === 0) evictBranchesPast(forks, branchLimit, (branch) => {
          appendAll(dropped, branch);
          evict(branch);
        });
        return dropped;
      };
    },
    /** Hear every eviction from now, or none with `undefined`. */
    setTap(listener: typeof tap): void {
      tap = listener;
    },
    /** Tell `onEvict` of `entries`, once `takeEvictions` hands over its report: they have left the history some way
     *  of the caller's. */
    noteEvicted(entries: readonly Entry[]): void {
      if (onEvict) for (const e of entries) evictions.push(e);
    },
    takeEvictions(): () => void {
      const entries = evictions;
      evictions = [];
      return () => reportEvicted(entries, onEvict, logger);
    },
    retireRedo,
    /** Evict the oldest undo entries past `limit`, reporting each, then the oldest branches past the branch cap. */
    evictPast(limit: number): void {
      while (undoStack.length > limit) evictFloor([undoStack.shift()!]);
      capBranches();
    },
    /** Evict the undo entries older than `t`, and return them. */
    evictBefore(t: number): Entry[] {
      let k = 0;
      while (k < undoStack.length && undoStack[k]!.timestamp < t) k++;
      const evicted = undoStack.splice(0, k);
      evictFloor(evicted);
      return evicted;
    },
    /** The branches forking from where the history stands, the redo stack's among them. */
    branches(): HistoryBranch[] {
      const out = (forks.get(forkPoint()) ?? []).map((b) => branchView(b, false));
      if (redoStack.length > 0) out.push(branchView([...redoStack].reverse(), true));
      return out.sort((a, b) => a.id - b.id);
    },
    /** Put branch `id` on the redo stack, keeping the current one as a branch,
     *  and return it; `undefined` when it is already there. */
    switchTo(id: number): Entry[] | undefined {
      if (redoStack[redoStack.length - 1]?.id === id) return undefined;
      const at = forkPoint();
      const kept = forks.get(at) ?? [];
      const i = kept.findIndex((b) => b[0]!.id === id);
      if (i < 0) throw new Error(`No branch ${id} forks from entry ${at}`);
      const [chosen] = kept.splice(i, 1);
      if (redoStack.length > 0) kept.push(redoStack.splice(0).reverse());
      if (kept.length > 0) forks.set(at, kept);
      else forks.delete(at);
      refill(redoStack, [...chosen!].reverse());
      capBranches();
      return chosen;
    },
    /** Take entry `id` and those after it out of the kept branch holding it, wherever that forks from, evicting them
     *  with every branch forking from them, and return them; `undefined` when no kept branch holds it. */
    discard(id: number): Entry[] | undefined {
      const cut = cutBranch(forks, id);
      if (cut) evict(cut);
      return cut;
    },
    /** Drop every branch and lower the floor to the start; returns whether the branch map or floor changed. */
    reset(): boolean {
      const had = forks.size > 0 || floorId !== 0;
      forks.clear();
      floorId = 0;
      return had;
    },
    /** Take `next`'s branches and floor in place of these. */
    replace(next: { forks: ReadonlyMap<number, Entry[][]>; floorId: number }): void {
      forks.clear();
      for (const [at, kept] of next.forks) forks.set(at, kept);
      floorId = next.floorId;
    },
    /** The live branch map and floor, for a snapshot to read. */
    state: () => ({ forks, floorId }),
  };
}

export type Forks = ReturnType<typeof createForks>;

/** Make `target` hold `source`'s entries in place, by a loop: spreading a stack into a call's arguments throws
 *  past the engine's argument limit. */
export function refill<T>(target: T[], source: readonly T[]): void {
  target.length = source.length;
  for (let i = 0; i < source.length; i++) target[i] = source[i]!;
}
