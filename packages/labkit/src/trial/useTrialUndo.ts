import type { History } from '@weasel-js/core';
import { useLatest } from '@weasel-js/core';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { AnnotationsApi } from '../annotations/types';
import { restoredEditStamp } from '../undo/editStamp';
import type { UndoBindings } from './TrialChrome';
import type { TrialHistorySource } from './trialHistory';
import { type Steps, trialSteps, trialUndoBindings } from './trialUndo';

/** What a trial's Undo and Redo step (`trialUndoBindings`), with its two histories kept one order. The bindings
 *  keep their identity while what they answer holds, so the chrome they reach does not rebuild for them. */
export function useTrialUndo(args: {
  declaresUndo: boolean;
  marks: { moves: { undo: boolean; redo: boolean }; store: AnnotationsApi } | null;
  own: TrialHistorySource | null;
  snapshots: History | undefined;
}): UndoBindings | undefined {
  const { declaresUndo, marks, own, snapshots } = args;
  const steps = useMemo(
    () => trialSteps(declaresUndo, own, snapshots),
    [declaresUndo, own, snapshots],
  );
  useCrossRedo(marks?.store ?? null, steps);
  const bindings = trialUndoBindings(args);
  const latest = useLatest(bindings);
  const undo = useCallback(() => latest.current?.undo(), [latest]);
  const redo = useCallback(() => latest.current?.redo(), [latest]);
  const bound = bindings !== undefined;
  const canUndo = bindings?.canUndo ?? false;
  const canRedo = bindings?.canRedo ?? false;
  return useMemo(
    () => (bound ? { canUndo, canRedo, undo, redo } : undefined),
    [bound, canUndo, canRedo, undo, redo],
  );
}

type Marks = Pick<AnnotationsApi, 'subscribe' | 'undoStamp' | 'redoStamp' | 'dropRedo'>;

/** The stamps a history last showed on top of its undo and its redo stacks. */
interface Tops {
  undo: number | undefined;
  redo: number | undefined;
}

const NO_TOPS: Tops = { undo: undefined, redo: undefined };

/** Whether a history moving from `was` to `now` made a new change, rather than an undo, a redo, or a restore of
 *  steps no later than `restored`. */
function isNewChange(was: Tops, now: Tops, restored: number): boolean {
  if (now.undo === undefined || now.undo === was.undo || now.undo <= restored) return false;
  // A redo brings the step it showed on its redo stack back on top.
  if (now.undo === was.redo) return false;
  // An undo moves its old top onto redo, leaving an older step on top.
  return !(was.undo !== undefined && now.redo === was.undo && now.undo < was.undo);
}

/**
 * Keeps a trial's two undo histories one order: a new change on the marks
 * drops what `steps` could redo, and one on `steps` drops what the marks
 * could. A change is told from an undo or a redo by what each side's stacks
 * showed before it, never by its stamp against the other side's, since an
 * instrument history stamps whole milliseconds; a step no later than a restored
 * history held is a reload, not a change. A history that cannot stamp its
 * steps is never seen changing, and one that cannot drop its redo keeps it.
 * `steps` should keep its identity across renders; a new one is checked as it
 * arrives, since the trial's snapshots only exist once its first change has
 * made them.
 */
function useCrossRedo(marks: Marks | null, steps: Steps | undefined): void {
  const seen = useRef(new WeakMap<object, Tops>());
  useEffect(() => {
    if (!marks || !steps) return;
    const check = (): void => {
      const restored = restoredEditStamp();
      const tops = (h: Marks | Steps): Tops => ({ undo: h.undoStamp(), redo: h.redoStamp() });
      const mark = tops(marks);
      const step = tops(steps);
      const newMark = isNewChange(seen.current.get(marks) ?? NO_TOPS, mark, restored);
      const newStep = isNewChange(seen.current.get(steps) ?? NO_TOPS, step, restored);
      seen.current.set(marks, mark);
      seen.current.set(steps, step);
      if (newMark) steps.dropRedo();
      if (newStep) marks.dropRedo();
    };
    const offMarks = marks.subscribe(check);
    const offSteps = steps.subscribe(check);
    check();
    return () => {
      offMarks();
      offSteps();
    };
  }, [marks, steps]);
}
