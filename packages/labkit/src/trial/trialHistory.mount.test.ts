import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type TrialHistorySource, useMountedHistory } from './trialHistory';

const source = (): TrialHistorySource => ({
  canUndo: () => true,
  canRedo: () => false,
  undo: () => {},
  redo: () => {},
  subscribe: () => () => {},
  record: () => {},
});

describe('useMountedHistory', () => {
  it('keeps a history two consumers registered while the other one still holds it', () => {
    const shared = source();
    const { result } = renderHook(() => useMountedHistory());
    let releaseFirst = () => {};
    act(() => {
      releaseFirst = result.current.mount(shared);
      result.current.mount(shared);
    });
    act(() => releaseFirst());
    expect(result.current.history).toBe(shared);
    expect(result.current.current()).toBe(shared);
  });
});
