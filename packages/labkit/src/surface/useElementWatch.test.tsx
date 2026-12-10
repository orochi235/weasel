import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useElementWatch } from './useElementWatch';

const observed = new Set<Element>();

class RecordingObserver {
  observe(el: Element): void {
    observed.add(el);
  }
  unobserve(el: Element): void {
    observed.delete(el);
  }
  disconnect(): void {
    observed.clear();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', RecordingObserver);
});

afterEach(() => {
  observed.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useElementWatch', () => {
  it('keeps observing an element watched under two keys when one of them stops', () => {
    const { result } = renderHook(() => useElementWatch(() => {}));
    const el = document.createElement('div');
    result.current.watch('container', el);
    result.current.watch('tile:a', el);
    vi.runAllTimers();
    result.current.watch('tile:a', null);
    expect(observed.has(el)).toBe(true);
    result.current.watch('container', null);
    expect(observed.has(el)).toBe(false);
  });
});
