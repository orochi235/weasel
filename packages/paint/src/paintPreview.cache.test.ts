/** When `paintPreviewCss` samples a gradient's ramp again, and that it never answers for another paint. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { GradientPaint, GradStop } from './paint';
import { paintPreviewCss } from './paintPreview';
import { plainSamples } from './plainStops';

vi.mock('./plainStops', async (original) => {
  const plain = await original<typeof import('./plainStops')>();
  return { ...plain, plainSamples: vi.fn(plain.plainSamples) };
});

const sampled = vi.mocked(plainSamples);
beforeEach(() => { sampled.mockClear(); });

interface Ramp { interpolate: GradientPaint['interpolate']; hue: GradientPaint['hue']; opacity: number; stops: GradStop[] }
const ramp = (end: string): Ramp => ({ interpolate: 'oklch', hue: 'shorter', opacity: 1, stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: end }] });
const linear = (fields: Ramp, to = { x: 1, y: 0 }): GradientPaint => ({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to, units: 'bounds', ...fields });

it('samples a ramp once, for an equal paint and for one placed elsewhere or of another kind', () => {
  const css = paintPreviewCss(linear(ramp('#0000f1')))!;
  expect(paintPreviewCss(linear(ramp('#0000f1')))).toBe(css);
  const stops = css.slice('linear-gradient(90.0deg, '.length);
  expect(paintPreviewCss(linear(ramp('#0000f1'), { x: 0, y: 1 }))).toBe(`linear-gradient(180.0deg, ${stops}`);
  expect(paintPreviewCss({ kind: 'radial-gradient', center: { x: 0.2, y: 0.3 }, radius: 1, units: 'bounds', ...ramp('#0000f1') })).toBe(`radial-gradient(circle at 20.0% 30.0%, ${stops}`);
  expect(sampled.mock.calls.length).toBe(1);
});

it('has no preview of a color it cannot parse, asked a second time too', () => {
  for (let i = 0; i < 2; i++) expect(paintPreviewCss(linear(ramp('var(--a)')))).toBeUndefined();
});

it('reads a paint changed in place as it is now', () => {
  const fields = ramp('#0000f2'), paint = linear(fields);
  const seen = new Set([paintPreviewCss(paint)]);
  const changes: ((p: Ramp) => void)[] = [
    (p) => { p.stops[1]!.color = '#00f200'; },
    (p) => { p.stops[1]!.offset = 0.5; },
    (p) => { p.stops[1]!.ease = 'ease-in'; },
    (p) => { p.stops.push({ offset: 1, color: '#ffffff' }); },
    (p) => { p.hue = 'longer'; },
    (p) => { p.interpolate = 'oklab'; },
    (p) => { p.opacity = 0.5; },
    (p) => { p.opacity = 0.25; },
  ];
  for (const change of changes) {
    change(paint as unknown as Ramp);
    const css = paintPreviewCss(paint);
    expect(seen).not.toContain(css);
    seen.add(css);
  }
});
