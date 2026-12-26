import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { RunScope } from '@weasel-js/ui/components/Run';
import { Slider } from '@weasel-js/ui/components/Slider';

afterEach(() => {
  cleanup();
  document.head.querySelector('style[data-test-ancestor]')?.remove();
});

/** A plain straight slider with labeled stops, 200px wide. */
const plain = (label: string) => (
  <div style={{ width: 200 }}>
    <Slider aria-label={label} min={0} max={1} stops={[{ value: 0, label: 'Lo' }, 0.5, { value: 1, label: 'Hi' }]} thumbs={[{ value: 0.5 }]} onInput={() => {}} />
  </div>
);

/** How the slider whose thumb is named `label` draws its thumb, track, rail, ticks and stop labels. */
function drawn(container: HTMLElement, label: string) {
  const thumb = container.querySelector<HTMLElement>(`[role="slider"][aria-label="${label}"]`)!;
  const rail = thumb.closest<HTMLElement>('[data-slider-rail]')!;
  const track = rail.closest<HTMLElement>('[data-slider-track]')!;
  const pick = (el: Element, props: string[]) => {
    const cs = getComputedStyle(el);
    return Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)]));
  };
  return {
    thumb: pick(thumb, ['top', 'bottom', 'width', 'height', 'margin-left', 'transform']),
    track: pick(track, ['height']),
    rail: pick(rail, ['left', 'right']),
    ticks: [...rail.querySelectorAll('[data-slider-tick]')].map((t) => pick(t, ['top', 'bottom', 'height', 'transform'])),
    labels: [...rail.querySelectorAll('[data-slider-stop-labels]')].map((l) => pick(l, ['top', 'height'])),
    // Its translation follows its text's width, and so the font it inherits; a curved rule would turn it or carry it down.
    label: [...rail.querySelectorAll('[data-slider-stop-label]')].map((l) => {
      const m = new DOMMatrix(getComputedStyle(l).transform);
      return { ...pick(l, ['top', 'max-width', 'white-space']), turn: [m.a, m.b], down: m.f };
    }),
  };
}

test("a straight slider in a curved one's readout keeps its own thumb, ticks and stop labels", async () => {
  const { container } = render(
    <>
      {plain('alone')}
      <div style={{ position: 'relative', width: 240, height: 240 }}>
        <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
          <Slider
            min={0}
            max={100}
            readoutPlacement="below-thumb"
            stops={[{ value: 0, label: 'A' }, 100]}
            thumbs={[{ value: 50 }]}
            renderReadout={() => <RunScope fresh>{plain('nested')}</RunScope>}
            onInput={() => {}}
          />
        </Along>
      </div>
    </>,
  );
  await document.fonts.ready;
  expect(drawn(container, 'nested')).toEqual(drawn(container, 'alone'));
});

test("a slider nested in one given trackHeight and thumbSize takes neither", async () => {
  const { container } = render(
    <div style={{ width: 300 }}>
      {plain('alone')}
      <Slider
        min={0}
        max={1}
        trackHeight={40}
        thumbSize={30}
        thumbs={[{ value: 1 }]}
        renderRegion={({ index }) => (index === 0 ? plain('nested') : null)}
        onInput={() => {}}
      />
    </div>,
  );
  await document.fonts.ready;
  const nested = drawn(container, 'nested');
  expect(nested).toEqual(drawn(container, 'alone'));
  expect(nested.thumb.width).toBe('14px');
  expect(nested.track.height).toBe('24px');
  expect(nested.rail.left).toBe('7px');
});

test("a track height and thumb size an ancestor's class sets reach a slider given no prop, and a prop wins over them", async () => {
  const style = document.createElement('style');
  style.dataset.testAncestor = '';
  style.textContent = '.ancestor-metrics { --rp-track-height: 30px; --rp-thumb-size: 20px; }';
  document.head.append(style);
  const { container } = render(
    <div className="ancestor-metrics" style={{ width: 300 }}>
      <Slider aria-label="inherits" min={0} max={1} thumbs={[{ value: 0.5 }]} onInput={() => {}} />
      <Slider aria-label="own" min={0} max={1} trackHeight={18} thumbSize={10} thumbs={[{ value: 0.5 }]} onInput={() => {}} />
    </div>,
  );
  await document.fonts.ready;
  const inherits = drawn(container, 'inherits');
  expect(inherits.track.height).toBe('30px');
  expect(inherits.thumb.width).toBe('20px');
  expect(inherits.rail.left).toBe('10px');
  const own = drawn(container, 'own');
  expect(own.track.height).toBe('18px');
  expect(own.thumb.width).toBe('10px');
  expect(own.rail.left).toBe('5px');
});
