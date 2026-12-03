import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import { fraction, presentRange, qty, tag, type Tagged, type Band } from '@weasel-js/quantity';
import { BandEditor } from './BandEditor';

const F = fraction();
const TAGGED: Band<string, Tagged>[] = [{ from: tag(1 / 64, F), data: 'a' }, { from: tag(1 / 8, F), data: 'b' }];

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 40, width: 400, height: 40, toJSON: () => {} } as DOMRect;
  };
});

const spoken = (v: number): string => qty(tag(v, F), undefined, { locale: 'en-US' }).spoken;

describe('a tagged band list', () => {
  it('speaks and labels the max end in the bands\' tag, as it does the min end', () => {
    const { container } = render(
      <BandEditor<string, Tagged> value={TAGGED} min={1 / 64} max={1 / 2} scale="linear" onChange={vi.fn()} onRangeChange={vi.fn()} />,
    );
    const end = (edge: string) => container.querySelector(`[data-range-edge="${edge}"]`)!.getAttribute('aria-valuetext');
    expect(end('min')).toBe(spoken(1 / 64));
    expect(end('max')).toBe(spoken(1 / 2));
    const labels = [...container.querySelectorAll('[data-range-end]')].map((m) => m.textContent);
    expect(labels[1]).not.toBe('0.500');
  });
});

describe('the last band of a tagged list', () => {
  it('speaks its upper end in its own tag', () => {
    const { container } = render(<BandEditor<string, Tagged> value={TAGGED} min={1 / 64} max={1 / 2} scale="linear" onChange={vi.fn()} />);
    const range = presentRange(tag(1 / 8, F), tag(1 / 2, F), undefined, { locale: 'en-US' }).spoken;
    expect(container.querySelector('[data-band-index="1"]')!.getAttribute('aria-label')).toBe(`Band 2, ${range}`);
  });
});
