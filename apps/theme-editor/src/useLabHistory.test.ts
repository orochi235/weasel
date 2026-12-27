import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useLabHistory } from './useLabHistory';

interface S {
  n: number;
  s: string;
}
const INITIAL: S = { n: 1, s: 'a' };

describe('useLabHistory', () => {
  it('starts with nothing to undo', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
    expect(result.current.state).toEqual(INITIAL);
  });

  it('undoes and redoes an edit', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    act(() => result.current.update({ n: 2, s: 'a' }, 'n'));
    expect(result.current.state.n).toBe(2);
    expect(result.current.canUndo).toBe(true);

    act(() => result.current.undo());
    expect(result.current.state.n).toBe(1);
    expect(result.current.canRedo).toBe(true);

    act(() => result.current.redo());
    expect(result.current.state.n).toBe(2);
  });

  it('takes an edit in flight back exactly, leaving no step', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    act(() => result.current.input({ n: 2, s: 'a' }, 'n'));
    act(() => result.current.input({ n: 3, s: 'a' }, 'n'));
    expect(result.current.state.n).toBe(3);
    expect(result.current.committed).toBe(INITIAL);
    act(() => result.current.cancelInput());
    expect(result.current.state).toBe(INITIAL);
    expect(result.current.canUndo).toBe(false);
  });

  it('commits an edit in flight as one step when it ends', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    act(() => result.current.update({ n: 9, s: 'z' }, 'other'));
    act(() => result.current.input({ n: 2, s: 'z' }, 'n'));
    act(() => result.current.input({ n: 3, s: 'z' }, 'n'));
    act(() => result.current.update({ n: 4, s: 'z' }, 'n'));
    expect(result.current.state.n).toBe(4);
    act(() => result.current.undo());
    expect(result.current.state).toEqual({ n: 9, s: 'z' });
  });

  it('leaves no step for an edit in flight that ends on an equal state', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    act(() => result.current.input({ n: 2, s: 'a' }, 'n'));
    act(() => result.current.update({ ...INITIAL }, 'n'));
    expect(result.current.state).toBe(INITIAL);
    expect(result.current.canUndo).toBe(false);
  });

  it('collapses a drag on one control into a single undo step', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    act(() => {
      for (let n = 2; n <= 12; n += 1) result.current.update({ n, s: 'a' }, 'n');
    });
    expect(result.current.state.n).toBe(12);

    // One undo returns to before the drag, not to n = 11.
    act(() => result.current.undo());
    expect(result.current.state.n).toBe(1);
    expect(result.current.canUndo).toBe(false);
  });

  it('keeps edits to different controls as separate steps', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    act(() => result.current.update({ n: 2, s: 'a' }, 'n'));
    act(() => result.current.update({ n: 2, s: 'b' }, 's'));

    act(() => result.current.undo());
    expect(result.current.state).toEqual({ n: 2, s: 'a' });
    act(() => result.current.undo());
    expect(result.current.state).toEqual({ n: 1, s: 'a' });
  });

  it('does not push an entry when nothing changed', () => {
    const { result } = renderHook(() => useLabHistory(INITIAL));
    act(() => result.current.update(INITIAL, 'n'));
    expect(result.current.canUndo).toBe(false);
  });
});
