/**
 * Interpolating paint: the colors between two fills or two strokes, as a
 * blend of two shapes steps from one to the other. Colors travel through
 * OKLab, so the middle of a red-to-green run is a clear yellow rather than a
 * muddy brown.
 */
import { placeStops } from '@msb235/blits';
import { rgbaToHex, tryParseColor } from './color';
import { isPolar, type ColorSpace } from './colorSpaces';
import { isSolidPaint } from './commandPaint';
import type { HueInterpolation } from './hue';
import { mixOklab } from './mix';
import { isGradientPaint } from './gradient';
import { paintAlpha, paintWithAlpha } from './paintDefaults';
import { canonical } from './paintKey';
import { colorSampler, rampStops } from './ramp';
import { segmentSamples } from './rampSamples';
import { lerp } from './scalar';
import { shortArc } from './shortArc';
import { scaleVertexWidth, vertexHalfWidths, vertexWidthFallbackOf, vertexWidthFromSides, type VertexWidth } from './vertexWidth';
import type { MarkerRef } from './markerRef';
import type { Fill, GradStop, GradientPaint, Paint, ScreenLength, Stroke } from './paint';

type Rgba = [number, number, number, number];

/** A solid color's channels, its own alpha and `opacity` folded together, or `null` for a color `parseColor`
 *  cannot read (`var()`, `currentColor`, `lab()`), which has no channels to mix. */
function rgbaOf(color: string, opacity: number | undefined): Rgba | null {
  const rgba = tryParseColor(color);
  return rgba === null ? null : [rgba[0], rgba[1], rgba[2], rgba[3] * (opacity ?? 1)];
}

/** `t` of the way from `a` to `b`, through OKLab. Where both are clear the
 *  color still travels, so a clear red stays red rather than turning black. */
function mixColor(a: Rgba, b: Rgba, t: number): Rgba {
  const mixed = mixOklab(a, b, 1 - t);
  if (mixed[3] > 0) return mixed;
  const [r, g, bl] = mixOklab([a[0], a[1], a[2], 1], [b[0], b[1], b[2], 1], 1 - t);
  return [r, g, bl, 0];
}

function solidOf(rgba: Rgba): Paint {
  const color = rgbaToHex([rgba[0], rgba[1], rgba[2]]);
  return rgba[3] >= 1 ? { color } : { color, opacity: rgba[3] };
}

/** A solid paint's color, or `null` for any other kind or a color it cannot read. */
function solidRgba(paint: Paint): Rgba | null {
  return isSolidPaint(paint) ? rgbaOf(paint.color, paint.opacity) : null;
}

/** `paint` at `share` of its opacity, `0..1`: itself at 1, or fully transparent, still in its own colors, at 0. */
function fadedPaint(paint: Paint, share: number): Paint {
  const rgba = solidRgba(paint);
  if (rgba !== null) return solidOf([rgba[0], rgba[1], rgba[2], rgba[3] * share]);
  return share === 1 ? paint : paintWithAlpha(paint, paintAlpha(paint) * share);
}

/**
 * The paint `t` of the way from `a` to `b`.
 *
 * A missing side is the other's paint fully transparent, so a paint of any
 * kind fades in or out. Two solids mix through OKLab. Two gradients of one
 * kind with as many stops interpolate their geometry and every stop; where they
 * differ in space, hue direction, or a stop's ease, a paint between them has
 * more stops, sampled from both, and blends in sRGB. Any other pair — a pattern, two unlike gradients, a
 * color `parseColor` cannot read — holds `a` until halfway and `b` after.
 */
export function lerpPaint(a: Paint | undefined, b: Paint | undefined, t: number): Paint | undefined {
  if (a === undefined) return b && fadedPaint(b, t);
  if (b === undefined) return fadedPaint(a, 1 - t);
  const sa = solidRgba(a);
  const sb = solidRgba(b);
  if (sa !== null && sb !== null) return solidOf(mixColor(sa, sb, t));
  if (isGradientPaint(a) && isGradientPaint(b)) {
    const mixed = lerpGradient(a, b, t);
    if (mixed !== null) return mixed;
  }
  return t < 0.5 ? a : b;
}

