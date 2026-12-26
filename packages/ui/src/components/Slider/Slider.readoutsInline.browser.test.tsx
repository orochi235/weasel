import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));

/** A slider `width` px wide with an inline readout per thumb, each drawn by `readout`. */
async function inline(values: number[], readout: (t: Thumb, i: number) => ReactNode, { width = 300, dir }: { width?: number; dir?: 'rtl' } = {}) {
  const { container } = render(
    <div dir={dir} style={{ width }}>
      <Slider min={0} max={100} thumbs={values.map((value) => ({ value }))} readoutPlacement="inline-after" renderReadout={readout} onInput={() => {}} />
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  return parts(container);
}

function parts(container: HTMLElement) {
  const line = container.querySelector<HTMLElement>('[data-readout="inline"]')!;
  const track = container.querySelector<HTMLElement>('[data-slider-track]')!;
  return { line, track, row: track.parentElement!, text: () => line.innerText.replace(/\s+/g, ' ').trim() };
}

const Nothing = () => null;

test.each([
  ['first', 0, 'b / c'],
  ['middle', 1, 'a / c'],
  ['last', 2, 'a / b'],
])('with the %s of three values empty, a separator stands only between the two shown', async (_, empty, shown) => {
  const { text } = await inline([10, 50, 90], (_t, i) => (i === empty ? null : 'abc'[i]));
  expect(text()).toBe(shown);
});

test('two shown values keep their separator', async () => {
  const { text, line } = await inline([25, 75], (t) => `${t.value}%`);
  expect(text()).toBe('25% / 75%');
  expect(line.textContent).toBe('25% / 75%');
});

test('a hidden first value leaves no separator before the second', async () => {
  const { text } = await inline([25, 75], (t, i) => (i === 0 ? null : `${t.value}%`));
  expect(text()).toBe('75%');
});

test.each([
  ['returns null', () => null],
  ['renders a component that renders nothing', () => <Nothing />],
])('a readout that %s takes no room from the track', async (_, readout) => {
  const { track, row, line } = await inline([20, 80], readout);
  expect(line.hasAttribute('data-empty')).toBe(true);
  expect(track.getBoundingClientRect().width).toBeCloseTo(row.getBoundingClientRect().width, 0);
});

test('an empty value that fills without a slider render brings the readout back, beside the track', async () => {
  const fill: { current?: (text: string) => void } = {};
  function Later() {
    const [text, setText] = useState('');
    useLayoutEffect(() => {
      fill.current = setText;
    });
    return text || null;
  }
  const { track, row, line, text } = await inline([50], () => <Later />);
  expect(track.getBoundingClientRect().width).toBeCloseTo(row.getBoundingClientRect().width, 0);
  act(() => fill.current!('42'));
  await frame();
  await frame();
  expect(line.hasAttribute('data-empty')).toBe(false);
  expect(text()).toBe('42');
  const [t, l] = [track.getBoundingClientRect(), line.getBoundingClientRect()];
  expect(t.width).toBeLessThan(row.getBoundingClientRect().width - l.width);
  expect(l.left).toBeGreaterThan(t.right);
});
