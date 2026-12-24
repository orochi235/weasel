/**
 * A shape item's outline as SVG path data: a path's bezier as written, and a rectangle, an ellipse,
 * a star or a polygon built vertex for vertex as lottie-web builds it, so a trim starts and runs where
 * lottie-web's does. Every segment is a cubic, so two outlines of one vertex count interpolate.
 */
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { pathPartsOf, sameCommands } from '@weasel-js/svg/internal';
import { flattened, vectorLaneOf } from './flatten';
import { HOLD, readProp, readScalar, readVector, type Ease, type Prop } from './keys';
import type { ReadCtx } from './context';
import type { RawBuilt, RawEllipse, RawPath, RawProp, RawRect, RawStar } from './json';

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

/** A rectangle's corner radius as lottie-web draws it: its own, capped at half its shorter side. */
const cornerOf = ([sw, sh]: number[], radius: number): number => Math.min(sw / 2, sh / 2, radius);

/**
 * A rectangle's vertices: four where its corners are square, else eight, two at each corner.
 * `rounded` takes eight at any radius, so keys of one rectangle whose radius reaches 0 morph.
 */
function rectTriples([px, py]: number[], size: number[], radius: number, rounded: boolean): Triple[] {
  const [w, h] = [size[0] / 2, size[1] / 2];
  const r = cornerOf(size, radius);
  const c = r * (1 - KAPPA);
  const [L, R, T, B] = [px - w, px + w, py - h, py + h];
  const t = (v: Pt, o: Pt, i: Pt): Triple => ({ v, o, i });
  if (r === 0 && !rounded) return [t([R, T], [R, T], [R, T]), t([R, B], [R, B], [R, B]), t([L, B], [L, B], [L, B]), t([L, T], [L, T], [L, T])];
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

/** The fields of `T` that hold a property, each with its default. */
type Params<T> = { readonly [K in keyof T as Extract<T[K], RawProp> extends never ? never : K]-?: number[] };

/** The properties each built shape reads, with their defaults. */
const PARAMS: { rc: Params<RawRect>; el: Params<RawEllipse>; sr: Params<RawStar> } = {
  rc: { p: [0, 0], s: [0, 0], r: [0] },
  el: { p: [0, 0], s: [0, 0] },
  sr: { p: [0, 0], r: [0], pt: [5], or: [0], ir: [0], os: [0], is: [0] },
};

/** How a built shape is laid out apart from its parameters. */
interface Build { reverse: boolean; polygon: boolean; rounded: boolean }

function builtD(ty: string, v: Record<string, number[]>, { reverse, polygon, rounded }: Build): string {
  let triples = ty === 'rc' ? rectTriples(v.p, v.s, v.r[0], rounded) : ty === 'el' ? ellipseTriples(v.p, v.s) : starTriples(v, polygon);
  if (reverse && triples.length > 2) triples = reversed(triples);
  return dOf(triples, true);
}

/** Whether every vertex of the outline built from `from` runs straight to its place in the one built from `to`, as the
 *  parameters blend from one to the other. */
function straightBetween(ty: RawBuilt['ty'], from: Record<string, number[]>, to: Record<string, number[]>): boolean {
  if (ty === 'el') return true;
  if (ty === 'sr') return deepEqual({ ...from, p: null }, { ...to, p: null });
  // The cap is the least of three straight lines, so it is straight itself only where its middle is on the line between its ends.
  const middle = cornerOf(from.s.map((v, d) => (v + to.s[d]) / 2), (from.r[0] + to.r[0]) / 2);
  return Math.abs(middle - (cornerOf(from.s, from.r[0]) + cornerOf(to.s, to.r[0])) / 2) < 1e-6;
}

/** A rectangle, ellipse or star whose parameters may move: keyed as `flattened` keys them. */
function builtOutline(item: RawBuilt, ctx: ReadCtx, what: string): Outline {
  const props: Record<string, Prop<number[]>> = {};
  for (const [name, fallback] of Object.entries(PARAMS[item.ty])) {
    const raw = getOwn(item as object as Readonly<Record<string, unknown>>, name) as RawProp;
    if (name === 'p' || name === 's') {
      const prop = readVector(raw, fallback, ctx, `${what}'s ${name}`);
      if (prop.spatial) ctx.warn(`${what} moves along a curve between its keys, which the import does not carry; it moves in a straight line`);
      setOwn(props, name, prop);
      continue;
    }
    const scalar = readScalar(raw, fallback[0], ctx, `${what}'s ${name}`);
    setOwn(props, name, { rest: [scalar.rest], keys: scalar.keys?.map((k) => ({ ...k, value: [k.value] })) });
  }
  const entries = Object.entries(props);
  const names = entries.map(([n]) => n);
  const named = (values: number[][]): Record<string, number[]> => Object.fromEntries(names.map((n, k) => [n, values[k]]));
  const rest = named(entries.map(([, p]) => p.rest));
  const build: Build = { reverse: item.d === 3, polygon: item.ty === 'sr' && item.sy === 2, rounded: false };
  if (entries.every(([, p]) => !p.keys)) return { rest: builtD(item.ty, rest, build) };
  const { rows, sampled } = flattened(entries.map(([, p]) => vectorLaneOf(p)), ctx.fr, (from, to) => straightBetween(item.ty, named(from), named(to)));
  if (sampled) ctx.warn(`${what} moves as no one easing of its outline does; it is keyed at every frame there, straight between frames`);
  const placed = rows.map(({ t, values, ease }) => ({ t, v: named(values), ease }));
  build.rounded = item.ty === 'rc' && [rest, ...placed.map((r) => r.v)].some((v) => cornerOf(v.s, v.r[0]) !== 0);
  const keys = placed.map(({ t, v, ease }) => ({ t, value: builtD(item.ty, v, build), ease }));
  warnUnmorphable(keys, ctx, what);
  return { rest: builtD(item.ty, rest, build), keys };
}

/** Warns where one of `keys` cannot morph from the key before it: their commands differ, by a vertex or by the close. */
function warnUnmorphable(keys: NonNullable<Outline['keys']>, ctx: ReadCtx, what: string): void {
  const parts = keys.map((k) => pathPartsOf(k.value));
  if (keys.every((k, n) => n === 0 || k.ease === HOLD || k.t === keys[n - 1].t || sameCommands(parts[n - 1], parts[n]))) return;
  ctx.warn(`${what}'s keys differ in vertex count, or one is closed and another open, so it jumps between them halfway rather than morphing`);
}

/** A path (`sh`) item's outline: its bezier, or its keyed beziers. */
function pathOutline(item: RawPath, ctx: ReadCtx, what: string): Outline | null {
  const prop = readProp<string>(item.ks, '', pathData, ctx, what);
  if (![prop.rest, ...(prop.keys ?? []).map((k) => k.value)].some(Boolean)) return null;
  if (!prop.keys) return { rest: prop.rest };
  const keys = prop.keys.map((k) => ({ t: k.t, value: k.value, ease: k.ease[0] }));
  warnUnmorphable(keys, ctx, what);
  return { rest: prop.rest, keys };
}

/** The outline of shape item `item`, or null where it never has one. */
export function outlineOf(item: RawPath | RawBuilt, ctx: ReadCtx, what: string): Outline | null {
  return item.ty === 'sh' ? pathOutline(item, ctx, what) : builtOutline(item, ctx, what);
}
