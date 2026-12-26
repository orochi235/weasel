import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { amount, percent, tag, type Quantity } from '@weasel-js/quantity';
import { Slider } from './Slider';
import { stubRect } from './testing/stubRect';
import type { SliderProps, Thumb } from './types';

const NAMES = ['zero', 'one', 'two', 'three', 'four'];

/** A slider with no `onInput`, so a drag is drawn as the slider's own draft while the given `value` stays put. */
function setup<T extends Thumb<Quantity>>(props: SliderProps<T>) {
  const r = render(<Slider<T> {...props} />);
  const thumb = () => r.container.querySelector<HTMLElement>('[role="slider"]')!;
  stubRect(thumb().parentElement!, { left: 0, width: 200 });
  return {
    thumb,
    spoken: () => [thumb().getAttribute('aria-valuenow'), thumb().getAttribute('aria-valuetext')],
    press: (x: number) => fireEvent.pointerDown(thumb(), { clientX: x, clientY: 12, pointerId: 1, button: 0 }),
    move: (x: number) => fireEvent.pointerMove(document, { clientX: x, clientY: 12, pointerId: 1 }),
  };
}

describe('a thumb whose valueText is a function', () => {
  it('speaks the value it shows mid-drag, and the given one again after a cancel', () => {
    const s = setup({ min: 0, max: 4, step: 1, thumbs: [{ value: 1, valueText: (v: number) => NAMES[v]! }], onChange: () => {} });
    expect(s.spoken()).toEqual(['1', 'one']);
    s.press(50);
    s.move(150);
    expect(s.spoken()).toEqual(['3', 'three']);
    fireEvent.keyDown(s.thumb(), { key: 'Escape' });
    expect(s.spoken()).toEqual(['1', 'one']);
  });

  it('still takes a plain string, which stays as given', () => {
    const s = setup({ min: 0, max: 4, step: 1, thumbs: [{ value: 1, valueText: 'fixed' }], onChange: () => {} });
    s.press(50);
    s.move(150);
    expect(s.spoken()).toEqual(['3', 'fixed']);
  });

  it('is called with an endless end\'s infinity, not the stop that stands for it', () => {
    const seen: number[] = [];
    const s = setup({
      min: 0, max: 100, step: 10, endless: 'max',
      thumbs: [{ value: Infinity, valueText: (v: number) => { seen.push(v); return v === Infinity ? 'never' : String(v); } }],
      onChange: () => {},
    });
    expect(s.thumb()).toHaveAttribute('aria-valuetext', 'never');
    expect(seen.at(-1)).toBe(Infinity);
  });

  it('is called with a tagged value, tagged', () => {
    const s = setup<Thumb<Quantity>>({
      min: 0, max: 1, step: 0.25,
      thumbs: [{ value: tag(0.25, percent()), valueText: (v) => (typeof v === 'number' ? 'bare' : `tagged ${amount(v)}`) }],
      onChange: () => {},
    });
    expect(s.thumb()).toHaveAttribute('aria-valuetext', 'tagged 0.25');
    s.press(50);
    s.move(150);
    expect(s.thumb()).toHaveAttribute('aria-valuetext', 'tagged 0.75');
  });
});
