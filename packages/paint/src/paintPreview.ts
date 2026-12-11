// A `Paint` as one CSS background string, for the swatches and chips that
// stand in for a paint in a panel.
//
// The gradient kinds are sampled rather than translated stop for stop: CSS
// blends its own stops in sRGB, so an OKLCh gradient handed over as two stops
// would preview as the sRGB blend of its ends. Sampling through
// `sampleGradientStops` in the paint's own space puts the curve into the
// stops themselves, and the browser only interpolates the short hops between.

import { rgbaToHex, tryParseColor } from './color';
import { isGradientPaint, sampleGradientStops, sampleResolvedStops, type ResolvedGradientStop } from './gradient';
import type { Paint } from './paint';
import { solidColorOf } from './paintValue';
import { isTilePaint } from './patternPaint';

const RAD_TO_DEG = 180 / Math.PI;
const paintAlpha = (paint: Paint): number => paint.opacity ?? 1;

/** `color` at `alpha`, as the renderer multiplies a paint's `opacity` into it: a `color-mix` with `transparent`,
 *  so a named or packed-alpha color works without being parsed here. */
function faded(color: string, alpha: number): string {
  return alpha >= 1 ? color : `color-mix(in srgb, ${color} ${Number((Math.max(0, alpha) * 100).toFixed(1))}%, transparent)`;
}

/** Sample count along a previewed gradient. Enough that a hue arc reads as a
 *  curve at chip size; a straight sRGB ramp would need a fraction of it. */
const SAMPLES = 24;

/**
 * A mesh patch as four corner radials over a flat base.
 *
 * This is an approximation and cannot be anything else — CSS has no mesh, and
 * the real surface only exists once the renderer has baked it. Each corner
 * fades out across the chip and they composite to something bilinear-ish,
 * which is enough for a swatch to say "this one, not that one". Zero alpha is
 * written as `color-mix` with `transparent` so a named or packed-alpha color
 * works without being parsed here.
 */
function meshPreview(paint: { patches?: { colors: string[] }[] }, alpha: number): string | undefined {
  const given = paint.patches?.[0]?.colors;
  if (!given || given.length < 4) return undefined;
  const colors = given.map((c) => faded(c, alpha));
  const fade = (c: string): string => `color-mix(in srgb, ${c} 0%, transparent)`;
  const at: [string, string][] = [
    ['0% 0%', colors[0]], ['100% 0%', colors[1]],
    ['100% 100%', colors[2]], ['0% 100%', colors[3]],
  ];
  const layers = at.map(([pos, c]) =>
    `radial-gradient(farthest-corner at ${pos}, ${c}, ${fade(c)})`);
  // The base keeps the middle opaque where the four fades have all thinned.
  layers.push(`linear-gradient(to bottom, ${colors[0]}, ${colors[2]})`);
  return layers.join(', ');
}

/** One point a sampled ramp reads its color at: `before` approaching from below, `after` leaving above. */
export interface RampSample {
  t: number;
  before: string;
  after: string;
}

/** How far to either side of a break its two colors are read. */
const BREAK_SIDE = 1e-9;

/**
 * Where a sampled ramp from 0 to 1 takes its colors: `samples + 1` even steps, and each of `breaks` inside the span,
 * in order. A break is where the ramp may jump or turn, such as a gradient stop, so it is read from both sides and
 * a jump there stays a jump.
 */
export function rampSamples(colorAt: (t: number) => string, samples: number, breaks: readonly number[] = []): RampSample[] {
  const even = Array.from({ length: samples + 1 }, (_, i) => i / samples);
  const inside = breaks.filter((t) => t > 0 && t < 1);
  const at = [...new Set([...even, ...inside])].sort((a, b) => a - b);
  return at.map((t) => {
    if (!breaks.includes(t) || t <= 0 || t >= 1) {
      const color = colorAt(t);
      return { t, before: color, after: color };
    }
    return { t, before: colorAt(t - BREAK_SIDE), after: colorAt(t + BREAK_SIDE) };
  });
}

/** CSS color stops for {@link rampSamples}: each sample's color placed at `positionOf`, a break's two colors both at its place. */
export function sampledCssStops(colorAt: (t: number) => string, samples: number, positionOf: (t: number) => string, breaks?: readonly number[]): string {
  const out: string[] = [];
  for (const { t, before, after } of rampSamples(colorAt, samples, breaks)) {
    out.push(`${before} ${positionOf(t)}`);
    if (after !== before) out.push(`${after} ${positionOf(t)}`);
  }
  return out.join(', ');
}

