import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { arcShape } from '@weasel-js/geom';
import { SwatchRings } from './SwatchRings';

// jsdom lays nothing out: a swatch is 20 square, and rings have no gap.
const realOffset = ['offsetWidth', 'offsetHeight'].map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)!] as const);
beforeAll(() => {
  for (const k of ['offsetWidth', 'offsetHeight']) {
    Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get(this: HTMLElement) { return this.hasAttribute('data-swatch') ? 20 : 0; } });
  }
});
afterAll(() => {
  for (const [k, d] of realOffset) Object.defineProperty(HTMLElement.prototype, k, d);
});

const spotOf = (name: string) => {
  const style = screen.getByRole('button', { name }).style;
  return { x: parseFloat(style.getPropertyValue('--at-x')), y: parseFloat(style.getPropertyValue('--at-y')) };
};

describe('SwatchRings on a curve too tight for a ring per palette', () => {
  it('lays the palettes folded onto one ring end to end, a swatch apart at least', () => {
    // A pitch in from an arc of 15 px folds, so both palettes share the outer ring.
    const shape = arcShape({ center: { x: 100, y: 100 }, radius: 15, start: 270, end: 90 });
    render(
      <SwatchRings
        shape={shape} align="center" onSelect={() => {}}
        groups={[
          { key: 'a', label: 'A', options: [{ value: '#ff0000ff', label: 'Red' }], columns: 6 },
          { key: 'b', label: 'B', options: [{ value: '#0000ffff', label: 'Blue' }], columns: 6 },
        ]}
      />,
    );
    const [red, blue] = [spotOf('Red'), spotOf('Blue')];
    expect(Math.hypot(red.x - blue.x, red.y - blue.y)).toBeGreaterThanOrEqual(20);
  });
});
