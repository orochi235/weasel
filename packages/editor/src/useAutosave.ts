import { after } from '@weasel-js/registry';
import { onLeave, type RecordCache } from '@weasel-js/storage';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { type SessionEntry, writeAutosave } from './sessionStore';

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
  /** Identifies the document and store. A changed element flushes the old target's pending save before scheduling the new one.
   *  Its writer must still read the old document when the target changes. */
  target?: readonly unknown[];
  /** Called when a save lands or fails. A waiting capture replaced by a newer one has no report. Includes the error when `write` threw or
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
   *  second call of a release does nothing. Hold before replacing a session's contents in place to capture any
   *  pending edit for its original keys. */
  hold(): () => void;
}

function sameTarget(a: readonly unknown[] = [], b: readonly unknown[] = []): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}

/**
 * Keeps a document in storage: runs `write` a short delay after each change, and at once on unmount or when the page
 * goes away or turns hidden. A writer reads the document for its own target, even during a switch.
 * `write` returning null skips that save. The handle it returns holds saves off, for a while the document shows something not to be kept.
 */
export function useAutosave(write: () => SessionWrite | null, opts: AutosaveOptions = {}): AutosaveHandle {
  return useAutosaveSource(write, opts);
}

type Writer = () => SessionWrite | null;
type SourceOptions = AutosaveOptions & { retryFailedOnLeave?: boolean; paired?: boolean; mutableTarget?: object };

interface Target {
  write: Writer;
  opts: SourceOptions;
  pending: (() => void) | null;
  captured: number;
  landed: number;
  immediate: boolean;
  failed: boolean;
}

function capture(target: Target, immediate: boolean): void {
  const report = (ok: boolean, ...error: [unknown?]): void => {
    try {
      target.opts.onSaved?.(ok, ...error);
    } catch (thrown) {
      console.error('weasel useAutosave: onSaved threw.', thrown);
    }
  };
  let entries: SessionWrite | null;
  try {
    entries = target.write();
  } catch (error) {
    target.captured += 1;
    target.failed = true;
    if (target.opts.onSaved) report(false, error);
    else console.error('weasel useAutosave: write threw, so nothing was saved.', error);
    return;
  }
  if (entries === null) return;
  const revision = ++target.captured;
  target.failed = false;
  target.immediate = immediate;
  const { primary, dependents = [] } = entries;
  void writeAutosave(primary, dependents, target.opts.records, immediate, target.opts.paired ?? false).then((ok) => {
    if (ok === undefined) return;
    if (ok) target.landed = Math.max(target.landed, revision);
    if (revision === target.captured) target.failed = !ok;
    report(ok);
  }, (error: unknown) => {
    if (revision === target.captured) target.failed = true;
    if (target.opts.onSaved) report(false, error);
    else console.error('weasel useAutosave: the save failed, so nothing was saved.', error);
  });
}

export function useAutosaveSource(
  write: Writer,
  opts: SourceOptions,
  subscribe?: (schedule: () => void) => () => void,
): AutosaveHandle {
  const targetRef = useRef<Target | null>(null);
  const holdsRef = useRef(0);

  const flush = useCallback((immediate = false): void => {
    const target = targetRef.current;
    if (!target) return;
    const pending = target.pending;
    target.pending = null;
    pending?.();
    if (holdsRef.current === 0 && (pending
      || (target.failed && target.opts.retryFailedOnLeave)
      || (immediate && target.opts.records && !target.immediate && !target.failed && target.captured > target.landed))) {
      capture(target, immediate);
    }
  }, []);

  const schedule = useCallback(() => {
    const target = targetRef.current;
    if (!target || holdsRef.current > 0) return;
    target.pending?.();
    target.pending = after(target.opts.debounceMs ?? 300, () => flush());
  }, [flush]);

  useEffect(() => {
    const before = targetRef.current;
    const changed = before === null || before.opts.records !== opts.records || !sameTarget(before.opts.target, opts.target);
    if (changed) {
      if (before?.opts.mutableTarget && before.opts.mutableTarget === opts.mutableTarget) {
        before.pending?.();
        before.pending = null;
      } else flush();
      targetRef.current = { write, opts, pending: null, captured: 0, landed: 0, immediate: false, failed: false };
    } else {
      const previousOptions = before.opts;
      before.write = write;
      before.opts = opts;
      if ('revision' in opts && 'revision' in previousOptions && Object.is(previousOptions.revision, opts.revision)) return;
    }
    schedule();
  });

  useEffect(() => subscribe?.(schedule), [subscribe, schedule]);

  useEffect(() => {
    const stop = onLeave(() => flush(true));
    return () => {
      stop();
      flush();
      targetRef.current = null;
    };
  }, [flush]);

  const hold = useCallback((): (() => void) => {
    if (targetRef.current?.pending) flush();
    holdsRef.current += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holdsRef.current -= 1;
      if (holdsRef.current === 0) schedule();
    };
  }, [flush, schedule]);
  return useMemo(() => ({ hold }), [hold]);
}