/** CSS color stops across the whole ramp, in the gradient's own blend space, or `undefined` when a stop's color
 *  is one `parseColor` cannot read and so cannot be blended here. */
function sampledStops(paint: Extract<Paint, { stops: unknown }>): string | undefined {
  const space = paint.interpolate ?? 'rgb';
  const alpha = paintAlpha(paint);
  const stops: ResolvedGradientStop[] = [];
  for (const s of [...paint.stops].sort((a, b) => a.offset - b.offset)) {
    const rgba = tryParseColor(s.color);
    if (rgba === null) return undefined;
    stops.push({ offset: s.offset, rgba });
  }
  const colorAt = (t: number): string => faded(rgbaToHex(sampleResolvedStops(stops, t, space)), alpha);
  return sampledCssStops(colorAt, SAMPLES, (t) => `${(t * 100).toFixed(1)}%`, stops.map((s) => s.offset));
}

/** Where a radial or conic gradient centers in the chip: a `'bounds'` center is a fraction of the box, and a
 *  center in any other units has no box to be a fraction of, so it sits in the middle. */
function centerAt(paint: { center: { x: number; y: number }; units?: string }): string {
  if (paint.units !== 'bounds') return 'at 50% 50%';
  return `at ${(paint.center.x * 100).toFixed(1)}% ${(paint.center.y * 100).toFixed(1)}%`;
}

/**
 * `paint` as a CSS `background` value, or `undefined` for a paint with no CSS
 * form — a tile pattern, a registered kind, a gradient with a stop color
 * `parseColor` cannot read — which a caller shows as a checker or
 * a placeholder rather than as an invented color.
 *
 * Gradient geometry is honored as far as CSS can carry it: the angle of a
 * linear gradient, the center of a radial or conic one. A paint's `opacity` fades its colors, though not an
 * image's, which a `background` value cannot fade. A paint in any units but
 * `'bounds'` is measured outside the chip, so its preview shows the ramp and
 * not the placement.
 */
export function paintPreviewCss(paint: Paint | null | undefined): string | undefined {
  if (paint == null) return undefined;
  const solid = solidColorOf(paint);
  if (solid !== undefined) return faded(solid, paintAlpha(paint));

  if (paint.kind === 'linear-gradient') {
    const dx = paint.to.x - paint.from.x;
    const dy = paint.to.y - paint.from.y;
    // CSS measures from "to top", clockwise; the paint measures in a
    // y-down plane from +x.
    const angle = dx === 0 && dy === 0 ? 90 : Math.atan2(dx, -dy) * RAD_TO_DEG;
    const stops = sampledStops(paint);
    return stops && `linear-gradient(${angle.toFixed(1)}deg, ${stops})`;
  }
  if (paint.kind === 'radial-gradient') {
    const stops = sampledStops(paint);
    return stops && `radial-gradient(circle ${centerAt(paint)}, ${stops})`;
  }
  if ((paint.kind as string) === 'mesh-gradient') {
    return meshPreview(paint as unknown as { patches?: { colors: string[] }[] }, paintAlpha(paint));
  }
  // The picture whole, rather than a chip-sized corner of one tile.
  if (paint.kind === 'image') return `url(${JSON.stringify(paint.src)}) center / cover no-repeat`;
  if (paint.kind === 'conic-gradient') {
    // CSS starts a conic gradient at "to top"; the paint starts at +x.
    const from = (paint.angle * RAD_TO_DEG + 90).toFixed(1);
    const stops = sampledStops(paint);
    return stops && `conic-gradient(from ${from}deg ${centerAt(paint)}, ${stops})`;
  }
  return undefined;
}

/** One representative color for a `Paint`, for a chip too small to draw the real paint: a gradient shows its
 *  midpoint in its own blend space, which reads closer to the whole ramp than either end does, and a tile
 *  pattern shows the color it draws with. Each is faded by the paint's `opacity`, as the renderer fades it.
 *  A paint with no single color to report (an image, a texture, a registered kind) answers `undefined`. */
export function paintChipColor(paint: Paint): string | undefined {
  const color = isGradientPaint(paint)
    ? sampleGradientStops(paint.stops, 0.5, paint.interpolate ?? 'rgb')
    : paint.kind === undefined || paint.kind === 'solid' || isTilePaint(paint)
      ? paint.color
      : undefined;
  return color === undefined ? undefined : faded(color, paintAlpha(paint));
}
