import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { linearScale } from '@weasel-js/scale';
import type { ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { Ruler, RulerMark } from '@weasel-js/ui/components/Ruler';

afterEach(cleanup);

const UNIT = linearScale({ domain: [0, 1], range: [0, 1] });

/** Renders `node`, a ruler, 480 × 28 px. */
function strip(node: ReactNode): HTMLElement {
  const { container } = render(<>{node}</>);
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

test('hangs a start mark’s label inward in the line look', () => {
  const ruler = strip(
    <Ruler look="line" scale={UNIT}>
      <RulerMark at={0} label="start" side="start" />
    </Ruler>,
  );
  const label = ruler.querySelector<HTMLElement>('[data-ruler-label]')!;
  expect(label.getBoundingClientRect().left).toBeGreaterThanOrEqual(ruler.getBoundingClientRect().left);
});