/** A gradient's stops placed and in order, as {@link colorSampler} reads them. */
const placed = (stops: readonly GradStop[]): GradStop[] => (stops.length === 0 ? [] : placeStops(rampStops(stops, (color) => color)))
  .map(({ at, value, ease }) => ({ offset: at, color: value, ...(ease === undefined ? {} : { ease }) }));

/** Stops paired in offset order, as a ramp reads them, not in the order each list holds them; `null` where a pair
 *  of colors cannot be mixed. */
function lerpStops(a: readonly GradStop[], b: readonly GradStop[], t: number): GradStop[] | null {
  const to = placed(b);
  const out: GradStop[] = [];
  for (const [i, stop] of placed(a).entries()) {
    const other = to[i]!;
    const color = mixStopColor(stop.color, other.color, t);
    if (color === null) return null;
    const { ease } = t < 0.5 ? stop : other;
    out.push({ offset: lerp(stop.offset, other.offset, t), color, ...(ease === undefined ? {} : { ease }) });
  }
  return out;
}

const spaceOf = (paint: GradientPaint): ColorSpace => paint.interpolate ?? 'rgb';

const hueOf = (paint: GradientPaint): HueInterpolation => (isPolar(spaceOf(paint)) ? paint.hue ?? 'shorter' : 'shorter');

/** Whether two gradients of as many stops blend alike between them: one space, one hue direction, and the same easing into each stop. */
function blendAlike(a: GradientPaint, b: GradientPaint): boolean {
  if (spaceOf(a) !== spaceOf(b) || hueOf(a) !== hueOf(b)) return false;
  const to = placed(b.stops);
  return placed(a.stops).every(({ ease }, i) => ease === to[i]!.ease || canonical(ease) === canonical(to[i]!.ease));
}

/** `t` of the way between two ramps that blend differently, as stops to blend in sRGB: each pair of neighboring stops
 *  is sampled along its span, each side in its own way. `null` where a color cannot be read. */
function lerpRamps(a: GradientPaint, b: GradientPaint, t: number): GradStop[] | null {
  const from = placed(a.stops), to = placed(b.stops);
  if ([...from, ...to].some((stop) => tryParseColor(stop.color) === null)) return null;
  const across = (p: GradStop, q: GradStop, paint: GradientPaint) =>
    colorSampler({ stops: [{ offset: 0, color: p.color }, { ...q, offset: 1 }], interpolate: paint.interpolate, hue: paint.hue });
  const out: GradStop[] = [];
  for (const [i, p1] of from.entries()) {
    const q1 = to[i]!, p0 = from[i - 1], q0 = to[i - 1];
    if (p0 && q0 && (p0.offset !== p1.offset || q0.offset !== q1.offset)) {
      const x = across(p0, p1, a), y = across(q0, q1, b);
      for (const { f, color } of segmentSamples((at) => rgbaToHex(mixColor([...x(at)], [...y(at)], t)), [p1.ease, q1.ease])) {
        out.push({ offset: lerp(lerp(p0.offset, p1.offset, f), lerp(q0.offset, q1.offset, f), t), color });
      }
    }
    out.push({ offset: lerp(p1.offset, q1.offset, t), color: mixStopColor(p1.color, q1.color, t)! });
  }
  return out;
}

/** A stop's color `t` of the way from `a` to `b`, alpha included, or `null` where either cannot be read. */
function mixStopColor(a: string, b: string, t: number): string | null {
  if (a === b) return a;
  const p = rgbaOf(a, 1), q = rgbaOf(b, 1);
  return p === null || q === null ? null : rgbaToHex(mixColor(p, q, t));
}

