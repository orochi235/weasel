import { after } from '@weasel-js/registry';
import { onLeave, type RecordCache } from '@weasel-js/storage';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { type SessionEntry, writeSession } from './sessionStore';

/** What one save writes: the document's entry, and any entries that depend on it, as `writeSession` takes them. */
export interface SessionWrite {
  primary: SessionEntry;
  dependents?: readonly SessionEntry[];
}

/** When `useAutosave` saves, where to, and what it reports after. */
export interface AutosaveOptions {
  /** How long after a change the save runs. Defaults to 300 ms. An infinite delay saves only on unmount or when
   *  the page goes away or turns hidden. */
  debounceMs?: number;
  /** When given, a save is scheduled on mount and then only when it changes. Without it, every
   *  render schedules one. */
  revision?: unknown;
  /** Identifies the document and store. A changed element flushes the old target's pending save before scheduling the new one. */
  target?: readonly unknown[];
  /** Called after every save attempt with whether the primary entry was written, and the error when `write` threw or
   *  the save itself did. Without it, either error is logged with `console.error`. An `onSaved` that throws is logged the same way,
   *  and the saves queued behind it still run. */
  onSaved?: (ok: boolean, error?: unknown) => void;
  /** Where the entries are kept, their keys the records' names. Defaults to `localStorage`, under the keys
   *  themselves. */
  records?: RecordCache;
}

/** What `useAutosave` hands back. */
export interface AutosaveHandle {
  /** Hold saves until the release this returns: a save pending now is written first, and nothing is written while
   *  any hold stands, after a change, on unmount, or when the page goes away. The last release schedules a save. A
   *  second call of a release does nothing. */
  hold(): () => void;
}

function sameTarget(a: readonly unknown[] = [], b: readonly unknown[] = []): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}

/**
 * Keeps a document in storage: runs `write` a short delay after each change, and at once on unmount or when the page
 * goes away or turns hidden. `write` returning null skips that save. `onSaved` hears each save once its entries have
 * landed or failed. The handle it returns holds saves off, for a while the document shows something not to be kept.
 */
export function useAutosave(write: () => SessionWrite | null, opts: AutosaveOptions = {}): AutosaveHandle {
  return useAutosaveSource(write, opts);
}

export function useAutosaveSource(
  write: () => SessionWrite | null,
  opts: AutosaveOptions & { retryFailedOnLeave?: boolean },
  subscribe?: (schedule: () => void) => () => void,
): AutosaveHandle {
  const previous = useRef<{ write: typeof write; opts: typeof opts } | null>(null);
  const targetState = useRef({ failed: false });
  const pendingRef = useRef<(() => void) | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  // The save on its way, null when none is.
  const busyRef = useRef<Promise<void> | null>(null);
  const holdsRef = useRef(0);

  const schedule = useCallback(() => {
    const current = previous.current;
    if (!current) return;
    cancelRef.current?.();
    if (holdsRef.current > 0) {
      cancelRef.current = null;
      pendingRef.current = null;
      return;
    }
    const save = (): void => {
      // A save the page going away has already written must not be written again when its timer runs.
      if (pendingRef.current !== save) return;
      pendingRef.current = null;
      cancelRef.current?.();
      cancelRef.current = null;
      const source = previous.current!;
      const { onSaved, records, retryFailedOnLeave } = source.opts;
      const state = targetState.current;
      // A throwing `onSaved` is the app's bug, not the save's: it is logged, and the saves behind it still run.
      const report = (ok: boolean, ...error: [unknown?]): void => {
        try {
          onSaved?.(ok, ...error);
        } catch (thrown) {
          console.error('weasel useAutosave: onSaved threw.', thrown);
        }
      };
      let entries: SessionWrite | null;
      try {
        entries = source.write();
      } catch (error) {
        if (retryFailedOnLeave) state.failed = true;
        if (onSaved) report(false, error);
        else console.error('weasel useAutosave: write threw, so nothing was saved.', error);
        return;
      }
      if (entries === null) return;
      const { primary, dependents } = entries;
      const start = (): Promise<void> =>
        writeSession(primary, dependents, records).then((ok) => {
          if (retryFailedOnLeave) state.failed = !ok;
          report(ok);
        }, (error: unknown) => {
          if (retryFailedOnLeave) state.failed = true;
          if (onSaved) report(false, error);
          else console.error('weasel useAutosave: the save failed, so nothing was saved.', error);
        });
      // One save at a time, so each hears whether its own entries landed. With none on its way, this one starts now:
      // a save on `pagehide` cannot wait. Whatever the one before did, this one still starts.
      const run = busyRef.current ? busyRef.current.then(start, start) : start();
      busyRef.current = run;
      void run.finally(() => {
        if (busyRef.current === run) busyRef.current = null;
      });
    };
    pendingRef.current = save;
    cancelRef.current = after(current.opts.debounceMs ?? 300, save);
  }, []);

  useEffect(() => {
    const before = previous.current;
    const changed = before !== null && (before.opts.records !== opts.records || !sameTarget(before.opts.target, opts.target));
    if (changed) {
      pendingRef.current?.();
      targetState.current = { failed: false };
    }
    previous.current = { write, opts };
    if (before && !changed && 'revision' in opts && 'revision' in before.opts && Object.is(before.opts.revision, opts.revision)) return;
    schedule();
  });

  useEffect(() => subscribe?.(schedule), [subscribe, schedule]);

  useEffect(() => {
    const flush = (): void => {
      if (!pendingRef.current && !busyRef.current && targetState.current.failed) schedule();
      pendingRef.current?.();
    };
    const stop = onLeave(flush);
    return () => {
      stop();
      flush();
      previous.current = null;
      targetState.current = { failed: false };
    };
  }, [schedule]);

  const hold = useCallback((): (() => void) => {
    pendingRef.current?.();
    holdsRef.current += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holdsRef.current -= 1;
      if (holdsRef.current === 0) schedule();
    };
  }, [schedule]);
  return useMemo(() => ({ hold }), [hold]);
}
