import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Slider } from '@weasel-js/ui/components/Slider';

// Each of these is about where a part lands on screen, so each asks real layout. The page keeps the browser's
// content-box sizing, as a consumer's may.

afterEach(cleanup);

const thumbsIn = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[role="slider"]')].map((el) => el.getBoundingClientRect());
const center = (r: DOMRect) => r.left + r.width / 2;

test('the end thumbs of an inside fit stand the same distance in from either edge of the track', () => {
  const { container } = render(
    <div style={{ width: 300 }}>
      <Slider min={0} max={100} thumbs={[{ value: 0 }, { value: 100 }]} onInput={() => {}} />
    </div>,
  );
  const track = container.querySelector('[data-slider-rail]')!.parentElement!.getBoundingClientRect();
  const [first, last] = thumbsIn(container);
  expect(first!.left - track.left).toBeCloseTo(track.right - last!.right, 1);
  expect(last!.right).toBeLessThanOrEqual(track.right);
});

test('an overhanging thumb by an end and its readout below share one center', async () => {
  const { container } = render(
    <div style={{ width: 300 }}>
      <Slider min={0} max={100} thumbFit="overhang" thumbs={[{ value: 5 }, { value: 95 }]} readoutPlacement="below-thumb" renderReadout={(t) => `${t.value}`} onInput={() => {}} />
    </div>,
  );
  await document.fonts.ready;
  const thumbs = thumbsIn(container);
  const readouts = [...container.querySelectorAll('[data-readout="below"]')].map((el) => el.getBoundingClientRect());
  for (const i of [0, 1]) expect(Math.abs(center(readouts[i]!) - center(thumbs[i]!))).toBeLessThan(0.5);
});

for (const stopLabels of [false, true]) {
  test(`a dot thumb taller than the track paints nothing into the ${stopLabels ? 'stop labels' : 'readouts'} below it`, async () => {
    const { container } = render(
      <div style={{ width: 300 }}>
        <Slider
          min={0} max={100} thumbShape="dot" thumbSize={32} trackHeight={8} readoutPlacement="below-thumb"
          stops={stopLabels ? [{ value: 50, label: 'half' }] : undefined}
          thumbs={[{ value: 50 }]} onInput={() => {}}
        />
      </div>,
    );
    await document.fonts.ready;
    const [thumb] = thumbsIn(container);
    const below = container.querySelector(stopLabels ? '[data-slider-stop-label]' : '[data-readout="below"]')!.getBoundingClientRect();
    expect(below.top).toBeGreaterThanOrEqual(thumb!.bottom);
  });
}

test('a press on the right half of an idle thumb lands on the thumb, not the region after it', () => {
  const { container } = render(
    <div style={{ width: 300 }}>
      <Slider min={0} max={100} constraint="ordered" regionDrag thumbs={[{ value: 25 }, { value: 75 }]} renderRegion={() => null} onInput={() => {}} />
    </div>,
  );
  const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
  const r = thumb.getBoundingClientRect();
  const hit = document.elementFromPoint(r.right - 2, r.top + r.height / 2);
  expect(hit === thumb || thumb.contains(hit)).toBe(true);
});
