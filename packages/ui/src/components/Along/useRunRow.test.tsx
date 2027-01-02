import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { arcShape, lineShape, trackRun, trackShapeD, type RunAlign, type TrackRun } from '@weasel-js/geom';
import { RunBand, RunEnds, shownOf, useRunRow, type RunOverflow } from './useRunRow';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const shape = lineShape({ x: 0, y: 0 }, { x: 100, y: 0 });
const run = trackRun(shape);
const keyOf = (el: Element): string | null => el.getAttribute('data-chip');

/** A row that is not a bar: chips 20 long, 10 apart, keyed by an attribute of its own. */
function Chips({ count, overflow, length = 20, on = run, align = 'start' }: { count: number; overflow?: RunOverflow; length?: number; on?: TrackRun; align?: RunAlign }) {
  const root = useRef<HTMLDivElement>(null);
  const row = useRunRow({ root, keyOf, keys: Array.from({ length: count }, (_, i) => `c${i}`), run: on, lengths: Array.from({ length: count }, () => length), gap: 10, align, overflow });
  return (
    <div ref={root} data-testid="row" {...row.rootProps}>
      <RunBand row={row} run={on} />
      {Array.from({ length: count }, (_, i) => {
        const at = row.place(i);
        return <button key={i} data-chip={`c${i}`} className={at.className} style={at.style} data-clipped={at.clipped}>{i}</button>;
      })}
      <RunEnds row={row} run={run} />
    </div>
  );
}

const xs = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-chip]')].map((el) => el.style.getPropertyValue('--at-x'));

describe('useRunRow', () => {
  test('lays any keyed children along the run, gap apart', () => {
    const { getByTestId } = render(<Chips count={3} />);
    expect(xs(getByTestId('row'))).toEqual(['10px', '40px', '70px']);
    expect(getByTestId('row')).not.toHaveAttribute('data-scrolls');
  });

  test('a row that fits still draws the band its text is mapped through, with no path to take a press', () => {
    const { getByTestId } = render(<Chips count={3} />);
    const band = getByTestId('row').querySelector(':scope > svg');
    expect(band).not.toBeNull();
    expect(band!.querySelector('path')).toBeNull();
  });

  test("a scrolling row's band takes presses only along the stretch of its shape the run covers", () => {
    const long = lineShape({ x: 0, y: 0 }, { x: 200, y: 0 });
    const { getByTestId } = render(<Chips count={5} on={trackRun(long, 0.25, 0.75)} />);
    expect(getByTestId('row').querySelector(':scope > svg path')).toHaveAttribute('d', trackShapeD(long, 0.25, 0.75));
  });

  test('a row on a run of no length does not scroll, nor take the wheel', () => {
    const point = trackRun(lineShape({ x: 50, y: 0 }, { x: 50, y: 0 }));
    const { getByTestId } = render(<Chips count={5} on={point} />);
    const root = getByTestId('row');
    expect(root).not.toHaveAttribute('data-scrolls');
    const e = new WheelEvent('wheel', { deltaY: 30, bubbles: true, cancelable: true });
    act(() => {
      root.dispatchEvent(e);
    });
    expect(e.defaultPrevented).toBe(false);
  });

  test('a row too long for its run scrolls it on the wheel, and marks the end it runs past', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { getByTestId } = render(<Chips count={5} />);
    const root = getByTestId('row');
    expect(root).toHaveAttribute('data-scrolls');
    expect(root.querySelector('[data-more-past="end"]')).not.toBeNull();
    expect(root.querySelector('[data-more-past="start"]')).toBeNull();
    act(() => {
      root.dispatchEvent(new WheelEvent('wheel', { deltaY: 1000, bubbles: true, cancelable: true }));
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    // 140 of chips on a run 100 long scroll at most 40; the first, wholly past the start, waits there.
    expect(xs(root)).toEqual(['0px', '0px', '30px', '60px', '90px']);
    expect(root.querySelector('[data-more-past="start"]')).not.toBeNull();
    expect(root.querySelector('[data-more-past="end"]')).toBeNull();
  });

  test('reserves the seam gap when deciding whether a closed row scrolls', () => {
    const ring = trackRun(arcShape({ center: { x: 20, y: 20 }, radius: 100 / (2 * Math.PI), start: 0, end: 0 }));
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { getByTestId } = render(<Chips count={3} length={25} on={ring} align="end" />);
    const root = getByTestId('row');
    expect(root).toHaveAttribute('data-scrolls');
    const lastX = () => Number.parseFloat(xs(root).at(-1)!);
    expect(lastX()).toBeCloseTo(ring.at(0.825).point.x);
    act(() => {
      root.dispatchEvent(new WheelEvent('wheel', { deltaY: 50, bubbles: true, cancelable: true }));
      vi.advanceTimersByTime(1000);
    });
    expect(lastX()).toBeCloseTo(ring.at(0.775).point.x);
    expect(root.querySelector('[data-more-past="end"]')).toBeNull();
  });

  test('a row over its run by no more than RUN_SLACK is drawn whole, centered, and does not scroll', () => {
    const { getByTestId } = render(<Chips count={3} length={28} />);
    const root = getByTestId('row');
    expect(root).not.toHaveAttribute('data-scrolls');
    expect(root.querySelector('[data-more-past]')).toBeNull();
    // 104 of chips on a run 100 long: laid back by half the 4 over, none faded or clipped.
    expect(xs(root)).toEqual(['12px', '50px', '88px']);
    for (const chip of root.querySelectorAll<HTMLElement>('[data-chip]')) {
      expect(chip.style.getPropertyValue('--along-shown')).toBe('');
      expect(chip).not.toHaveAttribute('data-clipped');
    }
  });

  test('keeps the spacing of narrow items on a centered row within the scroll threshold', () => {
    const { getByTestId } = render(<Chips count={10} length={1.8} />);
    expect(Number.parseFloat(xs(getByTestId('row')).at(-1)!)).toBeCloseTo(103.1);
  });

  test("with overflow 'center' a row too long sits centered, overflowing its ends straight, and does not scroll", () => {
    const { getByTestId } = render(<Chips count={5} overflow="center" />);
    const root = getByTestId('row');
    expect(root).not.toHaveAttribute('data-scrolls');
    expect(root.querySelector('[data-more-past]')).toBeNull();
    // Laid back by half the 40 over: the two ends, wholly off, carry on past the run's ends.
    expect(xs(root)).toEqual(['-10px', '20px', '50px', '80px', '110px']);
  });
});

describe('shownOf', () => {
  test('is the share of an item lying on the run', () => {
    expect(shownOf(50, 20, 100)).toBe(1);
    expect(shownOf(-5, 20, 100)).toBe(0.25);
    expect(shownOf(105, 20, 100)).toBe(0.25);
    expect(shownOf(-20, 20, 100)).toBe(0);
  });
  test('an item of no length is wholly on or wholly off', () => {
    expect(shownOf(0, 0, 100)).toBe(1);
    expect(shownOf(-1, 0, 100)).toBe(0);
  });
});
