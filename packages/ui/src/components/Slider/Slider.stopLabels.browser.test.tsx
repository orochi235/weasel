import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along, type AlongArc } from '@weasel-js/ui/components/Along';
import { Slider, type SliderStop } from '@weasel-js/ui/components/Slider';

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
    return { room: getComputedStyle(track).marginBottom, cursor: getComputedStyle(track).cursor, tick: [tick.top, tick.bottom] };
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

const shownLabels = (container: HTMLElement) => [...container.querySelectorAll('[data-slider-stop-label]')]
  .filter((e) => getComputedStyle(e).visibility !== 'hidden')
  .map((e) => e.textContent);

async function curvedLabels(arc: AlongArc, stops: SliderStop[]) {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60 }}>
      <Along arc={arc}>
        <Slider min={0} max={1} thumbFit="overhang" stops={stops} thumbs={[{ value: 0.5 }]} onInput={() => {}} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(r));
  return shownLabels(container);
}

test('a ring hides the label of its last stop where it meets the first at the seam', async () => {
  const stops = [{ value: 0, label: 'Low' }, { value: 0.5, label: 'Mid' }, { value: 1, label: 'High' }];
  expect(await curvedLabels({ start: 180, end: 180, inset: 16 }, stops)).toEqual(['Low', 'Mid']);
});

test('a curve keeps two tipped labels whose bounding boxes cross and whose own boxes do not', async () => {
  const label = <span style={{ display: 'inline-block', width: 60, height: 30 }} />;
  expect(await curvedLabels({ start: 0, end: 360, inset: 16 }, [{ value: 0.325, label }, { value: 0.425, label }])).toHaveLength(2);
  const [a, b] = [...document.querySelectorAll('[data-slider-stop-label]')].map((e) => e.getBoundingClientRect());
  expect(a!.left < b!.right && b!.left < a!.right && a!.top < b!.bottom && b!.top < a!.bottom).toBe(true);
});

test('a straight track turned on its side keeps every label it has room for', async () => {
  const { container } = render(
    <div style={{ width: 300, height: 300 }}>
      <div style={{ width: 300, transform: 'rotate(90deg)' }}>
        <Slider min={0} max={1} stops={[{ value: 0, label: 'None' }, { value: 1, label: 'Full' }]} thumbs={[{ value: 0 }]} onInput={() => {}} />
      </div>
    </div>,
  );
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(r));
  expect(shownLabels(container)).toEqual(['None', 'Full']);
});

test('a hidden stop label reserves no room below the track, and reserves its own once the track widens to show it', async () => {
  const ui = (width: number) => (
    <div style={{ width }}>
      <Slider
        min={0}
        max={1}
        stops={[{ value: 0, label: 'None' }, { value: 0.05, label: <>A label<br />of three<br />lines</> }, { value: 1, label: 'Full' }]}
        thumbs={[{ value: 0 }]}
        onInput={() => {}}
      />
    </div>
  );
  const { container, rerender } = render(ui(260));
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  await document.fonts.ready;
  await frame();
  const labels = () => [...container.querySelectorAll<HTMLElement>('[data-slider-stop-label]')];
  const reserved = () => Number.parseFloat(container.querySelector<HTMLElement>('[data-slider-track]')!.parentElement!.parentElement!.style.getPropertyValue('--rp-stop-labels-h'));
  expect(shownLabels(container)).toEqual(['None', 'Full']);
  expect(reserved()).toBeCloseTo(labels()[0]!.offsetHeight, 1);
  rerender(ui(3000));
  await frame();
  await frame();
  expect(shownLabels(container)).toHaveLength(3);
  expect(labels()[1]!.offsetHeight).toBeGreaterThan(labels()[0]!.offsetHeight * 2);
  expect(reserved()).toBeCloseTo(labels()[1]!.offsetHeight, 1);
});

test.each(['ltr', 'rtl'])('wide labels stay inside the track near both ends in %s', (dir) => {
  for (const value of [0, 0.05, 0.95, 1]) {
    const { container, unmount } = render(
      <div dir={dir} style={{ width: 200 }}>
        <Slider min={0} max={1} thumbs={[{ value: 0.5 }]} stopLabels="ends"
          stops={[{ value, label: <span style={{ display: 'inline-block', width: 100 }}>Wide label</span> }]}
          onInput={() => {}} />
      </div>,
    );
    const track = container.querySelector('[data-slider-track]')!.getBoundingClientRect();
    const label = container.querySelector('[data-slider-stop-label]')!.getBoundingClientRect();
    expect(label.left).toBeGreaterThanOrEqual(track.left - 0.5);
    expect(label.right).toBeLessThanOrEqual(track.right + 0.5);
    unmount();
  }
});

test('empty stop labels give back their space until they draw again', () => {
  const ui = (label: string | null | undefined) => (
    <Slider min={0} max={1} thumbs={[{ value: 0.5 }]} stops={[{ value: 0, label }]}
      readoutPlacement="below-thumb" onInput={() => {}} />
  );
  const { container, rerender } = render(ui(undefined));
  const gap = () =>
    container.querySelector('[data-readout="below"]')!.getBoundingClientRect().top -
    container.querySelector('[data-slider-track]')!.getBoundingClientRect().bottom;
  const unlabeled = gap();
  rerender(ui('Minimum'));
  const labeled = gap();
  expect(labeled).toBeGreaterThan(unlabeled);
  rerender(ui(null));
  expect(gap()).toBeCloseTo(unlabeled, 1);
  rerender(ui('Minimum'));
  expect(gap()).toBeCloseTo(labeled, 1);
});
