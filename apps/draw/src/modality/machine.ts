import { createModeRegistry, modeLabel, type ModeRegistry } from '@weasel-js/modes';
import type { ModeDefinition } from '@weasel-js/modes';
import type { History, Journal, Op } from '@weasel-js/history';

export interface CreateModeMachineOptions {
  modes: readonly ModeDefinition[];
  history: History;
  /** The mode the machine opens in, entered as `enterMode` would enter it. Defaults to normal. */
  initial?: string;
  /** The target `initial` is entered on. */
  initialTargetId?: string | null;
  /** Whether a soft mode keeps its edits in a journal of its own, which undo steps while the mode
   *  is open and which lands on `history` as one entry when it closes. Read on entry. Without
   *  one, each edit is an entry on `history`. Defaults to true. */
  journalSoftModes?: () => boolean;
}

export interface EnterModeArgs {
  /** The scene id this mode is scoped to. Required for modes whose
   *  `scoping` is true; allowed for strict modes (free-transform takes
   *  the current selection's id). For non-scoping non-targeted modes,
   *  pass `null`. */
  targetId?: string | null;
}

export interface ModeMachine {
  readonly registry: ModeRegistry;
  /** The open mode's journal, or null — also null in a soft mode that records to `history`. */
  getActiveJournal(): Journal | null;
  getActiveTargetId(): string | null;
  enterMode(id: string, args: EnterModeArgs): void;
  exitMode(): void;       // soft modes: leave, keeping the session's edits
  commitMode(): void;     // strict modes: commit
  cancelMode(): void;     // strict modes: cancel
  discardMode(): void;    // soft modes: take back the session's edits
  /** Leave whatever mode is open, keeping its work: a soft mode exits, a strict one commits. */
  leaveMode(): void;
}

