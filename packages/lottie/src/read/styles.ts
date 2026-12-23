/**
 * Lottie's paint items: a fill (`fl`), a stroke (`st`), and their gradient forms (`gf`, `gs`), each
 * as the SVG paint and stroke its leaves take, with tracks for what moves. A style's tracks name
 * the style's id; every leaf it paints names the style in `animatedFrom`, so one track reaches them all.
 */
import { invert, lerp, multiply, type Affine } from '@weasel-js/geom';
import { rgbaToHex } from '@weasel-js/paint';
import type { ClipTrack } from '@weasel-js/animator';
import type { GradStop, Paint } from '@weasel-js/paint';
import type { SvgAnimatedFrom, SvgPaint, SvgStroke } from '@weasel-js/svg';
import { isNonUniform, paintThroughMatrix, strokeThroughMatrix, uniformScaleOf } from '@weasel-js/svg/internal';
import type { ReadCtx } from './context';
import { mapProp, readScalar, readVector, trackOf, type Prop } from './keys';
import type { RawGradientFill, RawGradientStroke, RawPaint, RawStroke } from './json';

/** What a group's content is drawn under: every transform above it, at rest, and how many of those a track moves, and scales or skews by. */
export interface Frame {
  readonly ctm: Affine;
  readonly moves: number;
  readonly scales: number;
}

/** A paint item as read: what it draws with where it is declared, and what moves it. */
export interface Style {
  readonly id: string;
  /** What the group declaring it is drawn under, in which Lottie lays its gradient and its stroke's lengths. */
  readonly frame: Frame;
  readonly kind: 'fill' | 'stroke';
  readonly paint: SvgPaint;
  readonly stroke?: SvgStroke;
  readonly evenOdd: boolean;
  readonly animatedFrom?: SvgAnimatedFrom;
}

const CAPS = { 1: 'butt', 2: 'round', 3: 'square' } as const;
const JOINS = { 1: 'miter', 2: 'round', 3: 'bevel' } as const;

const rgb = (v: number[]): [number, number, number, number] => [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, 1];
const hex = (v: number[]): string => rgbaToHex(rgb(v.map((n) => Math.min(1, Math.max(0, n)))));

/** The values of `stops` (each `[offset, ...values]`) at `at`, straight between them and held past the ends: those
 *  arriving there from before, and those leaving it, which differ where several stops share the offset. */
function stopAt(stops: number[][], at: number): [arriving: number[], leaving: number[]] {
  const here = stops.filter((e) => e[0] === at);
  if (here.length > 0) return [here[0].slice(1), here[here.length - 1].slice(1)];
  const after = stops.findIndex((e) => e[0] > at);
  const [a, b] = [stops[after < 0 ? stops.length - 1 : Math.max(0, after - 1)], stops[after < 0 ? stops.length - 1 : after]];
  const u = b[0] === a[0] ? 0 : (at - a[0]) / (b[0] - a[0]);
  const between = a.slice(1).map((x, k) => lerp(x, b[k + 1], u));
  return [between, between];
}

/** Each stop of a gradient's flat `k`: `count` color stops of offset, r, g, b, then opacity stops of offset, alpha.
 *  An offset where the color or the opacity jumps gives two. */
function stopsOf(flat: number[], count: number): GradStop[] {
  const colors = Array.from({ length: count }, (_, n) => flat.slice(n * 4, n * 4 + 4));
  if (colors.length === 0) return [];
  const rest = flat.slice(count * 4);
  const alphas = Array.from({ length: Math.floor(rest.length / 2) }, (_, n) => rest.slice(n * 2, n * 2 + 2));
  const offsets = [...new Set([...colors, ...alphas].map((e) => e[0]))].sort((a, b) => a - b);
  return offsets.flatMap((offset) => {
    const color = stopAt(colors, offset);
    const alpha = alphas.length ? stopAt(alphas, offset) : [[1], [1]];
    const [arriving, leaving] = color.map(([r, g, b], side) => rgbaToHex([r, g, b, Math.min(1, Math.max(0, alpha[side][0]))]));
    return arriving === leaving ? [{ offset, color: arriving }] : [{ offset, color: arriving }, { offset, color: leaving }];
  });
}

function gradientOf(item: RawGradientFill | RawGradientStroke, opacity: number, ctx: ReadCtx, what: string): SvgPaint {
  const { g } = item;
  const k = readVector(g?.k, [], ctx, `${what}'s colors`);
  const s = readVector(item.s, [0, 0], ctx, `${what}'s start`);
  const e = readVector(item.e, [0, 0], ctx, `${what}'s end`);
  if (k.keys || s.keys || e.keys) ctx.warn(`${what} moves, which the import does not carry; it holds its first value`);
  const h = readScalar(item.h, 0, ctx, `${what}'s highlight`);
  const stops = stopsOf(k.rest, g?.p ?? 0);
  const from = { x: s.rest[0], y: s.rest[1] };
  const paint: Paint = item.t === 2
    ? { kind: 'radial-gradient', center: from, radius: Math.hypot(e.rest[0] - s.rest[0], e.rest[1] - s.rest[1]), stops, units: 'world', opacity }
    : { kind: 'linear-gradient', from, to: { x: e.rest[0], y: e.rest[1] }, stops, units: 'world', opacity };
  if (item.t === 2 && (h.rest !== 0 || h.keys)) ctx.warn(`${what} has its focus moved off its center, which the import does not carry; it is centered`);
  return { kind: 'gradient', paint };
}

