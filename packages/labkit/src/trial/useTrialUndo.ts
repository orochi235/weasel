import type { History } from '@weasel-js/history';
import { useLatest } from '@weasel-js/react';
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

/** The stamps a history last showed on top of its undo and its redo stacks, and the names of those steps where it
 *  gives them. */
interface Tops {
  undo: number | undefined;
  redo: number | undefined;
  undoId?: string | number | undefined;
  redoId?: string | number | undefined;
}

const NO_TOPS: Tops = { undo: undefined, redo: undefined };

/** Whether a history moving from `was` to `now` made a new change, rather than an undo, a redo, or a restore of
 *  steps no later than `restored`: by the steps' names where the history gives them, else by their stamps. */
function isNewChange(was: Tops, now: Tops, restored: number): boolean {
  if (now.undo === undefined || now.undo <= restored) return false;
  if (now.undoId === undefined) return isNewByStamp(was, now);
  // The same step on top is new only where an edit folded into it, which restamps it.
  if (now.undoId === was.undoId) return now.undo !== was.undo;
  // A redo brings the step it showed on its redo stack back on top.
  if (now.undoId === was.redoId) return false;
  // An undo moves its old top onto redo.
  return !(was.undoId !== undefined && now.redoId === was.undoId);
}

function isNewByStamp(was: Tops, now: Tops): boolean {
  if (now.undo === undefined || now.undo === was.undo) return false;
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
 * history held is a reload, not a change. A history whose steps move between
 * stacks is compared stack by stack. A history that cannot stamp its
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
      const tops = (h: Marks | Steps): Tops =>
        'undoId' in h
          ? { undo: h.undoStamp(), redo: h.redoStamp(), undoId: h.undoId(), redoId: h.redoId() }
          : { undo: h.undoStamp(), redo: h.redoStamp() };
      const mark = tops(marks);
      const step = tops(steps);
      // Tops are compared only with how the same stack last stood: a history that moves to another stack and back
      // has made no step for it, and two stacks' names are numbered apart.
      const stack = steps.stack() ?? steps;
      const newMark = isNewChange(seen.current.get(marks) ?? NO_TOPS, mark, restored);
      const newStep = isNewChange(seen.current.get(stack) ?? NO_TOPS, step, restored);
      seen.current.set(marks, mark);
      seen.current.set(stack, step);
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
