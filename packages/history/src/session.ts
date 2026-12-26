/**
 * A session on a base history: every write made from one moment logged as it runs, so a discard takes them all back at
 * once and puts the stacks back as they stood when it opened. See `HistorySession`.
 */
import type { Op } from './op';
import { reachableForks } from './branchReachability';
import { stepOf } from './entryOps';
import type { Forks } from './forks';
import { refill } from './forks';
import type { Applier } from './replay';
import { isPlain, runsOf } from './runs';
import type { Entry, HistoryLogger } from './serialized';
import { textOf } from './textOf';
import { holdingSkips } from './heldSkips';
import type { Journal } from './journal';
import type { VersionClock } from './versionClock';
import { entryOf } from './recording';
import { journalsFound, type Returning } from './sessionJournals';
import { asSteps } from './writeOrder';
import { closeScope, openSessionScope, steppedOps, takeBack, wroteIn, type TakenBack, type WriteScope } from './writeLog';
import type { HistorySelection, HistorySession } from './historyTypes';

/** The label of the entry a discard records for edits the history can no longer reach. */
const DISCARD_LABEL = 'Discard';

export interface SessionEnv {
  undoStack: Entry[];
  redoStack: Entry[];
  forks: Forks;
  clock: VersionClock;
  applier: Applier;
  selection: HistorySelection | undefined;
  logger: HistoryLogger;
  now(): number;
  historyLimit: number;
  /** Whether a retired redo stack is kept as a branch. */
  branching: boolean;
  /** Whether an evicted entry is reported to `onEvict`. */
  reportsEvictions: boolean;
  /** Hand out the next entry id. */
  takeId(): number;
  /** Every entry the history holds: both stacks and the kept branches. */
  held(): Entry[];
  /** Throws while a journal is active. */
  refuseJournal(): void;
  /** The journals opened on the history and not yet closed. */
  unclosedJournals(): ReadonlySet<Journal>;
  /** The log the history keeps from its first journal or session until none is open. */
  within: WriteScope;
  /** Called once the session stops recording, whichever way. */
  closed(): void;
}

/** What the history tells the session it holds open. */
export interface OpenSession {
  readonly handle: HistorySession;
  /** Where the history logs what it writes. */
  readonly scope: WriteScope;
  /** The stacks were cleared or replaced: the session can no longer put back what they held when it opened. */
  replaced(): void;
  /** Run a drop the host asked for, whose entries stay dropped. */
  dropping<T>(drop: () => T): T;
}

/** Select `ids`, putting the selection back when that throws. */
export function selectOrPutBack(selection: HistorySelection | undefined, ids: readonly string[] | undefined, logger: HistoryLogger): void {
  if (!selection || !ids) return;
  const held = [...selection.get()];
  try {
    selection.set(ids);
  } catch (err) {
    try {
      selection.set(held);
    } catch (again) {
      logger.warn(`restoring selection threw: ${textOf(again)}`);
    }
    throw err;
  }
}

/** Every op a take-back applied, in order. */
const appliedBy = (taken: TakenBack): Op[] => taken.flatMap(({ runs, back }) => steppedOps(runs, back));

/** A copy of the stacks' kept branches, the arrays its own. */
function copyForks(forks: ReadonlyMap<number, Entry[][]>): Map<number, Entry[][]> {
  return new Map([...forks].map(([at, kept]) => [at, kept.map((branch) => [...branch])]));
}

/** `entry` made to hold `fields` again, keys it gained since dropped. */
function putBack(entry: Entry, fields: Entry): Entry {
  const own = entry as unknown as Record<string, unknown>;
  for (const key of Object.keys(own)) if (!Object.hasOwn(fields, key)) delete own[key];
  return Object.assign(entry, fields);
}

/** `branch` up to the first entry `stop` names. */
function cutAt(branch: readonly Entry[], stop: (e: Entry) => boolean): Entry[] {
  const end = branch.findIndex(stop);
  return end < 0 ? [...branch] : branch.slice(0, end);
}

