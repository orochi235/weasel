import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SIDE, sideFitIn, useSeamWidth } from './sideFit';

it('stacks the panels exactly when the body cannot hold the canvas, the seam, and the narrowest sidebar', () => {
  const least = 560 + SIDE.seam + SIDE.min;
  expect(sideFitIn(0)).toEqual({ max: SIDE.max, stacked: false });
  expect(sideFitIn(least)).toEqual({ max: SIDE.min, stacked: false });
  expect(sideFitIn(least - 1).stacked).toBe(true);
  expect(sideFitIn(least + 100)).toEqual({ max: SIDE.min + 100, stacked: false });
  expect(sideFitIn(2000).max).toBe(SIDE.max);
});

it('leaves the chosen width as it was when a drag is canceled', () => {
  const { result } = renderHook(() => useSeamWidth(260));
  // The frame shows 220 of the 260 chosen; a drag runs to 210, and Escape hands the 220 it began at back.
  act(() => result.current.edits.onInput(210));
  expect(result.current.width).toBe(210);
  act(() => {
    result.current.edits.onInput(220);
    result.current.edits.onCancel();
  });
  expect(result.current.width).toBe(260);
});

it('leaves the chosen width as it was on a release where the drag began', () => {
  const { result } = renderHook(() => useSeamWidth(260));
  act(() => {
    result.current.edits.onInput(220);
    result.current.edits.onCancel();
  });
  expect(result.current.width).toBe(260);
});

it('keeps the width a drag or a keyboard step ends on', () => {
  const { result } = renderHook(() => useSeamWidth(260));
  act(() => result.current.edits.onInput(300));
  act(() => result.current.edits.onChange(300));
  expect(result.current.width).toBe(300);
  // A keyboard step reports its size and settles on it at once.
  act(() => {
    result.current.edits.onInput(299);
    result.current.edits.onChange(299);
  });
  expect(result.current.width).toBe(299);
});
