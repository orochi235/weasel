import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import type { CSSProperties, ReactNode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along, type AlongArc } from '@weasel-js/ui/components/Along';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));

/** The readouts' on-screen boxes, once fonts and the restack after layout have settled. */
async function readouts(arc: AlongArc, thumbs: Thumb[], renderReadout: (t: Thumb) => ReactNode) {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60 }}>
      <Along arc={arc}>
        <Slider min={0} max={100} thumbFit="overhang" readoutPlacement="below-thumb" thumbs={thumbs} renderReadout={renderReadout} onInput={() => {}} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  return [...container.querySelectorAll('[data-readout="below"]')].map((el) => el.getBoundingClientRect());
}

const overlap = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test('the readouts at the two ends of a ring, which meet at its seam, do not overlap', async () => {
  const [a, b] = await readouts({ start: 180, end: 180, inset: 16 }, [{ value: 0 }, { value: 100 }], (t) => `${t.value}`);
  expect(overlap(a!, b!)).toBe(false);
});

test('the readouts at the two ends of a nearly closed arc do not overlap', async () => {
  const [a, b] = await readouts({ start: 182.5, end: 177.5, inset: 16 }, [{ value: 0 }, { value: 100 }], () => '20 px wide');
  expect(overlap(a!, b!)).toBe(false);
});

test('two readouts of two lines at one spot do not overlap', async () => {
  const [a, b] = await readouts({ start: 240, end: 120, direction: 'ccw', inset: 16 }, [{ value: 50 }, { value: 50 }], (t) => <>{t.value}<br />units</>);
  expect(overlap(a!, b!)).toBe(false);
});

test('a readout below a dot thumb larger than the band clears the thumb', async () => {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60 }}>
      <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
        <Slider min={0} max={100} thumbSize={64} readoutPlacement="below-thumb" thumbs={[{ value: 50, shape: 'dot' }]} onInput={() => {}} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  // At the bottom of the rim, where the run's normal points straight down.
  const thumb = container.querySelector('[role="slider"]')!.getBoundingClientRect();
  const readout = container.querySelector('[data-readout="below"]')!.getBoundingClientRect();
  expect(readout.top).toBeGreaterThanOrEqual(thumb.bottom - 0.5);
});

test('readouts restack when a track metric set through a custom property shrinks', async () => {
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240, margin: 60, '--band': '160px' } as CSSProperties}>
      <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
        <Slider
          min={0}
          max={100}
          trackHeight="var(--band)"
          readoutPlacement="below-thumb"
          thumbs={[{ value: 40, shape: 'dot' }, { value: 60, shape: 'dot' }]}
          renderReadout={() => <span style={{ display: 'inline-block', width: 70, height: 10 }} />}
          onInput={() => {}}
        />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  const [wideA, wideB] = [...container.querySelectorAll('[data-readout="below"]')].map((el) => el.getBoundingClientRect());
  // Far enough apart on the thick band to share a row, and too close for one on the thin band.
  expect(wideA!.top).toBeCloseTo(wideB!.top, 0);
  (container.firstElementChild as HTMLElement).style.setProperty('--band', '4px');
  await frame();
  await frame();
  const [a, b] = [...container.querySelectorAll('[data-readout="below"]')].map((el) => el.getBoundingClientRect());
  // Tipped boxes' bounding rects overlap at any row; a readout stepped down a row sits lower than its partner.
  expect(Math.abs(a!.top - b!.top)).toBeGreaterThan(5);
});
