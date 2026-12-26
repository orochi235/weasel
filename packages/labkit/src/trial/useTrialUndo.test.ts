import { act, renderHook } from '@testing-library/react';
import { createScene, type RectPose } from '@weasel-js/core';
import { describe, expect, it, vi } from 'vitest';
import type { AnnotationsApi } from '../annotations/types';
import { sceneTrialHistory, stampSceneEdits } from '../scene/sceneTrialHistory';
import { editStamp, seedEditStamp } from '../undo/editStamp';
import type { TrialHistorySource } from './trialHistory';
import { useTrialUndo } from './useTrialUndo';

/** A history stamped `stamp` on top, with a redo to drop. */
function side(stamp: number) {
  const listeners = new Set<() => void>();
  let top = stamp;
  return {
    top: (next: number) => {
      top = next;
      for (const l of listeners) l();
    },
    dropRedo: vi.fn(),
    undoStamp: () => top,
    redoStamp: () => undefined,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

describe('useTrialUndo', () => {
  it("keeps both histories' restored redo, and drops the other side's on a new change", () => {
    const restored = Date.now() - 10_000;
    const marks = side(restored);
    const steps = side(restored + 1);
    // As restoring the two histories does.
    seedEditStamp(restored + 1);
    const own = {
      ...steps,
      canUndo: () => true,
      canRedo: () => true,
      undo: () => undefined,
      redo: () => undefined,
      record: () => undefined,
    } as unknown as TrialHistorySource;
    const store = { ...marks, undo: () => true, redo: () => true, redoStamp: () => undefined };
    renderHook(() =>
      useTrialUndo({
        declaresUndo: true,
        marks: { moves: { undo: true, redo: true }, store: store as unknown as AnnotationsApi },
        own,
        snapshots: undefined,
      }),
    );
    expect(marks.dropRedo).not.toHaveBeenCalled();
    expect(steps.dropRedo).not.toHaveBeenCalled();

    act(() => steps.top(editStamp()));
    expect(marks.dropRedo).toHaveBeenCalledTimes(1);
    expect(steps.dropRedo).not.toHaveBeenCalled();
  });

  it("drops an undone mark's redo for an instrument edit stamped in the same millisecond", () => {
    const listeners = new Set<() => void>();
    const tops = { mark: undefined as number | undefined, redo: undefined as number | undefined };
    const step = { undo: undefined as number | undefined };
    const emit = () => {
      for (const l of listeners) l();
    };
    const subscribe = (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    };
    const store = {
      undoStamp: () => tops.mark,
      redoStamp: () => tops.redo,
      dropRedo: vi.fn(),
      subscribe,
      undo: () => true,
      redo: () => true,
    };
    const own = {
      canUndo: () => step.undo !== undefined,
      canRedo: () => false,
      undo: () => undefined,
      redo: () => undefined,
      undoStamp: () => step.undo,
      redoStamp: () => undefined,
      dropRedo: vi.fn(),
      subscribe,
      record: () => undefined,
    } as TrialHistorySource;
    renderHook(() =>
      useTrialUndo({
        declaresUndo: true,
        marks: { moves: { undo: false, redo: false }, store: store as unknown as AnnotationsApi },
        own,
        snapshots: undefined,
      }),
    );
    const ms = Math.floor(editStamp()) + 5;
    act(() => {
      tops.mark = ms + 0.001;
      emit();
    });
    act(() => {
      tops.redo = tops.mark;
      tops.mark = undefined;
      emit();
    });
    expect(store.dropRedo).not.toHaveBeenCalled();
    act(() => {
      step.undo = ms;
      emit();
    });
    expect(store.dropRedo).toHaveBeenCalledTimes(1);
  });

  /** A scene trial with one scene edit on its main stack and a mark undone onto redo, while a journal is open. */
  function sceneWithUndoneMark() {
    const scene = createScene<{ n: number }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const stamps = new Map<number, number>();
    const stop = stampSceneEdits(scene, stamps);
    const own = sceneTrialHistory(scene, stamps);
    const listeners = new Set<() => void>();
    const tops = { mark: undefined as number | undefined, redo: undefined as number | undefined };
    const emit = () => {
      for (const l of listeners) l();
    };
    const store = {
      undoStamp: () => tops.mark,
      redoStamp: () => tops.redo,
      dropRedo: vi.fn(() => {
        tops.redo = undefined;
      }),
      subscribe: (l: () => void) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
      undo: () => true,
      redo: () => true,
    };
    const add = (n: number) =>
      scene.add({
        kind: 'mark',
        layer: 'main',
        data: { n },
        pose: { x: n, y: 0, width: 1, height: 1 },
      });
    act(() => void add(1));
    renderHook(() =>
      useTrialUndo({
        declaresUndo: true,
        marks: { moves: { undo: false, redo: true }, store: store as unknown as AnnotationsApi },
        own,
        snapshots: undefined,
      }),
    );
    const journal = scene.history.beginJournal({ label: 'session' });
    act(() => void add(2));
    act(() => {
      tops.mark = editStamp();
      emit();
    });
    act(() => {
      tops.redo = tops.mark;
      tops.mark = undefined;
      emit();
    });
    // What the edits above dropped is not under test.
    store.dropRedo.mockClear();
    return { scene, journal, store, add, stop };
  }

  it.each([
    ['canceled', (s: ReturnType<typeof sceneWithUndoneMark>) => s.journal.cancel()],
    ['suspended', (s: ReturnType<typeof sceneWithUndoneMark>) => s.journal.suspend()],
    [
      'suspended and resumed',
      (s: ReturnType<typeof sceneWithUndoneMark>) => {
        s.journal.suspend();
        s.scene.history.resumeJournal(s.journal);
      },
    ],
    [
      'opened inside another, then canceled',
      (s: ReturnType<typeof sceneWithUndoneMark>) => {
        const inner = s.journal.beginJournal({ label: 'inner' });
        inner.cancel();
      },
    ],
  ] as const)("keeps an undone mark's redo when a journal is %s", (_, leave) => {
    const s = sceneWithUndoneMark();
    act(() => leave(s));
    expect(s.store.dropRedo).not.toHaveBeenCalled();
    s.stop();
  });

  it("keeps an undone mark's redo when an empty journal commits", () => {
    const s = sceneWithUndoneMark();
    act(() => s.journal.cancel());
    const empty = s.scene.history.beginJournal({ label: 'empty' });
    act(() => empty.commit());
    expect(s.store.dropRedo).not.toHaveBeenCalled();
    s.stop();
  });

  it.each([
    ['inside the journal', (s: ReturnType<typeof sceneWithUndoneMark>) => s.add(3)],
    [
      'by the journal committing its edit',
      (s: ReturnType<typeof sceneWithUndoneMark>) => s.journal.commit(),
    ],
    [
      'over the suspended journal',
      (s: ReturnType<typeof sceneWithUndoneMark>) => {
        s.journal.suspend();
        s.add(3);
      },
    ],
  ] as const)("drops an undone mark's redo for a real edit %s", (_, edit) => {
    const s = sceneWithUndoneMark();
    act(() => void edit(s));
    expect(s.store.dropRedo).toHaveBeenCalledTimes(1);
    s.stop();
  });
});
