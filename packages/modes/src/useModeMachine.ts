import { useLatest } from '@weasel-js/react';
import { useEffect, useMemo, useState } from 'react';
import type { Journal } from '@weasel-js/history';
import { createModeMachine, type CreateModeMachineOptions, type ModeMachine } from './machine';

/** What a mode machine runs on: a history, and something that sends its edits to the open mode's
 *  journal (a scene, through `setActiveJournalAccessor`). */
export interface ModeMachineHost {
  readonly history: CreateModeMachineOptions['history'];
  setActiveJournalAccessor(fn: (() => Journal | null) | null): void;
}

/** Options for {@link useModeMachine}: the machine's, less the history `host` gives it. */
export type UseModeMachineOptions = Omit<CreateModeMachineOptions, 'history'>;

/**
 * A mode machine on `host`'s history, made once per history and set of modes. While mounted, `host`
 * sends its edits to the open mode's journal, and the machine opens in `initial` if given. Unmounting
 * leaves the open mode keeping its edits: its journal would otherwise stay the innermost and take
 * every later edit. `journalSoftModes` is read as of the last render; the rest when the machine is made.
 */
export function useModeMachine(host: ModeMachineHost, opts: UseModeMachineOptions): ModeMachine {
  const latest = useLatest(opts);
  const { history } = host;
  const { modes } = opts;
  const [journalSoftModes] = useState(() => () => latest.current.journalSoftModes?.() ?? true);
  const machine = useMemo(
    () => createModeMachine({ modes, history, journalSoftModes }),
    [modes, history, journalSoftModes],
  );
  useEffect(() => {
    host.setActiveJournalAccessor(() => machine.getActiveJournal());
    const { initial, initialTargetId = null } = latest.current;
    if (initial !== undefined) machine.enterMode(initial, { targetId: initialTargetId });
    return () => {
      machine.leaveMode();
      host.setActiveJournalAccessor(null);
    };
  }, [host, machine, latest]);
  return machine;
}
