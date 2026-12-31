import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flowProperties, rangeFlow, useRangeFlow } from './rangeFlow';

describe('rangeFlow', () => {
  it.each([
    ['horizontal-tb', 'ltr', { axis: 'x', start: 'left', block: 'top' }],
    ['horizontal-tb', 'rtl', { axis: 'x', start: 'right', block: 'top' }],
    ['', '', { axis: 'x', start: 'left', block: 'top' }],
    ['lr-tb', 'ltr', { axis: 'x', start: 'left', block: 'top' }],
    ['vertical-rl', 'ltr', { axis: 'y', start: 'top', block: 'right' }],
    ['vertical-rl', 'rtl', { axis: 'y', start: 'bottom', block: 'right' }],
    ['vertical-lr', 'ltr', { axis: 'y', start: 'top', block: 'left' }],
    ['vertical-lr', 'rtl', { axis: 'y', start: 'bottom', block: 'left' }],
    ['sideways-rl', 'ltr', { axis: 'y', start: 'top', block: 'right' }],
    ['sideways-lr', 'ltr', { axis: 'y', start: 'bottom', block: 'left' }],
    ['sideways-lr', 'rtl', { axis: 'y', start: 'top', block: 'left' }],
    ['tb-rl', 'ltr', { axis: 'y', start: 'top', block: 'right' }],
    ['tb-lr', 'ltr', { axis: 'y', start: 'top', block: 'left' }],
  ])('%s %s runs as the native thumb does', (mode, dir, flow) => {
    expect(rangeFlow(mode, dir)).toEqual(flow);
  });

  it('writes nothing for a left-to-right horizontal range, whose paint is the stylesheet\'s fallback', () => {
    expect(Object.values(flowProperties(rangeFlow('horizontal-tb', 'ltr'))).every((v) => v === null)).toBe(true);
  });

  it('turns the marks and the thumb\'s centering across a vertical range', () => {
    expect(flowProperties(rangeFlow('vertical-rl', 'rtl'))).toEqual({
      '--wzl-range-start': 'bottom',
      '--wzl-range-end': 'top',
      '--wzl-range-cross': 'left',
      '--wzl-range-mark-size': '75% 1px',
      '--wzl-range-track-mark-size': '100% 1px',
      '--wzl-range-thumb-x': '-1',
      '--wzl-range-thumb-y': '0',
    });
    expect(flowProperties(rangeFlow('vertical-lr', 'ltr'))['--wzl-range-thumb-x']).toBe('1');
  });
});

describe('useRangeFlow', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the flow again when the range resizes, with no render', () => {
    const resized: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: (entries: ResizeObserverEntry[]) => void) { resized.push(() => callback([])); }
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    const range = document.createElement('input');
    document.body.append(range);
    try {
      renderHook(() => useRangeFlow({ current: range }));
      expect(range.style.getPropertyValue('--wzl-range-start')).toBe('');
      range.style.setProperty('direction', 'rtl');
      expect(resized).toHaveLength(1);
      resized[0]();
      expect(range.style.getPropertyValue('--wzl-range-start')).toBe('right');
    } finally {
      range.remove();
    }
  });
});
