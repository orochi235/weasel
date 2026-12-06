import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installResizeObserver } from './labHarness';
import { useOverflowing } from './useOverflowing';

installResizeObserver();

/** An element whose content is `content` px tall in a box 100 px tall. */
function scroller(content: () => number): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'clientHeight', { value: 100 });
  Object.defineProperty(el, 'scrollHeight', { get: content });
  document.body.append(el);
  return el;
}

describe('useOverflowing', () => {
  it('stops reporting overflow once its element is taken away', () => {
    const el = scroller(() => 200);
    const { result, rerender } = renderHook(({ target }) => useOverflowing(target), { initialProps: { target: el as HTMLElement | null } });
    expect(result.current).toBe(true);
    rerender({ target: null });
    expect(result.current).toBe(false);
  });
});
