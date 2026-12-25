import { deepEqual } from '@weasel-js/registry';
import { type RefObject, useCallback, useRef } from 'react';
import type { AnnotationsApi } from '../annotations/types';
import type { TrialRecord } from '../state/types';
import { readTrialEdit } from './trialEdit';
import type { TrialHistorySource } from './trialHistory';
import type { TrialSnapshot } from './useTrialSnapshot';
import { GESTURE_MS, type GesturePath, STATE_PATH, type WriteGesture } from './writeGesture';

/** What `useWriteGestures` reads. */
export interface WriteGesturesOptions {
  /** The gesture the trial's last config write or state draft began or continued, which these read and replace. */
  lastWriteRef: RefObject<WriteGesture | null>;
  trialId: string;
  stored: () => TrialRecord | undefined;
  snapshot: TrialSnapshot;
  ownHistory: () => TrialHistorySource | null;
  marks: RefObject<Pick<AnnotationsApi, 'undoStamp'> | null>;
}

/** How a trial's config writes and state drafts group into gestures, each one undo step. */
export function useWriteGestures({
  lastWriteRef,
  trialId,
  stored,
  snapshot,
  ownHistory,
  marks,
}: WriteGesturesOptions) {
  const gestures = useRef(0);

  /** Any edit recorded since, on this trial's histories or its marks, ends the gesture. */
  const version = useCallback(
    (): string =>
      `${marks.current?.undoStamp() ?? ''}:${stored()?.history?.getVersion() ?? -1}:${ownHistory()?.undoStamp?.() ?? ''}`,
    [marks, stored, ownHistory],
  );

  /** The gesture the last write began, if a write to `path` now continues it. */
  const continuing = useCallback(
    (path: GesturePath): WriteGesture | null => {
      const last = lastWriteRef.current;
      // A clock set back since the last write (a machine waking to a corrected time) gives a negative gap: a new gesture.
      const gap = last === null ? Infinity : Date.now() - last.at;
      const same =
        last !== null &&
        last.path === path &&
        (last.open || (gap >= 0 && gap < GESTURE_MS)) &&
        last.version === version();
      return same ? last : null;
    },
    [lastWriteRef, version],
  );

  /** How a gesture whose first write found `before` tells it is back there: `back` where the write gave one. */
  const backOf = useCallback(
    (
      before: TrialRecord | undefined,
      back: (() => boolean) | undefined,
    ): (() => boolean) | null => {
      if (back) return back;
      if (!before) return null;
      const start = readTrialEdit(before);
      return () => {
        const now = stored();
        return now !== undefined && deepEqual(readTrialEdit(now), start);
      };
    },
    [stored],
  );

  /** The key a write's step coalesces under: its gesture's, or a new one's. */
  const keyFor = useCallback(
    (same: WriteGesture | null): string =>
      same?.key ?? `labkit:config:${trialId}:${++gestures.current}`,
    [trialId],
  );

  /** Snapshots for a write to `path`, unless it continues gesture `same`, and makes that gesture the last. A write
   *  recorded as `op` says with `back` how its gesture tells it is back where it started; one recorded as the
   *  trial's record compares that. */
  const recordWrite = useCallback(
    (
      path: GesturePath,
      draft: boolean,
      same: WriteGesture | null,
      key: string,
      op?: { op: NonNullable<Parameters<TrialSnapshot>[1]>; back: () => boolean },
    ): WriteGesture => {
      // The entry a gesture's first write recorded already holds the state
      // from before it, and reads the state to redo to when it is undone.
      let back = same ? same.back : null;
      let entry = same ? same.entry : null;
      if (!same) {
        const before = stored();
        const recorded =
          path === STATE_PATH
            ? snapshot('state.change', op?.op)
            : snapshot('config.change', op?.op) || snapshot(`config.change:${path}`, op?.op);
        back = recorded && !ownHistory() ? backOf(before, op?.back) : null;
        entry = back ? (stored()?.history?.getVersion() ?? null) : null;
      }
      const gesture: WriteGesture = {
        path,
        at: Date.now(),
        version: version(),
        back,
        entry,
        open: draft,
        key,
      };
      lastWriteRef.current = gesture;
      return gesture;
    },
    [lastWriteRef, stored, snapshot, ownHistory, version, backOf],
  );

  /** A gesture back where it started has made no step: take back the one its first write recorded, while
   *  nothing has been recorded over it. */
  const takeBackIfUnchanged = useCallback((): void => {
    const { back, entry } = lastWriteRef.current ?? {};
    const history = stored()?.history;
    if (!back || !history?.canUndo() || history.getVersion() !== entry) return;
    if (!back()) return;
    history.undo();
    history.dropRedo();
    lastWriteRef.current = null;
  }, [lastWriteRef, stored]);

  return { version, continuing, keyFor, recordWrite, takeBackIfUnchanged };
}
