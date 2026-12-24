import { Profiler, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { FunctionPlusDerivative, RimContour } from './LayeredCurveEditor.stories';

const seam = (layer: string, at: 'first' | 'last'): string | null => {
  const labels = [...document.querySelectorAll(`[data-layer-id="${layer}"] [aria-label]`)];
  const el = at === 'first' ? labels[0] : labels.at(-1);
  return el?.getAttribute('aria-label')?.replace(/^Point \d+ /, '') ?? null;
};

describe('RimContour story', () => {
  it('commits both curves anchored to initialB, on mount and when the arg changes', () => {
    const seen: (string | null)[][] = [];
    const story = (initialB: number): ReactNode => (
      <Profiler id="rim" onRender={() => { seen.push([seam('bevel', 'last'), seam('spline', 'first')]); }}>
        {RimContour.render!({ initialB, width: 600 }, {} as never)}
      </Profiler>
    );
    const { rerender } = render(story(0.4));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every(([bevel, spline]) => bevel === 'at 0.4, 0.78' && spline === 'at 0.4, 0.78')).toBe(true);
    seen.length = 0;
    rerender(story(0.45));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every(([bevel, spline]) => bevel === 'at 0.45, 0.78' && spline === 'at 0.45, 0.78')).toBe(true);
  });

  it('drags the seam anchors in y, and leaves the seam where it is', () => {
    render(RimContour.render!({ initialB: 0.4, width: 600 }, {} as never));
    const svg = document.querySelector('svg')!;
    // The plot is 600 × 360 over [0, 1] both ways: the seam's anchors sit at x 0.4, y 0.78.
    fireEvent.pointerDown(svg, { clientX: 240, clientY: 79.2, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 240, clientY: 180, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: 240, clientY: 180, pointerId: 1 });
    expect(seam('bevel', 'last')).toBe('at 0.4, 0.5');
  });

  it('moves the seam no nearer an interior anchor than a sliver, and Escape puts every curve back', () => {
    render(RimContour.render!({ initialB: 0.4, width: 600 }, {} as never));
    const labels = (): string[] => [...document.querySelectorAll('[data-layer-id] [aria-label]')].map((el) => el.getAttribute('aria-label')!);
    const before = labels();
    const svg = document.querySelector('svg')!;
    // The grip sits at the seam, half way down the 360-pixel plot; the bevel's interior anchor is at x 0.1.
    fireEvent.pointerDown(svg, { clientX: 240, clientY: 180, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 36, clientY: 180, pointerId: 1, buttons: 1 });
    expect(seam('bevel', 'last')).toBe('at 0.11, 0.78');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(labels()).toEqual(before);
  });

  it('drags a seam anchor level with the grip in y, leaving the grip to presses off the anchors', () => {
    render(RimContour.render!({ initialB: 0.4, width: 600 }, {} as never));
    const svg = document.querySelector('svg')!;
    // Down to y 0.5, half way down the 360-pixel plot, where the grip is drawn.
    fireEvent.pointerDown(svg, { clientX: 240, clientY: 79.2, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 240, clientY: 180, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: 240, clientY: 180, pointerId: 1 });
    expect(seam('bevel', 'last')).toBe('at 0.4, 0.5');
    fireEvent.pointerDown(svg, { clientX: 240, clientY: 180, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 240, clientY: 252, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: 240, clientY: 252, pointerId: 1 });
    expect([seam('bevel', 'last'), seam('spline', 'first')]).toEqual(['at 0.4, 0.3', 'at 0.4, 0.3']);
  });

  it('keeps the grip where it was grabbed under the pointer', () => {
    render(RimContour.render!({ initialB: 0.4, width: 600 }, {} as never));
    const svg = document.querySelector('svg')!;
    // Eight pixels right of the seam's line, then one more: the seam moves the one pixel, to x 0.4017.
    fireEvent.pointerDown(svg, { clientX: 248, clientY: 190, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 249, clientY: 190, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: 249, clientY: 190, pointerId: 1 });
    expect(seam('bevel', 'last')).toBe('at 0.402, 0.78');
  });

  it('holds the seam between interior anchors nearer it than the sliver', () => {
    render(RimContour.render!({ initialB: 0.4, width: 600 }, {} as never));
    const svg = document.querySelector('svg')!;
    const drag = (from: number, to: number): void => {
      fireEvent.pointerDown(svg, { clientX: from, clientY: 162, button: 0, pointerId: 1 });
      fireEvent.pointerMove(document, { clientX: to, clientY: 162, pointerId: 1, buttons: 1 });
      fireEvent.pointerUp(document, { clientX: to, clientY: 162, pointerId: 1 });
    };
    // The interior anchors at y 0.55 go to x 0.397 and 0.403, either side of the seam and under a sliver from it.
    drag(60, 238.2);
    drag(300, 241.8);
    fireEvent.pointerDown(svg, { clientX: 240, clientY: 180, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 180, clientY: 180, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: 180, clientY: 180, pointerId: 1 });
    expect(seam('spline', 'first')).toBe('at 0.4, 0.78');
    expect(seam('bevel', 'last')).toBe('at 0.4, 0.78');
  });
});

it('draws nearly zero derivative at the function story’s stationary peak', () => {
  render(FunctionPlusDerivative.render!({}, {} as never));
  const path = document.querySelector('[data-layer-id="derivative"] path')!.getAttribute('d')!;
  const peak = /[ML]275,([\d.]+)/.exec(path);
  expect(peak).not.toBeNull();
  expect(Math.abs(Number(peak?.[1]) - 150)).toBeLessThan(1);
});

it('offers only reachable initial bevel widths', () => {
  expect(RimContour.argTypes!.initialB!.control).toMatchObject({ min: 0.11, max: 0.49 });
});