/** `t` of the way from angle `a` to `b` in radians, the short way round; exactly `b` at `t = 1`. */
function lerpAngle(a: number, b: number, t: number): number {
  return t === 1 ? b : a + shortArc(b - a) * t;
}

function lerpGradient(a: GradientPaint, b: GradientPaint, t: number): Paint | null {
  if (a.kind !== b.kind || a.stops.length !== b.stops.length) return null;
  if ((a.units ?? 'screen') !== (b.units ?? 'screen')) return null;
  const pt = (p: { x: number; y: number }, q: { x: number; y: number }) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });
  // Each end keeps its own stops, space, and hue direction; between them, no one ramp blends as both do.
  const ramp = t !== 0 && t !== 1 && !blendAlike(a, b) ? lerpRamps(a, b, t) : null;
  const stops = ramp ?? lerpStops(a.stops, b.stops, t);
  if (stops === null) return null;
  const opacity = a.opacity === undefined && b.opacity === undefined
    ? undefined
    : lerp(a.opacity ?? 1, b.opacity ?? 1, t);
  const near = t < 0.5 ? a : b;
  const interpolate = ramp ? 'rgb' : near.interpolate;
  const common = {
    stops,
    ...(near.units === undefined ? {} : { units: near.units }),
    ...(interpolate === undefined ? {} : { interpolate }),
    ...(ramp || near.hue === undefined ? {} : { hue: near.hue }),
    ...(opacity === undefined ? {} : { opacity }),
  };
  if (a.kind === 'linear-gradient' && b.kind === 'linear-gradient') {
    return { kind: 'linear-gradient', from: pt(a.from, b.from), to: pt(a.to, b.to), ...common };
  }
  if (a.kind === 'radial-gradient' && b.kind === 'radial-gradient') {
    return { kind: 'radial-gradient', center: pt(a.center, b.center), radius: lerp(a.radius, b.radius, t), ...common };
  }
  if (a.kind === 'conic-gradient' && b.kind === 'conic-gradient') {
    return { kind: 'conic-gradient', center: pt(a.center, b.center), angle: lerpAngle(a.angle, b.angle, t), ...common };
  }
  return null;
}

/**
 * The fill `t` of the way from `a` to `b`. A `null` or missing side fades:
 * its paint is the other's color made transparent. Both absent answers
 * whichever side `t` is nearer.
 */
export function lerpFill(a: Fill | null | undefined, b: Fill | null | undefined, t: number): Fill | null | undefined {
  if (a == null && b == null) return t < 0.5 ? a : b;
  const paint = lerpPaint(a?.paint, b?.paint, t);
  return paint === undefined ? {} : { paint };
}

function lerpWidth(a: ScreenLength | undefined, b: ScreenLength | undefined, t: number): ScreenLength | undefined {
  if (a === undefined && b === undefined) return undefined;
  if (typeof a === 'object' && typeof b === 'object') return { px: lerp(a.px, b.px, t) };
  if (typeof a !== 'object' && typeof b !== 'object') return lerp(a ?? 1, b ?? 1, t);
  return t < 0.5 ? a : b;
}

/** Per-anchor widths `t` of the way from `a`'s to `b`'s, each side's missing entries read as its own width. A
 *  missing entry on a `{ px }` stroke has no world width to blend, so the nearer side's is kept as it stands. */
function lerpVertexWidths(a: Stroke, b: Stroke, t: number): VertexWidth[] {
  const wa = vertexWidthFallbackOf(a), wb = vertexWidthFallbackOf(b);
  const side = (x: number, y: number): number => (Number.isNaN(x) || Number.isNaN(y) ? (t < 0.5 ? x : y) : lerp(x, y, t));
  return a.vertexWidths!.map((entry, i) => {
    const other = b.vertexWidths![i]!;
    const p = vertexHalfWidths(entry, wa), q = vertexHalfWidths(other, wb);
    const left = side(p.left, q.left), right = side(p.right, q.right);
    if (Number.isNaN(left) && Number.isNaN(right)) return t < 0.5 ? entry : other;
    return vertexWidthFromSides(left, right);
  });
}

