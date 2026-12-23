import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { Slider, type SliderProps } from './Slider';
import { stubRect } from './testing/stubRect';

/** A slider whose thumbs stand 14px wide with 6px of slop: each takes a press 13px to either side of its place. */
function mount(props: Partial<SliderProps> & Pick<SliderProps, 'thumbs'>, dir: 'ltr' | 'rtl' = 'ltr') {
  const onInput = vi.fn();
  const { container } = render(
    <div dir={dir} style={{ '--wzl-slider-thumb-slop': '6px' } as object}>
      <Slider min={0} max={100} step={1} onInput={onInput} {...props} />
    </div>,
  );
  stubRect(container.querySelector('[data-slider-rail]')!, { left: 0, width: 200 });
  const thumbs = [...container.querySelectorAll<HTMLElement>('[role="slider"]')];
  /** Presses thumb `on` at `x`, drags it 20px right, and answers the index focused and the values then. */
  const drag = (on: number, x: number) => {
    fireEvent.pointerDown(thumbs[on]!, { clientX: x, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: x + 20, clientY: 12, pointerId: 1 });
    const values = (onInput.mock.lastCall?.[0] as { value: number }[] | undefined)?.map((t) => t.value);
    return { focused: thumbs.indexOf(document.activeElement as HTMLElement), values };
  };
  return { thumbs, drag };
}

const at = (...values: number[]) => values.map((value) => ({ value }));

describe('thumbs at one place on a Slider', () => {
  it.each([
    ['ltr', 95, 0], ['ltr', 105, 1], ['rtl', 105, 0], ['rtl', 95, 1],
  ] as const)('%s: gives a press at %ipx to thumb %i of two', (dir, x, index) => {
    const { focused, values } = mount({ thumbs: at(50, 50) }, dir).drag(1, x);
    const moved = dir === 'rtl' ? 40 : 60;
    expect(focused).toBe(index);
    expect(values).toEqual([0, 1].map((i) => (i === index ? moved : 50)));
  });

  it.each([
    ['ltr', 88, 0], ['ltr', 95, 0], ['ltr', 97, 1], ['ltr', 103, 1], ['ltr', 105, 2], ['ltr', 112, 2],
    ['rtl', 112, 0], ['rtl', 100, 1], ['rtl', 88, 2],
  ] as const)('%s: gives a press at %ipx to thumb %i of three', (dir, x, index) => {
    expect(mount({ thumbs: at(50, 50, 50) }, dir).drag(2, x).focused).toBe(index);
  });

  it('holds the thumb it picks to its own bounds', () => {
    const { drag } = mount({ thumbs: [{ value: 50, bounds: [0, 55] }, { value: 50 }] });
    expect(drag(1, 95)).toEqual({ focused: 0, values: [55, 50] });
  });

  it('leaves a press on partly overlapping thumbs to the one it lands on', () => {
    expect(mount({ thumbs: at(50, 52) }).drag(1, 95).focused).toBe(1);
  });

  it('removes the thumb a right-click picks, and the focused one from the menu key', () => {
    const onRemoveThumb = vi.fn(() => false);
    const { thumbs } = mount({ thumbs: at(50, 50), onRemoveThumb });
    fireEvent.contextMenu(thumbs[1]!, { button: 2, clientX: 95, clientY: 12 });
    fireEvent.contextMenu(thumbs[1]!, { button: 0, clientX: 95, clientY: 12 });
    expect(onRemoveThumb.mock.calls).toEqual([[0], [1]]);
  });
});
