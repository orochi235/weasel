import { createModeRegistry, type ReadonlyModeRegistry } from './registry';
import { isRestingMode, modeLabel, RESTING_MODE_ID, type ModeDefinition } from './modeDefinition';
import type { History, HistorySession, Journal } from '@weasel-js/history';

/** Options for {@link createModeMachine}. */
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
  /** Open detached: modes are entered and left, but no edit is recorded until `attach`. Making a
   *  detached machine touches no history, so it can be made during a render. Defaults to false. */
  detached?: boolean;
}

/** What {@link ModeMachine.enterMode} takes besides the mode's id. */
export interface EnterModeArgs {
  /** The scene id this mode is scoped to. A mode whose `scoping` is true
   *  needs one to scope anything (nothing checks that it is given); allowed for strict modes (free-transform takes
   *  the current selection's id). For non-scoping non-targeted modes,
   *  pass `null`. */
  targetId?: string | null;
}

/** Enters, leaves, commits, and cancels an app's modes. A strict mode's edits, and a journaled soft mode's, land on the history as one undo step; a soft mode left unjournaled (`journalSoftModes()` false) records each edit as its own. */
export interface ModeMachine {
  /** The machine's modes, to read: only entering and leaving a mode changes which is active. */
  readonly registry: ReadonlyModeRegistry;
  /** The open mode's journal, or null — also null in a soft mode that records to `history`. */
  getActiveJournal(): Journal | null;
  /** Whether the open mode holds edits its discard or cancel would take back: its journal has an entry to undo, or
   *  it records to `history` in a session that has recorded an edit since the mode opened. False in normal and while
   *  detached. */
  holdsEdits(): boolean;
  getActiveTargetId(): string | null;
  enterMode(id: string, args: EnterModeArgs): void;
  exitMode(): void;       // soft modes: leave, keeping the session's edits
  commitMode(): void;     // strict modes: commit
  cancelMode(): void;     // strict modes: cancel
  discardMode(): void;    // soft modes: take back the session's edits
  /** Leave whatever mode is open, keeping its work: a soft mode exits, a strict one commits. */
  leaveMode(): void;
  /** Record the open mode's edits from now, as entering it would, and every later mode's. */
  attach(): void;
  /** Stop recording, keeping the mode and its target: the open mode's journal lands on `history`
   *  as one entry, and edits go straight to `history` until `attach`. */
  detach(): void;
}

/** What becomes of a mode's edits as it closes. */
type Outcome = 'keep' | 'take back';

/** The mode a machine is in, and what it is on. */
interface OpenMode {
  readonly def: ModeDefinition;
  readonly targetId: string | null;
}

/** A mode machine over `opts.modes`, recording to `opts.history`, open in `opts.initial` or normal. */
export function createModeMachine(opts: CreateModeMachineOptions): ModeMachine {
  const { history } = opts;
  const { setMode, ...registry } = createModeRegistry({
    modes: opts.modes,
    initial: RESTING_MODE_ID,
  });

  let open: OpenMode | null = null;
  let activeJournal: Journal | null = null;
  let session: HistorySession | null = null;
  let attached = !opts.detached;

  /** Start recording `mode`'s edits. */
  function record({ def, targetId }: OpenMode): void {
    if (def.kind === 'soft' && opts.journalSoftModes?.() === false) session = history.beginSession();
    else activeJournal = history.beginJournal({ targetId: targetId ?? undefined, label: def.id });
  }

  /** Stop recording, with the mode's edits kept or taken back. A journal's listeners hear it close and find none
   *  open; one that refuses to close stays the open one. */
  function settle(outcome: Outcome): void {
    if (activeJournal) {
      const journal = activeJournal;
      activeJournal = null;
      try {
        if (outcome === 'keep') journal.commit(modeLabel(registry.current()));
        else journal.cancel();
      } catch (err) {
        activeJournal = journal;
        throw err;
      }
      return;
    }
    const ending = session;
    if (outcome === 'take back') ending?.discard();
    ending?.end();
    if (session === ending) session = null;
  }

  function enterMode(id: string, args: EnterModeArgs): void {
    if (isRestingMode(id)) return;
    if (open) {
      throw new Error(
        `Cannot enter mode "${id}" while mode "${open.def.id}" is active`,
      );
    }
    const mode: OpenMode = { def: registry.byId(id), targetId: args.targetId ?? null };
    if (attached) record(mode);
    open = mode;
    setMode(id);
  }

  function close(outcome: Outcome): void {
    const closing = open;
    settle(outcome);
    // A listener told of the journal closing may have closed the mode itself, and opened another.
    if (open !== closing) return;
    open = null;
    setMode(RESTING_MODE_ID);
  }

  if (opts.initial !== undefined) enterMode(opts.initial, { targetId: opts.initialTargetId ?? null });

  const isOpen = (kind: ModeDefinition['kind']): boolean => open?.def.kind === kind;

  return {
    registry,
    getActiveJournal: () => activeJournal,
    holdsEdits: () => activeJournal?.canUndo() === true || session?.holdsEdits() === true,
    getActiveTargetId: () => open?.targetId ?? null,
    enterMode,
    exitMode() {
      if (isOpen('soft')) close('keep');
    },
    commitMode() {
      if (isOpen('strict')) close('keep');
    },
    cancelMode() {
      if (isOpen('strict')) close('take back');
    },
    leaveMode() {
      if (open) close('keep');
    },
    discardMode() {
      if (isOpen('soft')) close('take back');
    },
    attach() {
      if (attached) return;
      if (open) record(open);
      attached = true;
    },
    detach() {
      if (!attached) return;
      attached = false;
      try {
        settle('keep');
      } catch (err) {
        attached = true;
        throw err;
      }
    },
  };
}
