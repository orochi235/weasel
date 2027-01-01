import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { linearScale } from '@weasel-js/scale';
import type { ReactElement } from 'react';
import { afterEach, expect, test } from 'vitest';
import { Ruler, RulerMark } from '@weasel-js/ui/components/Ruler';

afterEach(cleanup);

const UNIT = linearScale({ domain: [0, 1], range: [0, 1] });

/** Renders `node`, a ruler, 480 × 28 px. */
function strip(node: ReactElement): HTMLElement {
  const { container } = render(node);
  const ruler = container.querySelector<HTMLElement>('[data-ruler]')!;
  ruler.style.setProperty('width', '480px');
  ruler.style.setProperty('height', '28px');
  return ruler;
}

test('draws a line at every tick in the line look, labeled or not', () => {
  const ruler = strip(<Ruler look="line" scale={UNIT} ticks={[{ at: 0.25, label: '¼' }, { at: 0.5 }, { at: 0.75, label: null }]} />);
  const ticks = [...ruler.querySelectorAll<HTMLElement>('[data-tick-at]')];
  const heights = ticks.map((t) => t.getBoundingClientRect().height);
  expect(heights[0]).toBeGreaterThan(0);
  expect(heights).toEqual([heights[0], heights[0], heights[0]]);
});

test('hangs an end mark’s label inward in the line look', () => {
  const ruler = strip(
    <Ruler look="line" scale={UNIT}>
      <RulerMark at={1} label="end" side="end" />
    </Ruler>,
  );
  const label = ruler.querySelector<HTMLElement>('[data-ruler-label]')!;
  const mark = label.parentElement!.getBoundingClientRect();
  const box = label.getBoundingClientRect();
  // The mark's line is its right border, drawn just inside the ruler's end.
  expect(mark.right).toBe(ruler.getBoundingClientRect().right);
  expect(box.right).toBeLessThanOrEqual(mark.right - 1);
  expect(box.width).toBeGreaterThan(0);
  expect(mark.height).toBeGreaterThan(0);
});

test('turns a line tick label inward when the label grows after mount', async () => {
  const ruler = strip(<Ruler look="line" scale={UNIT} ticks={[{ at: 0.9, label: '9' }]} />);
  const tick = ruler.querySelector<HTMLElement>('[data-tick-at]')!;
  await expect.poll(() => tick.getAttribute('data-side')).toBeNull();
  const label = tick.firstElementChild!;
  label.textContent = 'A longer tick label';
  await expect.poll(() => tick.getAttribute('data-side')).toBe('end');
  expect(label.getBoundingClientRect().right).toBeLessThan(ruler.getBoundingClientRect().right);
});

test('hangs a start mark’s label inward in the line look', () => {
  const ruler = strip(
    <Ruler look="line" scale={UNIT}>
      <RulerMark at={0} label="start" side="start" />
    </Ruler>,
  );
  const label = ruler.querySelector<HTMLElement>('[data-ruler-label]')!;
  expect(label.getBoundingClientRect().left).toBeGreaterThanOrEqual(ruler.getBoundingClientRect().left);
});

test('keeps each of two nested rulers in its own look, wrapped marks included', () => {
  for (const [outer, inner] of [['notch', 'line'], ['line', 'notch']] as const) {
    const ruler = strip(
      <Ruler look={outer} scale={UNIT} ticks={[{ at: 0.5, label: 'o' }]}>
        <Ruler look={inner} scale={UNIT} ticks={[{ at: 0.25, label: 'i' }]}>
          <span><RulerMark at={0.75} label="m" /></span>
        </Ruler>
      </Ruler>,
    );
    const nested = ruler.querySelector<HTMLElement>(':scope [data-ruler]')!;
    const tick = nested.querySelector<HTMLElement>(':scope > [data-tick-at]')!;
    const mark = nested.querySelector<HTMLElement>('[data-ruler-mark]')!;
    for (const el of [tick, mark]) {
      const style = getComputedStyle(el);
      const label = getComputedStyle(el.querySelector('[data-ruler-label], span')!);
      if (inner === 'line') {
        expect(style.borderLeftWidth).toBe('1px');
        expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
        expect(style.top).toBe('0px');
        expect(label.position).toBe('static');
      } else {
        expect(style.borderLeftWidth).toBe('0px');
        expect(style.width).toBe('1px');
        expect(label.position).toBe('absolute');
      }
    }
    cleanup();
  }
});
