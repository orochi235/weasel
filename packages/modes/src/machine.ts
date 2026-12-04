import { createModeRegistry, type ModeRegistry } from './registry';
import { modeLabel, type ModeDefinition } from './modeDefinition';
import type { History, Journal } from '@weasel-js/history';
import { beginHistorySession, type HistorySession } from './historySession';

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
  /** The scene id this mode is scoped to. Required for modes whose
   *  `scoping` is true; allowed for strict modes (free-transform takes
   *  the current selection's id). For non-scoping non-targeted modes,
   *  pass `null`. */
  targetId?: string | null;
}

/** Enters, leaves, commits, and cancels an app's modes, recording each mode's edits on the history as one undo step. */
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
  /** Record the open mode's edits from now, as entering it would, and every later mode's. */
  attach(): void;
  /** Stop recording, keeping the mode and its target: the open mode's journal lands on `history`
   *  as one entry, and edits go straight to `history` until `attach`. */
  detach(): void;
}

/** A mode machine over `opts.modes`, recording to `opts.history`, open in `opts.initial` or normal. */
export function createModeMachine(opts: CreateModeMachineOptions): ModeMachine {
  const { history } = opts;
  const registry = createModeRegistry({
    modes: opts.modes,
    initial: 'normal',
  });

  let active = false;
  let activeJournal: Journal | null = null;
  let activeTargetId: string | null = null;
  let session: HistorySession | null = null;
  let attached = !opts.detached;

  /** Start recording the open mode `def`'s edits on `tid`. */
  function record(def: ModeDefinition, tid: string | null): void {
    if (def.kind === 'soft' && opts.journalSoftModes?.() === false) session = beginHistorySession(history);
    else activeJournal = history.beginJournal({ targetId: tid ?? undefined, label: def.id });
  }

  /** Stop recording, the open journal's edits landing on `history` as one entry. */
  function settle(): void {
    activeJournal?.commit(modeLabel(registry.current()));
    session?.stop();
    activeJournal = null;
    session = null;
  }

  function enterMode(id: string, args: EnterModeArgs): void {
    if (id === 'normal') return;
    if (active) {
      throw new Error(
        `Cannot enter mode "${id}" while mode "${registry.current().id}" is active`,
      );
    }
    const def = registry.byId(id);
    const tid = args.targetId ?? null;
    if (attached) record(def, tid);
    active = true;
    activeTargetId = tid;
    registry.setMode(id);
  }

  function reset(): void {
    session?.stop();
    session = null;
    active = false;
    activeJournal = null;
    activeTargetId = null;
    registry.setMode('normal');
  }

  /** Close the mode, its journal's edits landing on `history` as one entry. */
  function close(): void {
    settle();
    reset();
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
      if (!active || registry.current().kind !== 'strict') return;
      activeJournal?.cancel();
      reset();
    },
    leaveMode() {
      if (active) close();
    },
    discardMode() {
      if (!isSoft()) return;
      if (activeJournal) activeJournal.cancel();
      else session?.discard();
      reset();
    },
    attach() {
      if (attached) return;
      attached = true;
      if (active) record(registry.current(), activeTargetId);
    },
    detach() {
      if (!attached) return;
      attached = false;
      settle();
    },
  };
}
