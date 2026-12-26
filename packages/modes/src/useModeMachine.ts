import { useLatest } from '@weasel-js/react';
import { useInsertionEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { commitJournalsWithin, type Journal } from '@weasel-js/history';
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

/** Stop `machine` recording for good: every journal still open inside its mode's lands there, innermost first and
 *  suspended ones included, keeping their edits, and then the mode's journal lands on the history. `detach` alone
 *  refuses a journal still open inside, so a caller can retry; an unmounting hook has no one left to. */
function teardown(machine: ModeMachine): void {
  const journal = machine.getActiveJournal();
  if (journal) commitJournalsWithin(journal);
  machine.detach();
}

/**
 * A mode machine on `host`'s history, made once per history and set of modes, open in `initial`
 * from its first render. While mounted it records its modes' edits and `host` sends its edits to
 * the open mode's journal, an edit a descendant makes on mount included; unmounting stops both, the
 * open journal landing on the history as one entry so it never stays the innermost and takes every
 * later edit, with any journal still open inside it landing in it first. A new `host` over the same
 * history moves the accessor and leaves the mode open. `journalSoftModes` is read as
 * of the last render; the rest when the machine is made.
 */
export function useModeMachine(host: ModeMachineHost, opts: UseModeMachineOptions): ModeMachine {
  const latest = useLatest(opts);
  const { history } = host;
  const { modes, initial, initialTargetId } = opts;
  const [journalSoftModes] = useState(() => () => latest.current.journalSoftModes?.() ?? true);
  // Made detached, so making it touches no history and a render may do it twice.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `initial` and its target say where a new machine opens; changing them makes no new one.
  const machine = useMemo(
    () => createModeMachine({
      modes, history, journalSoftModes, detached: true,
      ...(initial !== undefined ? { initial } : {}),
      ...(initialTargetId !== undefined ? { initialTargetId } : {}),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [modes, history, journalSoftModes],
  );
  // Which machine records now. Recording follows the machine alone, which is remade only for a new history or set of
  // modes; the accessor follows the host, so a new wrapper over the same history moves it without closing the mode.
  const recording = useRef<{ machine: ModeMachine; attached: boolean; stopped: boolean } | null>(null);
  // Attached in an insertion effect, which runs before any descendant's layout or passive effect, so an edit a child
  // makes on mount is the open mode's.
  useInsertionEffect(() => {
    const prev = recording.current;
    // A machine remade over the same history must let go of its journal before the new one opens its own.
    if (prev?.attached && prev.machine !== machine) {
      prev.attached = false;
      teardown(prev.machine);
    }
    const now = { machine, attached: false, stopped: false };
    recording.current = now;
    machine.attach();
    now.attached = true;
  }, [machine]);
  useInsertionEffect(() => {
    // An attach that threw leaves the host as it was.
    if (recording.current?.machine !== machine || !recording.current.attached) return;
    host.setActiveJournalAccessor(() => machine.getActiveJournal());
    return () => host.setActiveJournalAccessor(null);
  }, [host, machine]);
  // Stopped in a layout effect's cleanup, which an unmount runs after the insertion effects' and StrictMode runs
  // again, re-attaching on its second mount.
  useLayoutEffect(() => {
    const now = recording.current;
    if (now?.machine === machine && now.stopped) {
      now.stopped = false;
      machine.attach();
      now.attached = true;
    }
    return () => {
      const was = recording.current;
      if (was?.machine !== machine || !was.attached) return;
      was.attached = false;
      was.stopped = true;
      teardown(machine);
    };
  }, [machine]);
  return machine;
}
