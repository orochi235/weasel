/**
 * A gradient's ramp as pieces PDF can blend: each linear in straight RGB and alpha, in the colors
 * the renderer shows once the paint's opacity and the color matrix have run.
 */
import { lerp } from '@weasel-js/geom';
import { type ColorRamp, colorSampler, type CommandPaint, type GradStop, isPolar, parseColor, placedStops, rampBlend, rampBreaks, rampSamples } from '@weasel-js/paint';
import { foldUnclamped, type Rgba } from './color';

export type Gradient = Extract<CommandPaint, { kind: 'linear-gradient' | 'radial-gradient' | 'conic-gradient' }>;

/** A stretch of the ramp, linear from `c0` at `lo` to `c1` at `hi`. Two that meet in different colors make a hard break. */
export interface RampPiece {
  lo: number;
  hi: number;
  c0: Rgba;
  c1: Rgba;
}

/** A non-rgb `interpolate` is cut into pieces as short as this many even stops over the ramp make. */
const SAMPLED_STOPS = 64;
/** A span between stops of different nonzero alphas is cut into this many pieces. */
const ALPHA_SPAN_SAMPLES = 16;
/** A span with an easing, or whose hue goes the longer way around, is cut into at least this many pieces, and wherever
 *  its easing jumps, turns, or runs steep. */
const BENT_SPAN_SAMPLES = 64;

/** What a ramp blends by, less its stops. */
type Blend = Required<Pick<ColorRamp, 'interpolate' | 'hue'>>;

const lerpRgba = (a: Rgba, b: Rgba, f: number): Rgba => a.map((v, i) => lerp(v, b[i], f)) as Rgba;
const clampRgba = (c: Rgba): Rgba => c.map((v) => Math.min(1, Math.max(0, v))) as Rgba;

/**
 * The ramp of `paint` under the color matrix `m`: pieces end to end, none of zero width, over 0..1. PDF
 * extends a shading by its color just inside an end, where the renderer takes the color at the end itself,
 * so where a linear or radial ramp breaks there, a flat piece one unit long carries that color past it.
 */
export function rampPieces(paint: Gradient, m: readonly number[] | null): RampPiece[] {
  const opacity = paint.opacity ?? 1;
  const { space, hue } = rampBlend(paint);
  const at = colorSampler(paint);
  const pieces = distinctPieces(sourcePieces(placedStops(paint.stops), { interpolate: space, hue }).flatMap((p) => mappedPieces(lendColor(p), opacity, m)));
  if (paint.kind === 'conic-gradient') return pieces;
  const colorAt = (t: number) => {
    const [r, g, b, a] = at(t);
    return clampRgba(foldUnclamped(a === 0 ? [0, 0, 0, 0] : [r, g, b, a * opacity], m));
  };
  const [before, after] = [colorAt(0), colorAt(1)];
  // Nothing lies before a radial ramp's center.
  if (paint.kind === 'linear-gradient' && !sameColor(before, pieces[0].c0)) pieces.unshift({ lo: -1, hi: 0, c0: before, c1: before });
  if (!sameColor(after, pieces[pieces.length - 1].c1)) pieces.push({ lo: 1, hi: 2, c0: after, c1: after });
  return pieces;
}

/** `pieces` without those whose ends are one number at single precision, which many readers hold a bound at; each leaves a hard break. */
function distinctPieces(pieces: readonly RampPiece[]): RampPiece[] {
  const out: RampPiece[] = [];
  for (const p of pieces) {
    const lo = out.length ? out[out.length - 1].hi : pieces[0].lo;
    if (Math.fround(p.hi) !== Math.fround(lo)) out.push({ ...p, lo });
  }
  if (out.length) out[out.length - 1].hi = pieces[pieces.length - 1].hi;
  return out;
}

/** Whether two colors paint alike: at no alpha, every color does. */
function sameColor(a: Rgba, b: Rgba): boolean {
  return (a[3] === 0 && b[3] === 0) || a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
}

