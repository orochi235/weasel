import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Slider } from './Slider';
import { stubRect } from './testing/stubRect';
import type { SliderProps, Thumb } from './types';

// A drag of several thumbs reads the list as it is on each move: a neighbor moved, a thumb inserted, or bounds changed
// while it is open hold the thumbs it moves as they would a fresh drag.

/** A 0..100 slider over 200px whose thumbs carry ids, re-rendered with new thumbs mid-drag through `swap`. */
function setup(thumbs: Thumb[], extra: Partial<SliderProps<Thumb>> = {}) {
  const onInput = vi.fn();
  const ui = (list: Thumb[]) => (
    <Slider min={0} max={100} thumbs={list} allowShiftAll regionDrag renderRegion={() => <span />} onInput={onInput} onChange={() => {}} {...extra} />
  );
  const view = render(ui(thumbs));
  const rail = () => view.container.querySelector<HTMLElement>('[data-slider-rail]')!;
  stubRect(rail(), { left: 0, width: 200 });
  const px = (v: number) => v * 2;
  const last = () => (onInput.mock.calls.at(-1)![0] as Thumb[]).map((t) => Math.round(t.value * 1e6) / 1e6);
  return {
    onInput, last,
    swap: (list: Thumb[]) => {
      view.rerender(ui(list));
      stubRect(rail(), { left: 0, width: 200 });
    },
    pressRegion: (i: number, at: number) => fireEvent.pointerDown(view.container.querySelector(`[data-slider-region="${i}"]`)!, { clientX: px(at), clientY: 12, button: 0 }),
    pressThumb: (i: number, at: number) => fireEvent.pointerDown(rail().querySelectorAll(':scope > [role="slider"]')[i]!, { clientX: px(at), clientY: 12, button: 0, shiftKey: true }),
    move: (to: number, shiftKey = false) => fireEvent.pointerMove(document, { clientX: px(to), clientY: 12, shiftKey }),
  };
}

const STRICT = { snap: 'strict' as const, stops: Array.from({ length: 21 }, (_, i) => i * 5) };

describe('a drag of several thumbs, with the list changed under it', () => {
  it.each([
    ['', { step: 1 }, [29, 49, 50]],
    [' under strict stops', STRICT, [25, 45, 50]],
  ])('keeps an ordered region off a neighbor moved mid-drag%s', (_, extra, expected) => {
    const s = setup([{ id: 'a', value: 20 }, { id: 'b', value: 40 }, { id: 'c', value: 80 }], { constraint: 'ordered', ...extra });
    s.pressRegion(1, 30);
    s.move(31);
    s.swap([{ id: 'a', value: 20 }, { id: 'b', value: 40 }, { id: 'c', value: 50 }]);
    s.move(50);
    expect(s.last()).toEqual(expected);
  });

  it.each([
    ['', { step: 1 }, [24, 44, 45, 90]],
    [' under strict stops', STRICT, [20, 40, 45, 90]],
  ])('keeps an ordered region off a thumb inserted mid-drag, which stays put%s', (_, extra, expected) => {
    const s = setup([{ id: 'a', value: 20 }, { id: 'b', value: 40 }, { id: 'c', value: 90 }], { constraint: 'ordered', ...extra });
    s.pressRegion(1, 30);
    s.move(31);
    s.swap([{ id: 'a', value: 20 }, { id: 'b', value: 40 }, { id: 'n', value: 45 }, { id: 'c', value: 90 }]);
    s.move(45);
    expect(s.last()).toEqual(expected);
  });

  it.each([
    ['', { step: 1 }, [24, 44, 45, 94]],
    [' under strict stops', STRICT, [20, 40, 45, 90]],
  ])('keeps an ordered shift-all drag off a thumb inserted mid-drag%s', (_, extra, expected) => {
    const s = setup([{ id: 'a', value: 20 }, { id: 'b', value: 40 }, { id: 'c', value: 90 }], { constraint: 'ordered', ...extra });
    s.pressThumb(0, 20);
    s.move(21, true);
    s.swap([{ id: 'a', value: 20 }, { id: 'b', value: 40 }, { id: 'n', value: 45 }, { id: 'c', value: 90 }]);
    s.move(35, true);
    expect(s.last()).toEqual(expected);
  });

  it.each([
    ['shift-all', false],
    ['shift-all under strict stops', true],
  ])('holds a %s drag to bounds tightened mid-drag', (_, strict) => {
    const s = setup([{ id: 'a', value: 20 }, { id: 'b', value: 40 }], strict ? STRICT : { step: 1 });
    s.pressThumb(0, 20);
    s.move(21, true);
    s.swap([{ id: 'a', value: 20 }, { id: 'b', value: 40, bounds: [0, 55] }]);
    s.move(40, true);
    expect(s.last()).toEqual([35, 55]);
  });

  it('holds a region drag to bounds tightened mid-drag', () => {
    const s = setup([{ id: 'a', value: 20 }, { id: 'b', value: 40 }], { step: 1 });
    s.pressRegion(1, 30);
    s.move(31);
    s.swap([{ id: 'a', value: 20 }, { id: 'b', value: 40, bounds: [0, 55] }]);
    s.move(50);
    expect(s.last()).toEqual([35, 55]);
  });
});
