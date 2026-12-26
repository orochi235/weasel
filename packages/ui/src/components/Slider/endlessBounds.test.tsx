import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Slider } from './Slider';
import { resolveBounds } from './stops';
import { draggedValue } from './thumbDragValues';
import { stubRect } from './testing/stubRect';
import type { Thumb } from './types';

// The gap between a finite end and an endless end's stop is never a value, bounds that fall in it included.

describe('bounds in the gap before an endless stop', () => {
  // A track 0..105 whose finite range is 0..100, and mirrored, -5..100 over 0..100.
  const high = (bounds: [number, number]) => resolveBounds({ value: 50, bounds }, { thumbs: [], index: 0 }, 0, 105, undefined, [0, 100]);
  const low = (bounds: [number, number]) => resolveBounds({ value: 50, bounds }, { thumbs: [], index: 0 }, -5, 100, undefined, [0, 100]);

  it('moves an upper end in the gap down to the finite end, and a lower end up to the stop', () => {
    expect(high([0, 103])).toEqual([0, 100]);
    expect(high([102, 105])).toEqual([105, 105]);
    expect(low([-3, 50])).toEqual([0, 50]);
    expect(low([-5, -2])).toEqual([-5, -5]);
  });

  it('collapses a pair wholly inside the gap onto the finite end', () => {
    expect(high([101, 104])).toEqual([100, 100]);
    expect(low([-4, -1])).toEqual([0, 0]);
  });

  it('leaves bounds on the finite end or the stop as they are', () => {
    expect(high([100, 105])).toEqual([100, 105]);
    expect(low([-5, 0])).toEqual([-5, 0]);
  });

  it('keeps an ordered thumb with no step out of the gap beside a neighbor on the stop', () => {
    const thumbs: Thumb[] = [{ value: 50 }, { value: 105 }];
    expect(draggedValue(thumbs, 0, 110, { min: 0, max: 105, step: undefined, ordered: true, range: [0, 100] })).toBe(100);
    const below: Thumb[] = [{ value: -5 }, { value: 50 }];
    expect(draggedValue(below, 1, -10, { min: -5, max: 100, step: undefined, ordered: true, range: [0, 100] })).toBe(0);
  });

  it.each([
    ['high', 'max', 50, [0, 108], 110, 100],
    ['low', 'min', 50, [-8, 100], -10, 0],
  ] as const)('stops a dragged thumb at the finite end, not infinity, with a bound in the gap at the %s end', (_, endless, value, bounds, to, expected) => {
    const onInput = vi.fn();
    const { container } = render(<Slider min={0} max={100} step={10} endless={endless} thumbs={[{ value, bounds: [...bounds] }]} onInput={onInput} />);
    // -10..110 at its widest: the track runs a step past each endless end, here over 2px a unit.
    const [lo, hi] = endless === 'max' ? [0, 110] : [-10, 100];
    stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: (hi - lo) * 2 });
    const px = (v: number) => (v - lo) * 2;
    fireEvent.pointerDown(container.querySelector('[role="slider"]')!, { clientX: px(value), clientY: 12, button: 0 });
    fireEvent.pointerMove(document, { clientX: px(to), clientY: 12 });
    expect(onInput.mock.calls.at(-1)![0][0].value).toBe(expected);
  });
});