/** The ramp in its stops' own colors, flat past either end stop. */
function sourcePieces(stops: readonly GradStop[], blend: Blend): RampPiece[] {
  const out: RampPiece[] = [];
  const flat = (lo: number, hi: number, c: Rgba) => {
    if (!(hi <= lo)) out.push({ lo, hi, c0: c, c1: c });
  };
  if (stops.length === 0) {
    flat(0, 1, [0, 0, 0, 0]);
    return out;
  }
  const first = stops[0];
  const last = stops[stops.length - 1];
  flat(0, Math.min(1, first.offset), [...parseColor(first.color)]);
  for (let i = 1; i < stops.length; i++) out.push(...spanPieces(stops[i - 1], stops[i], blend));
  flat(Math.max(0, last.offset), 1, [...parseColor(last.color)]);
  return out;
}

/**
 * The part of the span from `a` to `b` inside 0..1. Stops blend premultiplied, whose color is linear only with no
 * easing, in `rgb`, and where both ends share an alpha or one is transparent, so any other span is sampled.
 */
function spanPieces(a: GradStop, b: GradStop, blend: Blend): RampPiece[] {
  const lo = Math.max(a.offset, 0);
  const hi = Math.min(b.offset, 1);
  if (hi <= lo) return [];
  // Sampled from this pair alone, so at an offset other stops share, the ends keep this span's colors.
  const read = colorSampler({ ...blend, stops: [a, b] });
  const [a0, a1] = [read(a.offset)[3], read(b.offset)[3]];
  const count = Math.max(
    blend.interpolate === 'rgb' ? 1 : Math.ceil((hi - lo) * (SAMPLED_STOPS - 1) - 1e-9),
    a0 !== a1 && a0 > 0 && a1 > 0 ? ALPHA_SPAN_SAMPLES : 1,
    b.ease !== undefined || (blend.hue === 'longer' && isPolar(blend.interpolate)) ? BENT_SPAN_SAMPLES : 1,
  );
  const samples = rampSamples((t): Rgba => [...read(t)], count, b.ease === undefined ? [] : rampBreaks([a, b]), [lo, hi]);
  return samples.slice(1).map((to, i) => ({ lo: samples[i].t, hi: to.t, c0: samples[i].after, c1: to.before }));
}

/** `p` with a transparent end wearing the other end's color: a transparent stop lends its neighbor no color. */
function lendColor(p: RampPiece): RampPiece {
  const { c0, c1 } = p;
  if (c0[3] === 0 && c1[3] !== 0) return { ...p, c0: [c1[0], c1[1], c1[2], 0] };
  if (c1[3] === 0 && c0[3] !== 0) return { ...p, c1: [c0[0], c0[1], c0[2], 0] };
  // The renderer's ramp is premultiplied, so where it holds no opacity it holds no color either.
  return c0[3] === 0 ? { ...p, c0: [0, 0, 0, 0], c1: [0, 0, 0, 0] } : p;
}

/**
 * `p` through the opacity and the color matrix, cut wherever a channel leaves 0..1: the renderer clamps
 * the color it has already blended, so the clamped ramp bends there.
 */
function mappedPieces(p: RampPiece, opacity: number, m: readonly number[] | null): RampPiece[] {
  const through = ([r, g, b, a]: Rgba) => foldUnclamped([r, g, b, a * opacity], m);
  const [c0, c1] = [through(p.c0), through(p.c1)];
  const cuts = c0
    .flatMap((v, i) => [0, 1].map((edge) => (edge - v) / (c1[i] - v)))
    .filter((f) => f > 0 && f < 1)
    .sort((a, b) => a - b);
  const out: RampPiece[] = [];
  let from = 0;
  for (const to of [...cuts, 1]) {
    const [lo, hi] = [lerp(p.lo, p.hi, from), lerp(p.lo, p.hi, to)];
    if (hi <= lo) continue;
    out.push({ lo, hi, c0: clampRgba(lerpRgba(c0, c1, from)), c1: clampRgba(lerpRgba(c0, c1, to)) });
    from = to;
  }
  return out;
}
