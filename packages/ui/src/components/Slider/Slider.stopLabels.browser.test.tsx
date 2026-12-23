import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Slider } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

async function layout(labels: string[]) {
  const { container } = render(
    <div style={{ width: 300 }}>
      <Slider
        min={0}
        max={labels.length - 1}
        stops={labels.map((label, value) => ({ value, label }))}
        thumbs={[{ value: 1 }]}
        onInput={() => {}}
      />
    </div>,
  );
  await document.fonts.ready;
  const track = container.querySelector('[data-slider-rail]')!.parentElement!.getBoundingClientRect();
  const ticks = [...container.querySelectorAll('[data-slider-tick]')].map((e) => {
    const r = e.getBoundingClientRect();
    return r.left + r.width / 2;
  });
  const labelRects = [...container.querySelectorAll('[data-slider-stop-label]')].map((e) => e.getBoundingClientRect());
  return { track, ticks, labelRects };
}

const center = (r: DOMRect) => r.left + r.width / 2;

test('an end label narrow enough to fit centers on its tick', async () => {
  const { ticks, labelRects } = await layout(['1', 'two', 'three', '4']);
  expect(center(labelRects[0]) - ticks[0]).toBeCloseTo(0, 1);
  expect(center(labelRects[3]) - ticks[3]).toBeCloseTo(0, 1);
});

test('a wide end label moves in only as far as the track edge', async () => {
  const { track, ticks, labelRects } = await layout(['0.25×', 'b', 'c', 'quadruple']);
  const [first, last] = [labelRects[0], labelRects[3]];
  expect(first.left).toBeGreaterThanOrEqual(track.left - 0.5);
  expect(last.right).toBeLessThanOrEqual(track.right + 0.5);
  // Pulled in by the overflow alone, not pinned flush to its tick.
  expect(first.left).toBeLessThan(ticks[0] - 1);
  expect(last.right).toBeGreaterThan(ticks[3] + 1);
});

test('a stop label of two lines clears the readout below it', async () => {
  const { container } = render(
    <div style={{ width: 300 }}>
      <Slider
        min={0}
        max={2}
        stops={[{ value: 0, label: 'Still' }, { value: 1, label: <>Slow<br />motion</> }, { value: 2, label: 'Fast' }]}
        thumbs={[{ value: 1 }]}
        readoutPlacement="below-thumb"
        onInput={() => {}}
      />
    </div>,
  );
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(r));
  const label = container.querySelectorAll('[data-slider-stop-label]')[1]!.getBoundingClientRect();
  const readout = container.querySelector('[data-readout="below"]')!.getBoundingClientRect();
  expect(label.bottom).toBeLessThanOrEqual(readout.top);
});

test('a straight track hides a stop label that would print over one before it', async () => {
  const { container } = render(
    <div style={{ width: 260 }}>
      <Slider
        min={0}
        max={1}
        stops={[{ value: 0, label: 'None' }, { value: 0.05, label: 'Light' }, { value: 1, label: 'Full' }]}
        thumbs={[{ value: 0 }]}
        onInput={() => {}}
      />
    </div>,
  );
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(r));
  const shown = [...container.querySelectorAll('[data-slider-stop-label]')]
    .filter((e) => getComputedStyle(e).visibility !== 'hidden')
    .map((e) => e.textContent);
  expect(shown).toEqual(['None', 'Full']);
});

test('a slider nested in a region takes none of the outer one\'s label room, thumb room, or strict marks', async () => {
  const inner = (label: string) => <Slider aria-label={label} min={0} max={1} stops={[0, 0.5, 1]} thumbs={[{ value: 0 }]} onInput={() => {}} />;
  const { container } = render(
    <div style={{ width: 300 }}>
      {inner('alone')}
      <Slider
        min={0}
        max={1}
        snap="strict"
        thumbSize={40}
        thumbShape="dot"
        stops={[{ value: 0, label: <>Two<br />lines</> }, 1]}
        thumbs={[{ value: 1 }]}
        renderRegion={({ index }) => (index === 0 ? inner('nested') : null)}
        onInput={() => {}}
      />
    </div>,
  );
  await document.fonts.ready;
  const drawn = (label: string) => {
    const track = container.querySelector(`[role="slider"][aria-label="${label}"]`)!.closest('[data-slider-track]')!;
    const tick = getComputedStyle(track.querySelector('[data-slider-tick]')!);
    return { room: getComputedStyle(track.parentElement!).paddingBottom, cursor: getComputedStyle(track).cursor, tick: [tick.top, tick.bottom] };
  };
  expect(drawn('alone').room).toBe('0px');
  expect(drawn('nested')).toEqual(drawn('alone'));
});

test.each([
  ['the minimum', 0, 'Use the system default'],
  ['the maximum', 1, 'Use the system default'],
  ['the minimum, in one long word', 0, 'Systemvoreinstellungen'],
])('a label for %s wider than the track wraps inside it', async (_, value, label) => {
  const { container } = render(
    <div style={{ width: 80 }}>
      <Slider min={0} max={1} stops={[{ value, label }]} thumbs={[{ value: 0.5 }]} readoutPlacement="below-thumb" onInput={() => {}} />
    </div>,
  );
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(r));
  const track = container.querySelector('[data-slider-track]')!.getBoundingClientRect();
  const el = container.querySelector<HTMLElement>('[data-slider-stop-label]')!;
  const box = el.getBoundingClientRect();
  expect(box.left).toBeGreaterThanOrEqual(track.left - 0.5);
  expect(box.right).toBeLessThanOrEqual(track.right + 0.5);
  expect(el.scrollWidth).toBeLessThanOrEqual(el.offsetWidth);
  expect(box.bottom).toBeLessThanOrEqual(container.querySelector('[data-readout="below"]')!.getBoundingClientRect().top + 0.5);
});

test('a label narrower than the track stays on one line at either end', async () => {
  const { labelRects } = await layout(['Follow the system', 'b', 'c', 'Follow the system']);
  expect(labelRects[0].height).toBeCloseTo(labelRects[1].height, 1);
  expect(labelRects[3].height).toBeCloseTo(labelRects[1].height, 1);
});
