/**
 * A shape item's outline as SVG path data: a path's bezier as written, and a rectangle, an ellipse,
 * a star or a polygon built vertex for vertex as lottie-web builds it, so a trim starts and runs where
 * lottie-web's does. Every segment is a cubic, so two outlines of one vertex count interpolate.
 */
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { readProp, readScalar, readVector, valueAt, type Ease, type Prop } from './keys';
import type { ReadCtx } from './context';
import type { RawProp, RawShape } from './json';

type Pt = [number, number];
/** A vertex with its in and out control points, all absolute. */
interface Triple { v: Pt; i: Pt; o: Pt }

/** A shape's outline: its data at rest, and its keys where it moves. */
export interface Outline {
  rest: string;
  keys?: { t: number; value: string; ease: Ease }[];
}

/** Lottie's cubic approximation of a quarter circle, as lottie-web rounds it. */
const KAPPA = 0.5519;

const fmt = (n: number): string => String(Math.round(n * 1e4) / 1e4 || 0);
const pt = ([x, y]: Pt): string => `${fmt(x)} ${fmt(y)}`;

/** `triples` as path data, closed back to the first where `closed`. */
function dOf(triples: readonly Triple[], closed: boolean): string {
  if (triples.length === 0) return '';
  let d = `M${pt(triples[0].v)}`;
  const n = triples.length;
  for (let k = 1; k < n + (closed ? 1 : 0); k++) {
    const a = triples[k - 1];
    const b = triples[k % n];
    d += ` C${pt(a.o)} ${pt(b.i)} ${pt(b.v)}`;
  }
  return closed ? `${d} Z` : d;
}

/** A Lottie bezier, `{ c, v, i, o }` with its tangents relative to their vertices. */
function bezierOf(raw: unknown): { closed: boolean; triples: Triple[] } | null {
  const b = Array.isArray(raw) ? raw[0] : raw;
  if (typeof b !== 'object' || b === null || !Array.isArray((b as { v?: unknown }).v)) return null;
  const { c, v, i, o } = b as { c?: boolean; v: Pt[]; i?: Pt[]; o?: Pt[] };
  const at = (list: Pt[] | undefined, k: number): Pt => list?.[k] ?? [0, 0];
  const triples = v.map((p, k): Triple => ({
    v: p, i: [p[0] + at(i, k)[0], p[1] + at(i, k)[1]], o: [p[0] + at(o, k)[0], p[1] + at(o, k)[1]],
  }));
  return { closed: c === true, triples };
}

const pathData = (raw: unknown): string | null => {
  const b = bezierOf(raw);
  return b ? dOf(b.triples, b.closed) : null;
};

/** `triples` the other way round, from the same first vertex, as lottie-web draws a shape with `d: 3`. */
const reversed = (triples: Triple[]): Triple[] =>
  [triples[0], ...triples.slice(1).reverse()].map(({ v, i, o }) => ({ v, i: o, o: i }));

function rectTriples([px, py]: number[], [sw, sh]: number[], radius: number): Triple[] {
  const [w, h] = [sw / 2, sh / 2];
  const r = Math.min(w, h, radius);
  const c = r * (1 - KAPPA);
  const [L, R, T, B] = [px - w, px + w, py - h, py + h];
  const t = (v: Pt, o: Pt, i: Pt): Triple => ({ v, o, i });
  if (r === 0) return [t([R, T], [R, T], [R, T]), t([R, B], [R, B], [R, B]), t([L, B], [L, B], [L, B]), t([L, T], [L, T], [L, T])];
  return [
    t([R, T + r], [R, T + r], [R, T + c]), t([R, B - r], [R, B - c], [R, B - r]),
    t([R - r, B], [R - r, B], [R - c, B]), t([L + r, B], [L + c, B], [L + r, B]),
    t([L, B - r], [L, B - r], [L, B - c]), t([L, T + r], [L, T + c], [L, T + r]),
    t([L + r, T], [L + r, T], [L + c, T]), t([R - r, T], [R - c, T], [R - r, T]),
  ];
}

function ellipseTriples([px, py]: number[], [sw, sh]: number[]): Triple[] {
  const [w, h] = [sw / 2, sh / 2];
  const [kw, kh] = [w * KAPPA, h * KAPPA];
  return [
    { v: [px, py - h], i: [px - kw, py - h], o: [px + kw, py - h] },
    { v: [px + w, py], i: [px + w, py - kh], o: [px + w, py + kh] },
    { v: [px, py + h], i: [px + kw, py + h], o: [px - kw, py + h] },
    { v: [px - w, py], i: [px - w, py + kh], o: [px - w, py - kh] },
  ];
}

