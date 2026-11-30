import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { edgeIdOf } from '@weasel-js/diagram';
import { insertOn, useEdgeHover } from '../DiagramOverlaysDemo';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('useEdgeHover', () => {
  it('clears an edge’s hover once the pointer has left it and its "+"', () => {
    const { result } = renderHook(() => useEdgeHover());
    act(() => result.current.onHover('ab'));
    act(() => result.current.onHover(null));
    expect(result.current.hovered).toBe('ab');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current.hovered).toBeNull();
  });

  it('keeps it while the pointer is on the "+"', () => {
    const { result } = renderHook(() => useEdgeHover());
    act(() => result.current.onHover('ab'));
    act(() => result.current.onHover(null));
    act(() => result.current.stay());
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current.hovered).toBe('ab');
    act(() => result.current.leave());
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current.hovered).toBeNull();
  });
});

describe('insertOn', () => {
  it('splits an edge once, however many times the "+" is clicked before the next render', () => {
    const start = { nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }], edges: [{ from: 'a', to: 'b' }] };
    const ab = edgeIdOf(start.edges[0]!);
    const once = insertOn(start, ab, 'step 1');
    expect(once.edges.map(edgeIdOf)).toEqual([edgeIdOf({ from: 'a', to: 'step 1' }), edgeIdOf({ from: 'step 1', to: 'b' })]);
    expect(insertOn(once, ab, 'step 2')).toBe(once);
  });
});
