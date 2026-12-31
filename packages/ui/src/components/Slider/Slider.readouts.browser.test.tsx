import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Slider } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

async function readouts(values: number[]) {
  const { container } = render(
    <div style={{ width: 300 }}>
      <Slider
        min={0}
        max={100}
        thumbs={values.map((value) => ({ value }))}
        readoutPlacement="below-thumb"
        renderReadout={(t) => `value ${t.value}`}
        onInput={() => {}}
      />
    </div>,
  );
  await document.fonts.ready;
  // A readout the font resized is restaggered the frame after its observer hears it.
  await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => requestAnimationFrame(r));
  return [...container.querySelectorAll('[data-readout="below"]')].map((e) => e.getBoundingClientRect());
}

const overlap = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test('readouts of thumbs far apart share one row', async () => {
  const [a, b] = await readouts([10, 90]);
  expect(a!.top).toBe(b!.top);
});

test('a readout that would overlap its neighbor steps down a row instead', async () => {
  const rects = await readouts([40, 42, 44, 90]);
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) expect(overlap(rects[i]!, rects[j]!)).toBe(false);
  expect(new Set(rects.slice(0, 3).map((r) => r.top)).size).toBe(3);
  // The far thumb has room on the first row.
  expect(rects[3]!.top).toBe(rects[0]!.top);
});

test.each([32, 300])('an empty readout takes no room below a %spx track', async (width) => {
  const { container } = render(
    <div style={{ width }}>
      <Slider thumbShape="dot" thumbSize={32} min={0} max={100} thumbs={[{ value: 50 }]} readoutPlacement="below-thumb" renderReadout={() => null} onInput={() => {}} />
    </div>,
  );
  await new Promise((r) => requestAnimationFrame(r));
  const row = container.querySelector('[data-readout="below"]')!.parentElement!;
  expect(row.offsetHeight).toBe(0);
  expect(getComputedStyle(row).marginTop).toBe('0px');
});

/** The readouts and the track of a 120px slider whose thumbs sit at `values`, each readout a box `widthOf` its value wide. */
async function boxed(values: number[], widthOf: (v: number) => number, props: { dir?: 'rtl'; thumbFit?: 'overhang' } = {}) {
  const { container } = render(
    <div dir={props.dir} style={{ width: 120, marginInline: 100 }}>
      <Slider
        min={0}
        max={100}
        thumbs={values.map((value) => ({ value }))}
        thumbFit={props.thumbFit}
        readoutPlacement="below-thumb"
        renderReadout={(t) => (widthOf(t.value) > 0 ? <span style={{ display: 'inline-block', width: widthOf(t.value), height: 10 }} /> : null)}
        onInput={() => {}}
      />
    </div>,
  );
  await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => requestAnimationFrame(r));
  const items = [...container.querySelectorAll('[data-readout="below"]')];
  return {
    track: container.querySelector('[data-slider-track]')!.getBoundingClientRect(),
    thumbs: [...container.querySelectorAll('[role="slider"]')].map((e) => e.getBoundingClientRect()),
    rects: items.map((e) => e.getBoundingClientRect()),
    row: items[0]!.parentElement!.getBoundingClientRect(),
  };
}
const middle = (r: DOMRect) => r.left + r.width / 2;

test.each([[[49, 50]], [[50, 49]]])('an empty readout beside a visible one at %o takes no row', async (values) => {
  const { rects, row } = await boxed(values, (v) => (v === 50 ? 40 : 0));
  expect(rects[values.indexOf(50)]!.top).toBeCloseTo(row.top, 1);
  expect(row.height).toBeCloseTo(rects[values.indexOf(50)]!.height, 0);
});

test.each([{}, { dir: 'rtl' }, { thumbFit: 'overhang' }] as const)('a readout at or near an end stays within the track, %o', async (props) => {
  for (const value of [0, 8, 92, 100]) {
    const { track, rects } = await boxed([value], () => 60, props);
    expect(rects[0]!.left).toBeGreaterThanOrEqual(track.left - 0.5);
    expect(rects[0]!.right).toBeLessThanOrEqual(track.right + 0.5);
    cleanup();
  }
});

test('a readout stays centered with room and limits unavoidable overflow at an end', async () => {
  const fits = await boxed([50], () => 60);
  expect(middle(fits.rects[0]!)).toBeCloseTo(middle(fits.thumbs[0]!), 0);
  cleanup();
  const wide = await boxed([0], () => 160);
  expect(wide.rects[0]!.right).toBeCloseTo(wide.track.right, 0);
  expect(wide.track.left - wide.rects[0]!.left).toBeCloseTo(40, 0);
});

test('two readouts that moving in from an end brings together step apart', async () => {
  const { rects } = await boxed([0, 50], () => 50);
  expect(overlap(rects[0]!, rects[1]!)).toBe(false);
  expect(rects[1]!.top).toBeGreaterThan(rects[0]!.top);
});

test.each(['ltr', 'rtl'])('a wrapping readout near the end keeps its measured height in %s', (dir) => {
  const { container } = render(
    <div dir={dir} style={{ width: 120, marginInline: 100 }}>
      <Slider min={0} max={100} thumbs={[{ value: dir === 'ltr' ? 98 : 2 }]} readoutPlacement="below-thumb"
        renderReadout={() => <span style={{ whiteSpace: 'normal' }}>Automatic based on document settings</span>} onInput={() => {}} />
    </div>,
  );
  const track = container.querySelector('[data-slider-track]')!.getBoundingClientRect();
  const item = container.querySelector<HTMLElement>('[data-readout="below"]')!;
  const box = item.getBoundingClientRect();
  expect(box.left).toBeGreaterThanOrEqual(track.left - 0.5);
  expect(box.right).toBeLessThanOrEqual(track.right + 0.5);
  expect(item.parentElement!.offsetHeight).toBe(item.offsetHeight);
});

test('straight slider readouts align with the thumbs in vertical writing', () => {
  const { container } = render(
    <div style={{ width: 300, height: 160, writingMode: 'vertical-rl' }}>
      <Slider min={0} max={100} thumbs={[{ value: 25 }, { value: 75 }]} readoutPlacement="below-thumb" onInput={() => {}} />
    </div>,
  );
  const track = container.querySelector('[data-slider-track]')!.getBoundingClientRect();
  expect(track.width).toBeCloseTo(300, 0);
  const thumbs = container.querySelectorAll('[role="slider"]');
  const items = container.querySelectorAll('[data-readout="below"]');
  for (const i of [0, 1]) {
    expect(middle(items[i]!.getBoundingClientRect())).toBeCloseTo(middle(thumbs[i]!.getBoundingClientRect()), 0);
  }
});

test('a straight slider retains its intrinsic width in a horizontal flex row', () => {
  const { container } = render(
    <div style={{ display: 'flex', width: 300 }}>
      <Slider min={0} max={100} thumbs={[{ value: 50 }]} onInput={() => {}} />
      <button type="button">Next</button>
    </div>,
  );
  expect(container.querySelector('[data-slider-track]')!.getBoundingClientRect().width).toBeLessThan(200);
});