/** A star (`sy` 1) or polygon (`sy` 2) of `pt` points, `r` turned in degrees; roundness in percent. */
function starTriples(v: Record<string, number[]>, polygon: boolean): Triple[] {
  const count = Math.floor(v.pt[0]) * (polygon ? 1 : 2);
  if (!(count > 0)) return [];
  const angle = (Math.PI * 2) / count;
  let at = -Math.PI / 2 + (v.r[0] * Math.PI) / 180;
  const out: Triple[] = [];
  for (let k = 0; k < count; k++) {
    const long = polygon || k % 2 === 0;
    const rad = long ? v.or[0] : v.ir[0];
    const round = (long ? v.os[0] : v.is[0]) / 100;
    const segment = (2 * Math.PI * rad) / (polygon ? count * 4 : count * 2);
    const x = rad * Math.cos(at);
    const y = rad * Math.sin(at);
    const len = Math.hypot(x, y);
    const [ox, oy] = len === 0 ? [0, 0] : [y / len, -x / len];
    const [vx, vy] = [x + v.p[0], y + v.p[1]];
    const k2 = segment * round;
    out.push({ v: [vx, vy], o: [vx - ox * k2, vy - oy * k2], i: [vx + ox * k2, vy + oy * k2] });
    at += angle;
  }
  return out;
}

/** The properties each built shape reads, with their defaults. */
const PARAMS: Record<string, Record<string, number[]>> = {
  rc: { p: [0, 0], s: [0, 0], r: [0] },
  el: { p: [0, 0], s: [0, 0] },
  sr: { p: [0, 0], r: [0], pt: [5], or: [0], ir: [0], os: [0], is: [0] },
};

function builtD(ty: string, v: Record<string, number[]>, reverse: boolean, polygon: boolean): string {
  let triples = ty === 'rc' ? rectTriples(v.p, v.s, v.r[0]) : ty === 'el' ? ellipseTriples(v.p, v.s) : starTriples(v, polygon);
  if (reverse && triples.length > 2) triples = reversed(triples);
  return dOf(triples, true);
}

/** A rectangle, ellipse or star whose parameters may move: keyed where any of them is. */
function builtOutline(item: RawShape, names: Record<string, number[]>, ctx: ReadCtx, what: string): Outline {
  const props: Record<string, Prop<number[]>> = {};
  for (const [name, fallback] of Object.entries(names)) {
    const raw = getOwn(item, name) as RawProp;
    if (name === 'p' || name === 's') {
      setOwn(props, name, readVector(raw, fallback, ctx, `${what}'s ${name}`));
      continue;
    }
    const scalar = readScalar(raw, fallback[0], ctx, `${what}'s ${name}`);
    setOwn(props, name, { rest: [scalar.rest], keys: scalar.keys?.map((k) => ({ ...k, value: [k.value] })) });
  }
  const reverse = item.d === 3;
  const polygon = item.sy === 2;
  const at = (t: number | null): Record<string, number[]> =>
    Object.fromEntries(Object.entries(props).map(([n, p]) => [n, t === null ? p.rest : valueAt(p, t)]));
  const rest = builtD(item.ty, at(null), reverse, polygon);
  const moving = Object.values(props).filter((p) => p.keys);
  if (moving.length === 0) return { rest };
  const timing = (p: Prop<number[]>) => p.keys!.map((k) => [k.t, k.ease]);
  const together = moving.every((p) => deepEqual(timing(p), timing(moving[0])));
  if (!together) ctx.warn(`${what}'s properties move on keys of their own; its outline is keyed wherever any of them is, straight between`);
  if (together && Object.entries(props).some(([n, p]) => p.keys && n !== 'p' && n !== 's')) {
    ctx.warn(`${what} is keyed as whole outlines, whose vertices move in straight lines between keys where its own corners or points turn`);
  }
  const times = [...new Set(moving.flatMap((p) => p.keys!.map((k) => k.t)))].sort((a, b) => a - b);
  const keys = times.map((t, n) => ({
    t, value: builtD(item.ty, at(t), reverse, polygon),
    ease: together ? moving[0].keys![n].ease[0] : undefined,
  }));
  return { rest, keys };
}

/** A path (`sh`) item's outline: its bezier, or its keyed beziers. */
function pathOutline(item: RawShape, ctx: ReadCtx, what: string): Outline | null {
  const prop = readProp<string>(item.ks as RawProp, '', pathData, ctx, what);
  if (!prop.rest) return null;
  if (!prop.keys) return { rest: prop.rest };
  const counts = new Set(prop.keys.map((k) => (k.value.match(/C/g) ?? []).length));
  if (counts.size > 1) ctx.warn(`${what}'s keys have different vertex counts, so it jumps between them halfway rather than morphing`);
  return { rest: prop.rest, keys: prop.keys.map((k) => ({ t: k.t, value: k.value, ease: k.ease[0] })) };
}

/** The outline of shape item `item` (`sh`, `rc`, `el` or `sr`), or null where it has none. */
export function outlineOf(item: RawShape, ctx: ReadCtx, what: string): Outline | null {
  if (item.ty === 'sh') return pathOutline(item, ctx, what);
  const names = getOwn(PARAMS, item.ty);
  return names ? builtOutline(item, names, ctx, what) : null;
}