export function openSession(env: SessionEnv): OpenSession {
  const { undoStack, redoStack, forks, clock, selection, logger } = env;
  // Inside the log the history keeps while a journal is open, so neither closing empties a log the other needs.
  const scope = openSessionScope(env.within);
  const undoAtStart = [...undoStack];
  /** Next redo first. */
  const redoAtStart = [...redoStack].reverse();
  const forksAtStart = copyForks(forks.state().forks);
  /** Each entry held at the start, as it was then: membership is judged against these, however long the session. */
  const atStart = new Map<Entry, Entry>(env.held().map((e) => [e, { ...e }]));
  const selectionAtStart = selection ? [...selection.get()] : undefined;
  const journals = journalsFound(env.unclosedJournals);

  /** The entries a clear or restore left, as they were then: the host's, which a discard leaves alone. */
  const hosts = new Map<Entry, Entry>();
  /** The stacks were cleared or replaced since the start. */
  let replaced = false;
  /** How many of the undo stack's entries at the start went off its bottom. */
  let sunk = 0;
  /** Something other than an entry from the start, as it was then, went off the bottom of the undo stack. */
  let floorMoved = false;
  /** The entries from the start the host dropped, which stay dropped. Ones evicted otherwise come back. */
  const dropped = new Set<Entry>();
  let hostDrop = false;
  let state: 'open' | 'discarding' | 'closed' = 'open';

  const fieldsOf = (e: Entry): Entry | undefined => atStart.get(e) ?? hosts.get(e);
  const unchanged = (e: Entry): boolean => {
    const was = fieldsOf(e);
    return was !== undefined && e.forwardOps === was.forwardOps && e.baseOps === was.baseOps;
  };

  forks.setTap((entries, floor) => {
    for (const e of entries) {
      if (!floor) {
        if (hostDrop && atStart.has(e)) dropped.add(e);
      } else if (atStart.has(e) && unchanged(e)) sunk++;
      else floorMoved = true;
    }
  });

  function close(): void {
    state = 'closed';
    forks.setTap(undefined);
    closeScope(scope);
    env.closed();
  }

  /** The undo stack's bottom to keep as it is, and the entries from the start that go back above it. */
  function lineage(now: readonly Entry[]): { keep: Entry[]; tail: Entry[] } {
    const fits = replaced
      ? (e: Entry, _: number) => hosts.has(e) && unchanged(e)
      : (e: Entry, i: number) => undoAtStart[sunk + i] === e && unchanged(e);
    let m = 0;
    while (m < now.length && fits(now[m]!, m)) m++;
    return { keep: now.slice(0, m), tail: replaced ? [] : undoAtStart.slice(sunk + m) };
  }

  /** The entry that takes the document from where the history's floor and `keep` leave it to the start, `tail`
   *  and the entries `returned` over it undone: `rest` forward, then what the discard applied, then `returned` and `tail`
   *  back. Undone, it makes each of those again. */
  function bridge(
    rest: readonly Entry[], taken: TakenBack, tail: readonly Entry[], returned: readonly Entry[],
    selected: readonly string[] | undefined, at: number,
  ): Entry | undefined {
    const runs = [
      ...rest.flatMap((e) => asSteps(runsOf(e), false)),
      ...taken.flatMap(({ runs: moved, back }) => asSteps(moved, back)),
      ...[...returned].reverse().flatMap((e) => asSteps(runsOf(e), true)),
      ...[...tail].reverse().flatMap((e) => asSteps(runsOf(atStart.get(e)!), true)),
    ].filter((run) => run.forwardOps.length > 0);
    if (runs.length === 0) return undefined;
    const forwardOps = runs.flatMap((run) => [...run.forwardOps]);
    const halves = runs.every(isPlain)
      ? { forwardOps, baseOps: forwardOps }
      : { forwardOps, baseOps: runs.flatMap((run) => [...run.baseOps]), runs };
    return entryOf(env.takeId(), halves, DISCARD_LABEL, at, selected ? { selectionBefore: selected } : {});
  }

  /** Put the stacks back as the start had them, as far as they can be, with an entry made `at` that time on top for each
   *  of `returning`, and answer what left them for good. */
  function restack(taken: TakenBack, returning: readonly Returning[], selected: readonly string[] | undefined, at: number): Entry[] {
    const held = new Set(env.held());
    // Every entry from the start still held goes back as it was then, selections included, wherever it stands.
    for (const [e, was] of atStart) if (held.has(e)) putBack(e, was);
    const { keep, tail } = lineage(undoStack);
    const returned = returning.map(({ commit }) => entryOf(env.takeId(), commit.halves, commit.label, at, commit));
    const across = replaced || floorMoved
      ? bridge(undoStack.slice(keep.length), taken, tail, returned, selected, at) : undefined;
    const placed = new Map<Entry, Entry>();
    /** `e` as it was at the start: itself when the history still holds it, else a copy under a new id. */
    const place = (e: Entry): Entry => {
      let out = placed.get(e);
      if (out) return out;
      const was = atStart.get(e)!;
      // One `onEvict` already reported comes back under a new id; one nothing heard of leaving keeps its own.
      out = held.has(e) || !env.reportsEvictions ? putBack(e, was) : { ...was, id: env.takeId() };
      placed.set(e, out);
      return out;
    };
    const undo = [...keep, ...(across ? [across] : []), ...tail.map(place)];
    const redo: Entry[] = [];
    let kept: Map<number, Entry[][]>;
    if (across) {
      // The redo stack at the start no longer follows from where the undo stack ends; the kept branches stay, less the
      // session's entries and those just put back.
      const stays = (e: Entry): boolean => (atStart.has(e) || hosts.has(e)) && !placed.has(e);
      kept = new Map();
      for (const [at, branches] of forks.state().forks) {
        const cut = branches.map((b) => cutAt(b, (e) => !stays(e))).filter((b) => b.length > 0);
        if (cut.length > 0) kept.set(at, cut);
      }
    } else {
      for (const e of redoAtStart) {
        // A returned entry retires the redo stack, which only a branching history keeps.
        if (dropped.has(e) || (returned.length > 0 && !env.branching)) break;
        redo.push(place(e));
      }
      const cut = [...forksAtStart].map(([at, branches]) => [at, branches
        .map((b) => cutAt(b, (e) => dropped.has(e)).map(place))
        .filter((b) => b.length > 0)] as const);
      // An entry put back under a new id takes the branches forking from it along.
      const renamed = new Map([...placed].map(([was, now]) => [was.id, now.id]));
      kept = new Map();
      for (const [at, branches] of cut) {
        const from = renamed.get(at) ?? at;
        if (branches.length > 0) kept.set(from, [...(kept.get(from) ?? []), ...branches]);
      }
    }
    const { floorId } = forks.state();
    const branches = reachableForks([floorId, ...undo.map((e) => e.id), ...redo.map((e) => e.id)], kept);
    const stays = new Set([...undo, ...redo, ...[...branches.values()].flat(2)]);
    refill(undoStack, undo);
    refill(redoStack, redo.reverse());
    forks.replace({ forks: branches, floorId });
    const gone = [...held].filter((e) => !stays.has(e));
    forks.noteEvicted(gone);
    returned.forEach((e, i) => {
      const from = forks.forkPoint();
      undoStack.push(e);
      forks.retireRedo(from);
      returning[i]!.heldBy(e);
    });
    if (across || returned.length > 0) forks.evictPast(env.historyLimit);
    return gone;
  }

  /** Skips met while discarding are delivered once the discard has been heard. */
  const discard = (): void => holdingSkips(discarding, clock.later);

  function discarding(): void {
    if (state !== 'open') return;
    env.refuseJournal();
    journals.refuseWriters();
    const returning = journals.returning();
    // Read before anything is taken back, so a clock that throws leaves the session open.
    const at = replaced || floorMoved || returning.length > 0 ? env.now() : 0;
    const selected = selection ? [...selection.get()] : undefined;
    state = 'discarding';
    let taken: TakenBack;
    try {
      taken = takeBack(scope, env.applier, () => selectOrPutBack(selection, selectionAtStart, logger), logger);
    } catch (err) {
      state = 'open';
      throw err;
    }
    // Closed before the stacks change, so a listener that hears of it finds no session to discard again.
    close();
    const gone = restack(taken, returning, selected, at);
    clock.bump(clock.observed() ? { ...stepOf('discard', gone), applied: appliedBy(taken) } : undefined, false, forks.takeEvictions());
  }

  const handle: HistorySession = {
    discard,
    end() {
      if (state === 'open') close();
    },
    isOpen: () => state === 'open',
    holdsEdits: () => state === 'open' && wroteIn(scope),
  };

  return {
    handle,
    scope,
    replaced() {
      replaced = true;
      journals.replaced();
      hosts.clear();
      for (const e of env.held()) hosts.set(e, { ...e });
    },
    dropping(drop) {
      const was = hostDrop;
      hostDrop = true;
      try {
        return drop();
      } finally {
        hostDrop = was;
      }
    },
  };
}
