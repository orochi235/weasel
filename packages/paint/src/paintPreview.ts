// A `Paint` as one CSS background string, for the swatches and chips that
// stand in for a paint in a panel.
//
// The gradient kinds are sampled rather than translated stop for stop: CSS
// blends its own stops in sRGB, so an OKLCh gradient handed over as two stops
// would preview as the sRGB blend of its ends. Sampling through
// `colorSampler` puts the paint's own blend, its hue direction and easings
// included, into the stops themselves, and the browser only interpolates the
// short hops between.

import { cssString } from '@weasel-js/registry';
import { tryParseColor } from './color';
import { isGradientPaint } from './gradient';
import type { GradientPaint, Paint } from './paint';
import { solidColorOf } from './paintValue';
import { isTilePaint } from './patternPaint';
import { colorRampKey, sampleColorRamp } from './ramp';
import { hexBlend, hexSamples, plainSamples } from './plainStops';
import { percent, rampSamples, type RampSample } from './rampSamples';
import { recentlyRead } from './recent';

const RAD_TO_DEG = 180 / Math.PI;
const paintAlpha = (paint: Paint): number => paint.opacity ?? 1;

/** `color` at `alpha`, as the renderer multiplies a paint's `opacity` into it: a `color-mix` with `transparent`,
 *  so a named or packed-alpha color works without being parsed here. */
function faded(color: string, alpha: number): string {
  return alpha >= 1 ? color : `color-mix(in srgb, ${color} ${Number((Math.max(0, alpha) * 100).toFixed(1))}%, transparent)`;
}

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

/** CSS color stops for {@link rampSamples}: each sample's color placed at `positionOf`, a break's two colors both at its place. */
export function sampledCssStops(colorAt: (t: number) => string, samples: number, positionOf: (t: number) => string, breaks?: readonly number[]): string {
  return cssStops(rampSamples(colorAt, samples, breaks), positionOf);
}

function cssStops(samples: readonly RampSample[], positionOf: (t: number) => string): string {
  const out: string[] = [];
  for (const { t, before, after } of samples) {
    out.push(`${before} ${positionOf(t)}`);
    if (after !== before) out.push(`${after} ${positionOf(t)}`);
  }
  return out.join(', ');
}

/** The most characters of CSS held for gradients already sampled, each with its key: about 2 MB, or some
 *  2,000 gradients of a few stops. */
const MOST_CSS = 2 ** 21;

/** A gradient's stops by all they are made from, its ramp and its opacity, so a panel drawn again samples none. */
const stopsOf = recentlyRead<string | undefined>(MOST_CSS, (key, stops) => key.length + (stops?.length ?? 0));

/** Whether every stop of `paint` has a color `parseColor` can read, so its ramp can be blended here: a `var()`
 *  or other unreadable stop leaves a preview nothing to blend, where sampling would throw. */
const blendableStops = (paint: GradientPaint): boolean => paint.stops.every((stop) => tryParseColor(stop.color) !== null);

/** CSS color stops across the whole ramp, blended as the gradient blends, or `undefined` when a stop's color
 *  is one `parseColor` cannot read and so cannot be blended here. */
function sampledStops(paint: GradientPaint): string | undefined {
  const alpha = paintAlpha(paint);
  return stopsOf(`${alpha} ${colorRampKey(paint)}`, () => {
    if (!blendableStops(paint)) return undefined;
    const samples = hexSamples(plainSamples(paint, hexBlend('rgb')));
    return cssStops(samples.map(({ t, before, after }) => ({ t, before: faded(before, alpha), after: faded(after, alpha) })), percent);
  });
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
  // The picture whole, rather than a chip-sized corner of one tile: fitted inside the chip, which shows through
  // where the picture's aspect ratio leaves room.
  if (paint.kind === 'image') return `url(${cssString(paint.src)}) center / contain no-repeat`;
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
 *  A paint with no single color to report (an image, a texture, a registered kind, a gradient with a stop color
 *  `parseColor` cannot read, such as a `var()`) answers `undefined`. */
export function paintChipColor(paint: Paint): string | undefined {
  const color = isGradientPaint(paint)
    ? (blendableStops(paint) ? sampleColorRamp(paint, 0.5) : undefined)
    : paint.kind === undefined || paint.kind === 'solid' || isTilePaint(paint)
      ? paint.color
      : undefined;
  return color === undefined ? undefined : faded(color, paintAlpha(paint));
}
