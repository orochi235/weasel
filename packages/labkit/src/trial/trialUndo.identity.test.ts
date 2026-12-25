/** A trial over an instrument history stamping whole milliseconds tells its steps apart by their names. */
import { act, renderHook } from '@testing-library/react';
import { createEmitter } from '@weasel-js/registry';
import { describe, expect, it } from 'vitest';
import type { AnnotationsApi } from '../annotations/types';
import { editStamp } from '../undo/editStamp';
import type { TrialHistorySource } from './trialHistory';
import { useTrialUndo } from './useTrialUndo';

type Step = { id: number; at: number };

/** Two stacks, each step stamped by `stamp` and named by `named`. */
function stacks(stamp: () => number, named: boolean) {
  let next = 0;
  const done: Step[] = [];
  let undone: Step[] = [];
  const changed = createEmitter();
  return {
    edit() {
      done.push({ id: ++next, at: stamp() });
      undone = [];
      changed.emit();
    },
    undo() {
      const step = done.pop();
      if (step) undone.unshift(step);
      changed.emit();
      return step !== undefined;
    },
    redo() {
      const step = undone.shift();
      if (step) done.push(step);
      changed.emit();
      return step !== undefined;
    },
    canUndo: () => done.length > 0,
    canRedo: () => undone.length > 0,
    undoStamp: () => done.at(-1)?.at,
    redoStamp: () => undone[0]?.at,
    ...(named ? { undoId: () => done.at(-1)?.id, redoId: () => undone[0]?.id } : {}),
    dropRedo() {
      undone = [];
      changed.emit();
    },
    subscribe: changed.subscribe,
    record: () => {},
  };
}

function open() {
  const marks = stacks(editStamp, false);
  // An instrument's own history, stamping in whole `Date.now()` milliseconds: every step here in one.
  const own = stacks(() => 1000, true);
  renderHook(() =>
    useTrialUndo({
      declaresUndo: true,
      marks: {
        moves: { undo: marks.canUndo(), redo: marks.canRedo() },
        store: marks as unknown as AnnotationsApi,
      },
      own: own as TrialHistorySource,
      snapshots: undefined,
    }),
  );
  return { marks, own };
}

describe('an instrument history whose steps share a millisecond', () => {
  it('drops what the marks could redo on a new step', () => {
    const { marks, own } = open();
    act(() => marks.edit());
    act(() => own.edit());
    act(() => void marks.undo());
    act(() => own.edit());
    expect(marks.canRedo()).toBe(false);
  });

  it('keeps what the marks could redo across an undo and a redo of its own', () => {
    const { marks, own } = open();
    act(() => own.edit());
    act(() => own.edit());
    act(() => marks.edit());
    act(() => void marks.undo());
    act(() => void own.undo());
    act(() => void own.redo());
    expect(marks.canRedo()).toBe(true);
  });
});
