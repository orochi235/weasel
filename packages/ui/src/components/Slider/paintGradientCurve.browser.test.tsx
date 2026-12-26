import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { page } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { lineShape, pathFromD, pathShape, trackRun, trackShapeD, type TrackRun } from '@weasel-js/geom';
import type { CSSProperties, ReactNode } from 'react';
import type { TrackCtx } from '@weasel-js/ui/components/Slider';
import { paintGradientTrack, type GradientTrackOptions } from './paintGradientTrack';

afterEach(cleanup);

async function decodePng(base64: string): Promise<ImageData> {
  const img = new Image();
  img.src = `data:image/png;base64,${base64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** The pixels along the middle of a band painted with `color` everywhere, from just inside one end to the other. Its
 *  joins fall between pixels, where an antialiased seam would show. */
async function alongBand(color: string): Promise<number[][]> {
  const shape = lineShape({ x: 10.3, y: 20 }, { x: 287.9, y: 20 });
  const ctx: TrackCtx = { shape: trackRun(shape), trackWidth: shape.length, valueToFraction: (v) => v, fractionToPosition: () => '0', along: true };
  const { container } = render(
    <div data-box style={{ position: 'relative', width: 300, height: 40, background: 'white', '--rp-band': '10px' } as CSSProperties}>
      {paintGradientTrack({ gradient: () => color, samples: 7 })(ctx)}
    </div>,
  );
  const box = container.querySelector<HTMLElement>('[data-box]')!;
  const img = await decodePng(await page.screenshot({ element: box, save: false }));
  const dpr = img.width / box.getBoundingClientRect().width;
  const y = Math.round(20 * dpr);
  const out: number[][] = [];
  for (let x = Math.ceil(14 * dpr); x < Math.floor(284 * dpr); x++) {
    const i = (y * img.width + x) * 4;
    out.push([img.data[i]!, img.data[i + 1]!, img.data[i + 2]!]);
  }
  return out;
}

const spread = (px: number[][]) => [0, 1, 2].map((k) => Math.max(...px.map((p) => p[k]!)) - Math.min(...px.map((p) => p[k]!)));

test.each(['rgb(0, 0, 255)', 'rgba(0, 0, 255, 0.5)'])('a curved gradient of one color, %s, paints the band evenly across its joins', async (color) => {
  const px = await alongBand(color);
  expect(px.length).toBeGreaterThan(200);
  for (const s of spread(px)) expect(s).toBeLessThanOrEqual(3);
  // Laid once: half-strength blue over white is about (128, 128, 255), not the (64, 64, 255) a doubled seam makes.
  if (color.startsWith('rgba')) expect(px[0]![0]!).toBeGreaterThan(110);
});

/** A reader of the pixels of `run` painted with `opts` in a 300 by 200 box on white, in CSS px. */
async function painted(run: TrackRun, opts: GradientTrackOptions, band = 10): Promise<(x: number, y: number) => number[]> {
  const ctx: TrackCtx = { shape: run, trackWidth: run.length, valueToFraction: (v) => v, fractionToPosition: () => '0', along: true };
  const { container } = render(
    <div data-box style={{ position: 'relative', width: 300, height: 200, background: 'white', '--rp-band': `${band}px` } as CSSProperties}>
      {paintGradientTrack(opts)(ctx)}
    </div>,
  );
  const box = container.querySelector<HTMLElement>('[data-box]')!;
  const img = await decodePng(await page.screenshot({ element: box, save: false }));
  const dpr = img.width / box.getBoundingClientRect().width;
  return (x, y) => {
    const i = (Math.round(y * dpr) * img.width + Math.round(x * dpr)) * 4;
    return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!];
  };
}

const grayRamp = (t: number) => `rgb(${Math.round(t * 255)}, ${Math.round(t * 255)}, ${Math.round(t * 255)})`;

test.each([1, 2])('a split path takes up the ramp after its pen lift at the color there, with %i samples', async (samples) => {
  const px = await painted(trackRun(pathShape(pathFromD('M10 50 H110 M190 50 H290'))!), { gradient: grayRamp, samples });
  // Just after the lift the ramp is at its midpoint, half gray, not two thirds of the way to white.
  expect(Math.abs(px(192, 50)[0]! - 128)).toBeLessThanOrEqual(8);
  expect(Math.abs(px(108, 50)[0]! - 128)).toBeLessThanOrEqual(8);
});

/** The device pixels of a 300 by 200 box on white holding `children`, with a 10px band. */
async function shoot(children: ReactNode): Promise<ImageData> {
  const { container, unmount } = render(
    <div data-box style={{ position: 'relative', width: 300, height: 200, background: 'white', '--rp-band': '10px' } as CSSProperties}>{children}</div>,
  );
  const box = container.querySelector<HTMLElement>('[data-box]')!;
  const img = await decodePng(await page.screenshot({ element: box, save: false }));
  unmount();
  return img;
}

// A right angle and a 45 degree corner, inside SVG's default miter limit, each with legs of (about) equal length so a
// sample of 16 falls at the corner and one of 7 beside it.
test.each([
  ['a right angle', 'M40 150 H150 V40', 16],
  ['a right angle', 'M40 150 H150 V40', 7],
  ['an acute corner', 'M40 170 H240 L98.58 28.58', 16],
  ['an acute corner', 'M40 170 H240 L98.58 28.58', 7],
])('a constant curved gradient covers %s once, as the band\'s own stroke does (%s, %i samples)', async (_, d, samples) => {
  for (const color of ['rgb(0, 0, 255)', 'rgba(0, 0, 255, 0.5)']) {
    const shape = pathShape(pathFromD(d))!;
    const run = trackRun(shape);
    const ctx: TrackCtx = { shape: run, trackWidth: run.length, valueToFraction: (v) => v, fractionToPosition: () => '0', along: true };
    const paint = await shoot(paintGradientTrack({ gradient: () => color, samples })(ctx));
    const stroke = await shoot(
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        <path d={trackShapeD(shape)} fill="none" stroke={color} strokeWidth={10} />
      </svg>,
    );
    let worst = 0;
    let total = 0;
    const bad: string[] = [];
    const dpr = paint.width / 300;
    for (let i = 0; i < paint.data.length; i += 4) {
      const diff = Math.max(...[0, 1, 2].map((k) => Math.abs(paint.data[i + k]! - stroke.data[i + k]!)));
      worst = Math.max(worst, diff);
      total += diff;
      const p = i / 4;
      if (diff > 24) bad.push(`(${(p % paint.width) / dpr},${Math.floor(p / paint.width) / dpr}) ${[...paint.data.slice(i, i + 3)]} vs ${[...stroke.data.slice(i, i + 3)]}`);
    }
    // No bare wedge or doubled overlap, each dozens of pixels off by 60 levels or more. Antialiasing differs a little
    // everywhere, and more at a pixel or two where the inner edges meet the bisector.
    expect(bad.length, `${color}: ${bad.slice(0, 12).join('; ')}`).toBeLessThanOrEqual(3);
    expect(worst).toBeLessThanOrEqual(96);
    expect(total / (paint.data.length / 4), color).toBeLessThan(0.5);
  }
});
