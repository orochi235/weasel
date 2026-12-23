import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { arcShape } from '@weasel-js/geom';
import { Along } from '../Along';
import { Slider } from './Slider';
import type { Thumb } from './types';

afterEach(() => { vi.unstubAllGlobals(); });

/** A readout that keeps the value it first showed. */
function First({ value }: { value: number }) {
  const [first] = useState(value);
  return <b>{first}</b>;
}

const slider = (thumbs: Thumb[], placement: 'inline-after' | 'below-thumb', curved: boolean) => {
  const el = <Slider min={0} max={100} thumbs={thumbs} readoutPlacement={placement} renderReadout={(t) => <First value={t.value} />} onInput={() => {}} />;
  return curved ? <Along shape={top}>{el}</Along> : el;
};

const top = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 270, end: 90 });
const a: Thumb = { id: 'a', value: 20 };
const b: Thumb = { id: 'b', value: 70 };

it.each([
  ['beside the track', 'inline-after', false],
  ['below the thumbs', 'below-thumb', false],
  ['along a curve', 'below-thumb', true],
] as const)('a readout %s keeps its state when the thumb before its own is removed', (_, placement, curved) => {
  const { container, rerender } = render(slider([a, b], placement, curved));
  expect(container.querySelector('[data-shape]') !== null).toBe(curved);
  const shown = () => [...container.querySelectorAll('b')].map((el) => el.textContent);
  expect(shown()).toEqual(['20', '70']);
  rerender(slider([b], placement, curved));
  expect(shown()).toEqual(['70']);
});

it('watches the readout of a thumb that takes the place of another', () => {
  const live = new Set<Element>();
  vi.stubGlobal('ResizeObserver', class {
    own: Element[] = [];
    observe(el: Element) { this.own.push(el); live.add(el); }
    disconnect() { for (const el of this.own) live.delete(el); }
  });
  const { container, rerender } = render(slider([a], 'below-thumb', false));
  act(() => rerender(slider([b], 'below-thumb', false)));
  expect(live.has(container.querySelector('[data-readout="below"]')!)).toBe(true);
});
