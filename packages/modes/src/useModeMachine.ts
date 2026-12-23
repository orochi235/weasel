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

/** Options for {@link useModeMachine}: the machine's, less the history `host` gives it and `detached`, since
 *  the hook attaches the machine while it is mounted. */
export type UseModeMachineOptions = Omit<CreateModeMachineOptions, 'history' | 'detached'>;

/**
 * A mode machine on `host`'s history, made once per history and set of modes, open in `initial`
 * from its first render. While mounted it records its modes' edits and `host` sends its edits to
 * the open mode's journal; unmounting stops both, the open journal landing on the history as one
 * entry so it never stays the innermost and takes every later edit. `journalSoftModes` is read as
 * of the last render; the rest when the machine is made.
 */
export function useModeMachine(host: ModeMachineHost, opts: UseModeMachineOptions): ModeMachine {
  const latest = useLatest(opts);
  const { history } = host;
  const { modes } = opts;
  const [journalSoftModes] = useState(() => () => latest.current.journalSoftModes?.() ?? true);
  const [start] = useState(() => ({
    ...(opts.initial !== undefined ? { initial: opts.initial } : {}),
    initialTargetId: opts.initialTargetId ?? null,
  }));
  // Made detached, so making it touches no history and a render may do it twice.
  const machine = useMemo(
    () => createModeMachine({ modes, history, journalSoftModes, ...start, detached: true }),
    [modes, history, journalSoftModes, start],
  );
  useEffect(() => {
    host.setActiveJournalAccessor(() => machine.getActiveJournal());
    machine.attach();
    return () => {
      machine.detach();
      host.setActiveJournalAccessor(null);
    };
  }, [host, machine]);
  return machine;
}
