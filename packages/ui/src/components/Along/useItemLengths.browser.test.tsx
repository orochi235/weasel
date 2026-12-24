import { renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useRunGap } from './useItemLengths';

test.each([
  ['10%', 20],
  ['calc(5% + 4px)', 14],
  ['min(10%, 18px)', 18],
  ['max(5%, 12px)', 12],
  ['clamp(12px, 8%, 18px)', 16],
])('resolves %s against the curved row content box', (columnGap, expected) => {
  const root = document.body.appendChild(document.createElement('div'));
  root.style.cssText = 'width: 220px; padding: 0 10px; box-sizing: border-box;';
  root.style.columnGap = columnGap;
  const hook = renderHook(() => useRunGap({ current: root }));
  try {
    expect(hook.result.current).toBe(expected);
  } finally {
    hook.unmount();
    root.remove();
  }
});