/** A per-anchor array of `t` of the way between the two sides' when both hold one of one length; the nearer side's otherwise. */
function lerpPerAnchor<T>(
  a: Stroke, b: Stroke, near: Stroke,
  read: (s: Stroke) => readonly unknown[] | undefined, mix: (a: Stroke, b: Stroke) => T[],
): T[] | undefined {
  const from = read(a), to = read(b);
  if (from && to && from.length === to.length) return mix(a, b);
  return read(near) as T[] | undefined;
}

const scaledLength = (length: ScreenLength, k: number): ScreenLength =>
  typeof length === 'object' ? { px: length.px * k } : length * k;

/** `ref` at `k` times its own size. One with none is sized by the stroke's width, and follows that. */
function scaledMarker(ref: MarkerRef, k: number): MarkerRef {
  return typeof ref === 'string' || ref.size === undefined ? ref : { ...ref, size: scaledLength(ref.size, k) };
}

/** `stroke` at `share` of its opacity and of every width in it, `0..1`: at 0, the stroke a missing side is. */
function thinnedStroke(stroke: Stroke, share: number): Stroke {
  const { paint, vertexWidths, markerStart, markerMid, markerEnd } = stroke;
  return {
    ...stroke,
    width: scaledLength(stroke.width ?? 1, share),
    ...(paint && { paint: fadedPaint(paint, share) }),
    ...(vertexWidths && { vertexWidths: vertexWidths.map((entry) => scaleVertexWidth(entry, share)) }),
    ...(markerStart && { markerStart: scaledMarker(markerStart, share) }),
    ...(markerMid && { markerMid: scaledMarker(markerMid, share) }),
    ...(markerEnd && { markerEnd: scaledMarker(markerEnd, share) }),
  };
}

/**
 * The stroke `t` of the way from `a` to `b`: width, paint, and per-anchor
 * widths and colors of one length on both sides interpolate, and every other
 * field is the nearer side's. A `null` or missing side is the other stroke
 * with no width, no per-anchor width, no marker size, and its paint made
 * transparent, so a stroke thins and fades in or out whole.
 */
export function lerpStroke(a: Stroke | null | undefined, b: Stroke | null | undefined, t: number): Stroke | null | undefined {
  if (a == null) return b == null ? (t < 0.5 ? a : b) : thinnedStroke(b, t);
  if (b == null) return thinnedStroke(a, 1 - t);
  const near = t < 0.5 ? a : b;
  const paint = lerpPaint(a.paint, b.paint, t);
  const width = lerpWidth(a.width, b.width, t);
  const { paint: _p, width: _w, vertexColors: _vc, vertexWidths: _vw, dashOffset: _o, ...rest } = near;
  void _p; void _w; void _vc; void _vw; void _o;
  // An offset slides the pattern, so it moves smoothly where the dash itself snaps.
  const from = a.dashOffset, to = b.dashOffset;
  const dashOffset = from === undefined && to === undefined ? undefined : lerp(from ?? 0, to ?? 0, t);
  const vertexWidths = lerpPerAnchor(a, b, near, (s) => s.vertexWidths, (p, q) => lerpVertexWidths(p, q, t));
  const vertexColors = lerpPerAnchor(a, b, near, (s) => s.vertexColors, (p, q) => p.vertexColors!.map((c, i) => lerp(c, q.vertexColors![i]!, t)));
  return {
    ...rest,
    ...(paint === undefined ? {} : { paint }),
    ...(width === undefined ? {} : { width }),
    ...(dashOffset === undefined ? {} : { dashOffset }),
    ...(vertexWidths === undefined ? {} : { vertexWidths }),
    ...(vertexColors === undefined ? {} : { vertexColors }),
  };
}
