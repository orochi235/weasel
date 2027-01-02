import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { bidi } from '@weasel-js/bidi';
import { registerBidi } from '@weasel-js/text';
import { page } from 'vitest/browser';
import { arcShape, lineShape, placeAlongRun, trackRun, type PlaceAlongRunOptions, type TrackShape } from '@weasel-js/geom';
import { Along, arcInBox, CurvedLabel, type AlongProps, type CurvedLabelProps } from '@weasel-js/ui/components/Along';
import type { AlongArc } from './alongContext';
import { layoutWidth } from './layoutWidth';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));
const settle = async () => {
  for (let i = 0; i < 6; i++) await frame();
};

const SIZE = 300;
const TEXT = 'Along the arc';
const ARCS: Record<'top' | 'bottom', AlongArc> = {
  top: { start: 270, end: 90, inset: 20 },
  bottom: { start: 270, end: 90, direction: 'ccw', inset: 20 },
};

/** A label in an `Along` filling a SIZE box, laid on the `Along`'s `arc`, `shape` and `align`. */
async function mount({ arc, shape, align, ...props }: CurvedLabelProps & Omit<AlongProps, 'children'>): Promise<HTMLElement> {
  await page.viewport(1200, 900);
  const { container } = render(
    <div style={{ position: 'relative', width: SIZE, height: SIZE, fontSize: 20, lineHeight: 1 }}>
      <Along arc={arc} shape={shape} align={align}>
        <CurvedLabel {...props} />
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await settle();
  return container.querySelector<HTMLElement>('[role="img"]')!;
}

/** Each span's center on screen, and where `placeAlongRun` puts it along `shape` laid with `options`. */
function compare(label: HTMLElement, shape: TrackShape, options: PlaceAlongRunOptions) {
  const origin = label.getBoundingClientRect();
  const spans = [...label.querySelectorAll<HTMLElement>('span')];
  const places = placeAlongRun(trackRun(shape), spans.map(layoutWidth), options);
  const centers = spans.map((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  return { origin, spans, places, centers, misses: centers.map((c, i) => Math.hypot(c.x - origin.left - places[i]!.point.x, c.y - origin.top - places[i]!.point.y)) };
}

for (const name of ['top', 'bottom'] as const) {
  test(`${name} arc: each character sits within 1px of its placeAlongRun point, and they read left to right`, async () => {
    const label = await mount({ text: TEXT, arc: ARCS[name] });
    const { origin, spans, places, centers, misses } = compare(label, arcShape(arcInBox(ARCS[name], { width: SIZE, height: SIZE })), { align: 'center' });
    expect(spans).toHaveLength(TEXT.length);
    for (const miss of misses) expect(miss).toBeLessThanOrEqual(1);
    for (let i = 1; i < centers.length; i++) expect(centers[i]!.x).toBeGreaterThan(centers[i - 1]!.x);
    // Reading means upright too: a tangent turned past a quarter either way would put the text upside down.
    for (const p of places) expect(Math.abs(((((p.angle + 180) % 360) + 360) % 360) - 180)).toBeLessThan(90);
    const meanY = centers.reduce((sum, c) => sum + c.y, 0) / centers.length;
    const middle = origin.top + origin.height / 2;
    if (name === 'bottom') expect(meanY).toBeGreaterThan(middle);
    else expect(meanY).toBeLessThan(middle);
  });
}

test('align, offset and shift reach placeAlongRun', async () => {
  const options = { align: 'start', offset: -30, shift: 12 } as const;
  const label = await mount({ text: TEXT, arc: ARCS.top, ...options });
  const { misses } = compare(label, arcShape(arcInBox(ARCS.top, { width: SIZE, height: SIZE })), { ...options, at: 0 });
  for (const miss of misses) expect(miss).toBeLessThanOrEqual(1);
});

test('a shape built from the box wins over the arc', async () => {
  const line = (box: { width: number; height: number }) => lineShape({ x: 20, y: box.height - 40 }, { x: box.width - 20, y: 40 });
  const label = await mount({ text: TEXT, arc: ARCS.bottom, shape: line });
  const { misses } = compare(label, line({ width: SIZE, height: SIZE }), { align: 'center' });
  for (const miss of misses) expect(miss).toBeLessThanOrEqual(1);
});

test('names itself by its text, and gives a combining sequence and a ZWJ emoji one span each', async () => {
  const text = 'é \u{1F469}‍\u{1F469}‍\u{1F467}';
  const label = await mount({ text });
  expect(label.getAttribute('aria-label')).toBe(text);
  expect(label.querySelectorAll('span')).toHaveLength(3);
});

test('an Arabic word is shaped joined: narrower than its letters set apart', async () => {
  const width = async (text: string) => {
    const w = [...(await mount({ text })).querySelectorAll<HTMLElement>('span')].reduce((sum, el) => sum + el.offsetWidth, 0);
    cleanup();
    return w;
  };
  // Beh's isolated form carries its whole bowl; at the start or in the middle of a word it is a short tooth.
  expect(await width('ببب')).toBeLessThan(3 * (await width('ب')) * 0.8);
});

test('a right-to-left label sets its mirrored brackets left to right, so they are not mirrored twice', async () => {
  const unregister = registerBidi(bidi);
  try {
    await page.viewport(1200, 900);
    const { container } = render(
      <div dir="rtl" style={{ position: 'relative', width: SIZE, height: SIZE, fontSize: 20, lineHeight: 1 }}>
        <Along arc={ARCS.top}>
          <CurvedLabel text={'(\u05d0)'} />
        </Along>
      </div>,
    );
    await settle();
    const spans = [...container.querySelectorAll<HTMLElement>('[role="img"] span')];
    expect(spans.map((el) => el.textContent)).toEqual([')', '\u05d0', '(']);
    for (const el of spans) expect(getComputedStyle(el).direction).toBe('ltr');
  } finally {
    unregister();
  }
});

function DirectionLabel() {
  return (
    <div style={{ position: 'relative', width: SIZE, height: SIZE, fontSize: 20 }}>
      <Along arc={ARCS.top} align="start"><CurvedLabel text="abc" /></Along>
    </div>
  );
}

function labelSide(label: HTMLElement): number {
  const span = label.querySelector('span')!;
  return span.getBoundingClientRect().left - label.getBoundingClientRect().left;
}

test('a viewport query reverses a curved label in a fixed-size frame', async () => {
  await page.viewport(1200, 900);
  const { getByRole } = render(
    <div className="viewport-direction">
      <style>{'@media (max-width: 800px) { .viewport-direction { direction: rtl; } }'}</style>
      <DirectionLabel />
    </div>,
  );
  const label = getByRole('img');
  await expect.poll(() => labelSide(label)).toBeLessThan(SIZE / 2);
  await page.viewport(700, 900);
  try {
    await expect.poll(() => labelSide(label)).toBeGreaterThan(SIZE / 2);
  } finally {
    await page.viewport(1200, 900);
  }
});

test('a sibling text edit reverses a curved label under automatic direction', async () => {
  const { getByRole, getByTestId } = render(
    <div dir="auto">
      <span data-testid="direction-text">English</span>
      <DirectionLabel />
    </div>,
  );
  const label = getByRole('img');
  await expect.poll(() => labelSide(label)).toBeLessThan(SIZE / 2);
  const text = getByTestId('direction-text').firstChild as Text;
  text.data = 'العربية';
  await expect.poll(() => labelSide(label)).toBeGreaterThan(SIZE / 2);
});