function strokeOf(item: RawStroke | RawGradientStroke, paint: SvgPaint, width: Prop<number>, ctx: ReadCtx, what: string): SvgStroke {
  const dash = Array.isArray(item.d) ? item.d : [];
  const lengths = dash.filter((p) => p.n !== 'o').map((p) => readScalar(p.v, 0, ctx, `${what}'s dash`));
  const offset = dash.find((p) => p.n === 'o');
  const offsetProp = offset ? readScalar(offset.v, 0, ctx, `${what}'s dash offset`) : null;
  if (lengths.some((p) => p.keys) || offsetProp?.keys) ctx.warn(`${what}'s dashes move, which the import does not carry; they hold their first values`);
  const miter = readScalar(item.ml2, typeof item.ml === 'number' ? item.ml : 4, ctx, `${what}'s miter limit`);
  if (miter.keys) ctx.warn(`${what} moves its miter limit, which the import does not carry; it holds its first`);
  return {
    paint, width: width.rest,
    cap: CAPS[(item.lc as 1 | 2 | 3) ?? 2] ?? 'round',
    join: JOINS[(item.lj as 1 | 2 | 3) ?? 2] ?? 'round',
    miterLimit: miter.rest,
    ...(lengths.length ? { dash: lengths.map((p) => p.rest) } : {}),
    ...(offsetProp && offsetProp.rest !== 0 ? { dashOffset: offsetProp.rest } : {}),
  };
}

/** What `style` draws with over shapes under `frame`: its paint and stroke taken from the frame it is declared in, at
 *  rest, into theirs. */
export function drawnIn(style: Style, frame: Frame, ctx: ReadCtx, what: string): Pick<Style, 'paint' | 'stroke' | 'animatedFrom'> {
  const { paint, stroke, animatedFrom, frame: own } = style;
  const into = frame.ctm === own.ctm ? null : invert(frame.ctm);
  const back = into && multiply(into, own.ctm);
  const width = animatedFrom?.['stroke-width'];
  // A stroke under an uneven scale or a skew is drawn in a frame of its own, in its shape's units.
  const scale = isNonUniform(frame.ctm) ? (back ? uniformScaleOf(back) : 1) : uniformScaleOf(own.ctm);
  const from = width ? { ...animatedFrom, 'stroke-width': { ...width, scale } } : animatedFrom;
  const moved = paint.kind === 'gradient' ? frame.moves > own.moves : stroke !== undefined && frame.scales > own.scales;
  if (moved) ctx.warn(`${what} paints shapes in a group that moves inside its own, and the import moves its ${paint.kind === 'gradient' ? 'gradient' : 'stroke width'} with them, from where it lies at first`);
  if (!back) return { paint, stroke, animatedFrom: from };
  if (stroke && isNonUniform(back)) ctx.warn(`${what} strokes shapes a group inside its own skews or scales unevenly; the import stretches the stroke with them`);
  const said = (m: string): void => ctx.warn(`${what}: ${m}`);
  return {
    paint: paintThroughMatrix(paint, back, stroke ? undefined : said),
    stroke: stroke && strokeThroughMatrix(stroke, back, said),
    animatedFrom: from,
  };
}

/** Paint item `item`, declared under `frame`, read under id `id`, its tracks pushed to `tracks`. */
export function readStyle(item: RawPaint, id: string, frame: Frame, ctx: ReadCtx, tracks: ClipTrack[], what: string): Style {
  const kind = item.ty === 'fl' || item.ty === 'gf' ? 'fill' : 'stroke';
  const o = mapProp(readScalar(item.o, 100, ctx, `${what}'s opacity`), (v) => v / 100);
  const from: SvgAnimatedFrom = {};
  let paint: SvgPaint;
  if (item.ty === 'fl' || item.ty === 'st') {
    const c = readVector(item.c, [0, 0, 0], ctx, `${what}'s color`);
    paint = { kind: 'solid', color: hex(c.rest), opacity: o.rest };
    const track = trackOf(`${id}.${kind}`, mapProp(c, rgb), ctx, `${what}'s color`);
    if (track) {
      tracks.push(track);
      from[kind] = { id, value: 1 };
    }
  } else {
    paint = gradientOf(item, o.rest, ctx, what);
  }
  const opacity = trackOf(`${id}.${kind}-opacity`, o, ctx, `${what}'s opacity`);
  if (opacity) {
    tracks.push(opacity);
    from[`${kind}-opacity`] = { id, value: o.rest, alpha: 1 };
  }
  const width = item.ty === 'st' || item.ty === 'gs' ? readScalar(item.w, 1, ctx, `${what}'s width`) : null;
  const widthTrack = width ? trackOf(`${id}.stroke-width`, width, ctx, `${what}'s width`) : null;
  if (width && widthTrack) {
    tracks.push(widthTrack);
    from['stroke-width'] = { id, value: width.rest };
  }
  return {
    id, frame, kind, paint, evenOdd: (item.ty === 'fl' || item.ty === 'gf') && item.r === 2,
    ...(width && (item.ty === 'st' || item.ty === 'gs') ? { stroke: strokeOf(item, paint, width, ctx, what) } : {}),
    ...(Object.keys(from).length ? { animatedFrom: from } : {}),
  };
}