export function createModeMachine(opts: CreateModeMachineOptions): ModeMachine {
  const { history } = opts;
  const registry = createModeRegistry({
    modes: opts.modes,
    initial: 'normal',
  });

  let active = false;
  let activeJournal: Journal | null = null;
  let activeTargetId: string | null = null;
  /** In a soft mode with no journal: the id its first entry on `history` gets. */
  let firstEntryId = 0;
  /** In a soft mode with no journal: the undo stack's ids at entry, oldest first, and the forward ops
   *  of each of them the mode undid, so Discard can apply them again once a new edit has dropped them. */
  let entryIds: readonly number[] = [];
  const undoneBeforeEntry = new Map<number, { label: string; ops: readonly Op[] }>();
  /** In a soft mode with no journal: the entry on top at entry, and, once an edit in the mode has coalesced
   *  into it (as a text edit joining its insert does on purpose), its forward ops and what the mode added. */
  let topAtEntryId: number | undefined;
  let coalesced: { label: string; ops: readonly Op[]; added: Op[] } | null = null;
  let stopObserving: (() => void) | null = null;

  function enterMode(id: string, args: EnterModeArgs): void {
    if (id === 'normal') return;
    if (active) {
      throw new Error(
        `Cannot enter mode "${id}" while mode "${registry.current().id}" is active`,
      );
    }
    const def = registry.byId(id);
    const tid = args.targetId ?? null;
    if (def.kind === 'soft' && opts.journalSoftModes?.() === false) {
      firstEntryId = history.nextEntryId();
      entryIds = history.entries().undo.map((e) => e.id);
      topAtEntryId = entryIds[entryIds.length - 1];
      stopObserving = history.observe((step) => {
        if (step.kind === 'coalesce') {
          for (const e of step.entries) {
            if (e.id !== topAtEntryId) continue;
            coalesced = { label: e.label, ops: e.ops, added: [...(coalesced?.added ?? []), ...e.applied] };
          }
          return;
        }
        if (step.kind !== 'undo' && step.kind !== 'goto') return;
        for (const e of step.entries) {
          if (e.id < firstEntryId) undoneBeforeEntry.set(e.id, { label: e.label, ops: e.ops });
        }
      });
    } else {
      activeJournal = history.beginJournal({ targetId: tid ?? undefined, label: def.id });
    }
    active = true;
    activeTargetId = tid;
    registry.setMode(id);
  }

  function reset(): void {
    stopObserving?.();
    stopObserving = null;
    undoneBeforeEntry.clear();
    entryIds = [];
    topAtEntryId = undefined;
    coalesced = null;
    active = false;
    activeJournal = null;
    activeTargetId = null;
    registry.setMode('normal');
  }

  /** Close the mode, its journal's edits landing on `history` as one entry. */
  function close(): void {
    activeJournal?.commit(modeLabel(registry.current()));
    reset();
  }

  const topId = (stack: readonly { id: number }[]): number | undefined => stack[stack.length - 1]?.id;

  /** Return `history` to where it stood at entry: undo every entry pushed since, and any the mode redid,
   *  leaving none it pushed to redo, then bring back each entry from before the mode that the mode undid. */
  function discardSinceEntry(): void {
    const sinceEntry = (id: number): boolean => id >= firstEntryId || !entryIds.includes(id);
    for (let top = topId(history.entries().undo); top !== undefined && sinceEntry(top);) {
      history.undo();
      const after = topId(history.entries().undo);
      if (after === top) break;
      top = after;
    }
    // `entries().redo` lists the next redo first. Drop the mode's own entries from it, stepping over the
    // entries from before the mode that come ahead of them so they stay to redo.
    const ahead = history.entries().redo.findIndex((e) => e.id >= firstEntryId);
    if (ahead >= 0) {
      for (let k = 0; k < ahead; k++) history.redo();
      history.dropRedo();
      for (let k = 0; k < ahead; k++) history.undo();
    }
    restoreTopAtEntry();
    const top = topId(history.entries().undo);
    const start = top === undefined ? 0 : entryIds.indexOf(top) + 1;
    if (start === 0 && top !== undefined) return;
    for (let k = start; k < entryIds.length; k++) {
      const id = entryIds[k]!;
      if (id === topAtEntryId && coalesced) {
        reapplyTopAtEntry(coalesced);
        continue;
      }
      if (history.entries().redo[0]?.id === id) {
        history.redo();
        continue;
      }
      const lost = undoneBeforeEntry.get(id);
      if (!lost) break;
      history.seal();
      history.applyOps([...lost.ops], lost.label);
    }
  }

  /** Take out what the mode coalesced into the entry on top at entry, leaving one entry in its place
   *  whose undo returns to where that entry's did. */
  function restoreTopAtEntry(): void {
    if (!coalesced || topId(history.entries().undo) !== topAtEntryId) return;
    history.undo();
    history.dropRedo();
    reapplyTopAtEntry(coalesced);
  }

  /** Apply the entry on top at entry as it was before the mode coalesced into it, with it undone. Its
   *  redo carries what the mode added, so it is applied anew rather than redone. */
  function reapplyTopAtEntry({ label, ops, added }: NonNullable<typeof coalesced>): void {
    history.seal();
    history.applyOps([...ops, ...added.map((op) => op.invert()).reverse()], label);
  }

  if (opts.initial !== undefined) enterMode(opts.initial, { targetId: opts.initialTargetId ?? null });

  const isSoft = (): boolean => active && registry.current().kind === 'soft';

  return {
    registry,
    getActiveJournal: () => activeJournal,
    getActiveTargetId: () => activeTargetId,
    enterMode,
    exitMode() {
      if (isSoft()) close();
    },
    commitMode() {
      if (active && registry.current().kind === 'strict') close();
    },
    cancelMode() {
      if (!activeJournal || registry.current().kind !== 'strict') return;
      activeJournal.cancel();
      reset();
    },
    leaveMode() {
      if (active) close();
    },
    discardMode() {
      if (!isSoft()) return;
      if (activeJournal) activeJournal.cancel();
      else discardSinceEntry();
      reset();
    },
  };
}
