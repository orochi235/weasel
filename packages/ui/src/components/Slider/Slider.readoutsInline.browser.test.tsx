import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Slider, type SliderStop, type Thumb } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));

/** A slider `width` px wide with an inline readout per thumb, each drawn by `readout`. */
async function inline(values: number[], readout: (t: Thumb, i: number) => ReactNode, { width = 300, dir, stops }: { width?: number; dir?: 'rtl'; stops?: SliderStop[] } = {}) {
  const { container } = render(
    <div dir={dir} style={{ width }}>
      <Slider min={0} max={100} stops={stops} thumbs={values.map((value) => ({ value }))} readoutPlacement="inline-after" renderReadout={readout} onInput={() => {}} />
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
    }, []);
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

/** A value `width` px wide that cannot break. */
const block = (width: number) => <span style={{ display: 'inline-block', width, height: 10 }} />;
const rect = (el: Element) => el.getBoundingClientRect();
const middleY = (r: DOMRect) => r.top + r.height / 2;
const LABELED: SliderStop[] = [{ value: 0, label: 'Low' }, { value: 100, label: 'High' }];

test.each([
  ['', {}],
  ['with labeled stops', { stops: LABELED }],
])('a readout that fits stays on one line, centered beside the track %s', async (_, opts) => {
  const { line, track } = await inline([50], (t) => `${t.value}%`, { width: 300, ...opts });
  const [l, t] = [rect(line), rect(track)];
  expect(l.left).toBeGreaterThan(t.right);
  expect(middleY(l)).toBeCloseTo(middleY(t), 0);
});

test.each([[undefined], ['rtl' as const]])('a long value beside a narrow track moves whole under it, from its start edge (dir %s)', async (dir) => {
  const { line, track, row } = await inline([50], () => block(120), { width: 160, dir });
  const [l, t, r] = [rect(line), rect(track), rect(row)];
  expect(t.width).toBeCloseTo(r.width, 0);
  expect(l.top).toBeGreaterThanOrEqual(t.bottom);
  expect(l.height).toBeLessThan(20);
  if (dir === 'rtl') expect(l.right).toBeCloseTo(r.right, 0);
  else expect(l.left).toBeCloseTo(r.left, 0);
});

test('two values that fit under the track but not beside it move under it together, on one line', async () => {
  const { line, track } = await inline([25, 75], () => block(50), { width: 160 });
  const items = [...line.querySelectorAll('[data-readout-item]')].map(rect);
  expect(rect(line).top).toBeGreaterThanOrEqual(rect(track).bottom);
  expect(items[0]!.top).toBeCloseTo(items[1]!.top, 0);
});

test('a readout wider than the slider breaks between values, each separator beside the value before it', async () => {
  const { line } = await inline([25, 75], () => block(70), { width: 100 });
  const items = [...line.querySelectorAll('[data-readout-item]')];
  expect(rect(items[1]!).top).toBeGreaterThan(rect(items[0]!).bottom - 1);
  const sep = items[0]!.querySelector('[data-readout-sep]')!;
  expect(middleY(rect(sep))).toBeCloseTo(middleY(rect(items[0]!.querySelector('[data-readout-value]')!)), 0);
  expect(rect(sep).left).toBeGreaterThanOrEqual(rect(items[0]!.querySelector('[data-readout-value]')!).right - 0.5);
});

test('a readout wrapped under a track clears its stop labels', async () => {
  const { container, line } = await inline([50], () => block(120), { width: 160, stops: LABELED }).then((p) => ({ ...p, container: p.row.parentElement! }));
  const labelsBottom = Math.max(...[...container.querySelectorAll('[data-slider-stop-label]')].map((el) => rect(el).bottom));
  expect(rect(line).top).toBeGreaterThanOrEqual(labelsBottom - 0.5);
});

test('a slider narrower than the track minimum gives the track all of it and the readout a line below', async () => {
  const { line, track, row } = await inline([50], () => '5', { width: 40 });
  expect(rect(track).width).toBeCloseTo(rect(row).width, 0);
  expect(rect(line).top).toBeGreaterThanOrEqual(rect(track).bottom);
});

test('block values keep their separator', async () => {
  const { line } = await inline([25, 75], (t) => <span style={{ display: 'block' }}>{t.value}%</span>);
  expect(line.querySelector('[data-readout-sep]')!.hasAttribute('data-hidden')).toBe(false);
  expect(line.hasAttribute('data-empty')).toBe(false);
});

test('line breaks in an empty value take no space beside a number', async () => {
  const single = await inline([25], (t) => t.value);
  const pair = await inline([25, 75], (t, i) => i === 0 ? t.value : <><br /><br /></>);
  expect(rect(pair.line).height).toBeCloseTo(rect(single.line).height, 1);
});

test('an empty inline readout takes no room when its panel is revealed', async () => {
  const { container } = render(
    <div style={{ display: 'none', width: 300 }}>
      <Slider min={0} max={100} thumbs={[{ value: 50 }]} renderReadout={() => null} readoutPlacement="inline-after" onInput={() => {}} />
    </div>,
  );
  await frame();
  (container.firstElementChild as HTMLElement).style.display = '';
  await frame();
  await frame();
  const { line, track, row } = parts(container);
  expect(line.hasAttribute('data-empty')).toBe(true);
  expect(rect(track).width).toBeCloseTo(rect(row).width, 1);
});

test('a sentence wider than the slider wraps within its own inline value', async () => {
  const { line, row } = await inline([50], () => 'Automatic based on document settings', { width: 120 });
  const item = line.querySelector('[data-readout-value]')!;
  expect(rect(item).right).toBeLessThanOrEqual(rect(row).right);
  expect(item.scrollWidth).toBe(item.clientWidth);
});

test.each(['content-box', 'border-box'])('the track keeps both borders under a %s reset', async (sizing) => {
  const { container } = render(
    <div style={{ width: 200 }}>
      <style>{`* { box-sizing: ${sizing}; }`}</style>
      <Slider min={0} max={100} trackHeight={20} thumbs={[{ value: 50 }]} renderReadout={() => block(105)}
        readoutPlacement="inline-after" onInput={() => {}} />
    </div>,
  );
  await frame();
  const { track, line, row } = parts(container);
  const gap = Number.parseFloat(getComputedStyle(row).columnGap);
  line.querySelector<HTMLElement>('[data-readout-value] > span')!.style.width = `${200 - gap - 63}px`;
  expect(rect(track).height).toBe(22);
  expect(rect(line).top).toBeGreaterThanOrEqual(rect(track).bottom);
});
