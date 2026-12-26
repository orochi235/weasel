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

/** Whether a machine `useModeMachine` made records, and on which history. */
interface Recording {
  readonly history: CreateModeMachineOptions['history'];
  attached: boolean;
  /** Its layout cleanup stopped it, as StrictMode's simulated unmount does, so its next layout effect attaches it. */
  stopped: boolean;
}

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
  // Each machine made here that may still record, and how. Recording follows the machine alone, which is remade only
  // for a new history or set of modes; the accessor follows the host, so a new wrapper over the same history moves it
  // without closing the mode.
  const recordings = useRef(new Map<ModeMachine, Recording>());
  // Attached in an insertion effect, which runs before any descendant's layout or passive effect, so an edit a child
  // makes on mount is the open mode's.
  useInsertionEffect(() => {
    const all = recordings.current;
    for (const [other, rec] of all) {
      if (other === machine) continue;
      // A machine remade over the same history must let go of its journal before the new one opens its own; one over
      // another history lets go in its layout cleanup, as an unmount does.
      if (rec.attached && rec.history === history) {
        rec.attached = false;
        teardown(other);
      }
      if (!rec.attached) all.delete(other);
    }
    const rec: Recording = { history, attached: false, stopped: false };
    all.set(machine, rec);
    machine.attach();
    rec.attached = true;
  }, [machine, history]);
  useInsertionEffect(() => {
    // An attach that threw leaves the host as it was.
    if (!recordings.current.get(machine)?.attached) return;
    host.setActiveJournalAccessor(() => machine.getActiveJournal());
    return () => host.setActiveJournalAccessor(null);
  }, [host, machine]);
  // Stopped in a layout effect's cleanup, which an unmount runs after the insertion effects' and StrictMode runs
  // again, re-attaching on its second mount.
  useLayoutEffect(() => {
    const held = recordings.current;
    const rec = held.get(machine);
    if (rec?.stopped) {
      rec.stopped = false;
      machine.attach();
      rec.attached = true;
    }
    return () => {
      const was = held.get(machine);
      if (!was?.attached) return;
      was.attached = false;
      was.stopped = true;
      teardown(machine);
    };
  }, [machine]);
  return machine;
}
