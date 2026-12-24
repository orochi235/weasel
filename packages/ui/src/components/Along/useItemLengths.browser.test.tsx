import { renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useRunGap } from './useItemLengths';
import { layoutWidth } from './layoutWidth';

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

test('keeps a gap under half a px, which offsetWidth rounds to 0', () => {
  const root = document.body.appendChild(document.createElement('div'));
  root.style.cssText = 'width: 300px; column-gap: 0.1%;';
  const hook = renderHook(() => useRunGap({ current: root }));
  try {
    expect(hook.result.current).toBeCloseTo(0.3, 2);
  } finally {
    hook.unmount();
    root.remove();
  }
});

test('gives 0 for an element with no layout box, whatever width it specifies', () => {
  const el = document.body.appendChild(document.createElement('div'));
  el.style.cssText = 'display: none; width: 40px;';
  try {
    expect(layoutWidth(el)).toBe(0);
  } finally {
    el.remove();
  }
});
