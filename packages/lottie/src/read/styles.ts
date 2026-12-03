/**
 * Lottie's paint items: a fill (`fl`), a stroke (`st`), and their gradient forms (`gf`, `gs`), each
 * as the SVG paint and stroke its leaves take, with tracks for what moves. A style's tracks name
 * the style's id; every leaf it paints names the style in `animatedFrom`, so one track reaches them all.
 */
import { lerp } from '@weasel-js/geom';
import { rgbaToHex } from '@weasel-js/paint';
import type { ClipTrack } from '@weasel-js/animator';
import type { GradStop, Paint } from '@weasel-js/paint';
import type { SvgAnimatedFrom, SvgPaint, SvgStroke } from '@weasel-js/svg';
import type { ReadCtx } from './context';
import { mapProp, readScalar, readVector, trackOf, type Prop } from './keys';
import type { RawProp, RawShape } from './json';

/** A paint item as read: what its leaves draw with, and what moves it. */
export interface Style {
  readonly id: string;
  readonly kind: 'fill' | 'stroke';
  readonly paint: SvgPaint;
  readonly stroke?: SvgStroke;
  readonly evenOdd: boolean;
  readonly animatedFrom?: SvgAnimatedFrom;
  /** Whether a track moves its stroke width, which reaches only the first leaf it paints. */
  readonly widthMoves: boolean;
}

const CAPS = { 1: 'butt', 2: 'round', 3: 'square' } as const;
const JOINS = { 1: 'miter', 2: 'round', 3: 'bevel' } as const;

const rgb = (v: number[]): [number, number, number, number] => [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, 1];
const hex = (v: number[]): string => rgbaToHex(rgb(v.map((n) => Math.min(1, Math.max(0, n)))));

/** The values of `stops` (each `[offset, ...values]`) at `at`, straight between them and held past the ends. */
function stopAt(stops: number[][], at: number): number[] {
  const after = stops.findIndex((e) => e[0] >= at);
  if (after === 0) return stops[0].slice(1);
  if (after < 0) return stops[stops.length - 1].slice(1);
  const [a, b] = [stops[after - 1], stops[after]];
  const u = b[0] === a[0] ? 0 : (at - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((x, k) => lerp(x, b[k + 1], u));
}

/** Each stop of a gradient's flat `k`: `count` color stops of offset, r, g, b, then opacity stops of offset, alpha. */
function stopsOf(flat: number[], count: number): GradStop[] {
  const colors = Array.from({ length: count }, (_, n) => flat.slice(n * 4, n * 4 + 4));
  if (colors.length === 0) return [];
  const rest = flat.slice(count * 4);
  const alphas = Array.from({ length: Math.floor(rest.length / 2) }, (_, n) => rest.slice(n * 2, n * 2 + 2));
  const offsets = [...new Set([...colors, ...alphas].map((e) => e[0]))].sort((a, b) => a - b);
  return offsets.map((at) => {
    const [r, g, b] = stopAt(colors, at);
    const a = alphas.length ? stopAt(alphas, at)[0] : 1;
    return { offset: at, color: rgbaToHex([r, g, b, Math.min(1, Math.max(0, a))]) };
  });
}

function gradientOf(item: RawShape, opacity: number, ctx: ReadCtx, what: string): SvgPaint {
  const g = item.g as { p?: number; k?: RawProp } | undefined;
  const k = readVector(g?.k, [], ctx, `${what}'s colors`);
  const s = readVector(item.s as RawProp, [0, 0], ctx, `${what}'s start`);
  const e = readVector(item.e as RawProp, [0, 0], ctx, `${what}'s end`);
  if (k.keys || s.keys || e.keys) ctx.warn(`${what} moves, which the import does not carry; it holds its first value`);
  const h = readScalar(item.h as RawProp, 0, ctx, `${what}'s highlight`);
  const stops = stopsOf(k.rest, g?.p ?? 0);
  const from = { x: s.rest[0], y: s.rest[1] };
  const paint: Paint = item.t === 2
    ? { kind: 'radial-gradient', center: from, radius: Math.hypot(e.rest[0] - s.rest[0], e.rest[1] - s.rest[1]), stops, units: 'world', opacity }
    : { kind: 'linear-gradient', from, to: { x: e.rest[0], y: e.rest[1] }, stops, units: 'world', opacity };
  if (item.t === 2 && h.rest !== 0) ctx.warn(`${what} has its focus moved off its center, which the import does not carry; it is centered`);
  return { kind: 'gradient', paint };
}

function strokeOf(item: RawShape, paint: SvgPaint, width: Prop<number>, ctx: ReadCtx, what: string): SvgStroke {
  const dash = Array.isArray(item.d) ? item.d as { n: string; v: RawProp }[] : [];
  const lengths = dash.filter((p) => p.n !== 'o').map((p) => readScalar(p.v, 0, ctx, `${what}'s dash`));
  const offset = dash.find((p) => p.n === 'o');
  const offsetProp = offset ? readScalar(offset.v, 0, ctx, `${what}'s dash offset`) : null;
  if (lengths.some((p) => p.keys) || offsetProp?.keys) ctx.warn(`${what}'s dashes move, which the import does not carry; they hold their first values`);
  return {
    paint, width: width.rest,
    cap: CAPS[(item.lc as 1 | 2 | 3) ?? 2] ?? 'round',
    join: JOINS[(item.lj as 1 | 2 | 3) ?? 2] ?? 'round',
    miterLimit: typeof item.ml === 'number' ? item.ml : 4,
    ...(lengths.length ? { dash: lengths.map((p) => p.rest) } : {}),
    ...(offsetProp && offsetProp.rest !== 0 ? { dashOffset: offsetProp.rest } : {}),
  };
}

/** Paint item `item` read under id `id`, its tracks pushed to `tracks`; null for an item that is not one. */
export function readStyle(item: RawShape, id: string, ctx: ReadCtx, tracks: ClipTrack[], what: string): Style | null {
  if (!['fl', 'st', 'gf', 'gs'].includes(item.ty)) return null;
  const kind = item.ty === 'fl' || item.ty === 'gf' ? 'fill' : 'stroke';
  const o = mapProp(readScalar(item.o as RawProp, 100, ctx, `${what}'s opacity`), (v) => v / 100);
  const from: SvgAnimatedFrom = {};
  let paint: SvgPaint;
  if (item.ty === 'fl' || item.ty === 'st') {
    const c = readVector(item.c as RawProp, [0, 0, 0], ctx, `${what}'s color`);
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
    from[`${kind}-opacity`] = { id, value: o.rest };
  }
  const width = readScalar(item.w as RawProp, 1, ctx, `${what}'s width`);
  const widthTrack = kind === 'stroke' ? trackOf(`${id}.stroke-width`, width, ctx, `${what}'s width`) : null;
  if (widthTrack) tracks.push(widthTrack);
  return {
    id, kind, paint, evenOdd: item.r === 2,
    ...(kind === 'stroke' ? { stroke: strokeOf(item, paint, width, ctx, what) } : {}),
    ...(Object.keys(from).length ? { animatedFrom: from } : {}),
    widthMoves: widthTrack !== null,
  };
}
