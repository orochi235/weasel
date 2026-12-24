/**
 * Lottie's trim item (`tm`) as the edges a stroke's own trim takes: from the lesser edge to the greater, turned by its
 * offset, as fractions of the path one leaf draws. lottie-web reads a trim whole and swaps its edges where they
 * cross, and one that lays its shapes end to end (`m: 2`) runs once over them all, the first listed first.
 */
import { sampleTrack, type ClipKey, type SampledTrack } from '@weasel-js/animator';
import { clamp, identity, lerp, pathLengthTable } from '@weasel-js/geom';
import { keysThrough, SAMPLES, shapePath } from '@weasel-js/svg/internal';
import { Warnings } from '@weasel-js/registry';
import { crossingsIn, SAME, sideIn } from '../crossings';
import type { ReadCtx } from './context';
import { outlineOf } from './geometry';
import type { RawGroupTransform, RawShape, RawTrim } from './json';
import { readScalar, type Prop } from './keys';

/** A shape a trim laid end to end runs over: where it is among the layer's items, and where its own length lies. */
interface Laid { at: string; from: number; length: number; moves: boolean }

/** A trim item: its edges in percent, its offset as a fraction of a turn from 0 to 1, and, where it lays several
 *  shapes end to end (`m: 2`), those shapes. */
export interface Trim { s: Prop<number>; e: Prop<number>; turn: number; turns: boolean; laid: readonly Laid[] | null }

/** The items of a group that are drawn or modify what is. */
export const bodyOf = (items: readonly RawShape[]): Exclude<RawShape, RawGroupTransform>[] =>
  items.filter((i): i is Exclude<RawShape, RawGroupTransform> => i.ty !== 'tr' && i.hd !== true);

/** The length of each shape in `items`, groups' included, in its own coordinates, first listed first. */
function lengthsOf(items: readonly RawShape[], at: string, ctx: ReadCtx): Omit<Laid, 'from'>[] {
  return bodyOf(items).flatMap((item, n) => {
    const here = `${at}/${n}`;
    if (item.ty === 'gr') return lengthsOf(item.it ?? [], here, ctx);
    if (item.ty !== 'sh' && item.ty !== 'rc' && item.ty !== 'el' && item.ty !== 'sr') return [];
    const outline = outlineOf(item, ctx, '');
    const path = outline && shapePath('path', { d: outline.rest }, identity(), () => {});
    return [{ at: here, length: path ? pathLengthTable(path).total : 0, moves: outline?.keys !== undefined }];
  });
}

/** Trim `item`, cutting the shapes `above` it in the group at `at`. */
export function readTrim(item: RawTrim, above: readonly RawShape[], at: string, ctx: ReadCtx, what: string): Trim {
  const o = readScalar(item.o, 0, ctx, `${what}'s offset`);
  // Measuring reads each shape once more, and the read that draws it says what it loses.
  const quiet: ReadCtx = { ...ctx, warn: () => {}, unread: new Warnings() };
  let from = 0;
  return {
    s: readScalar(item.s, 0, ctx, `${what}'s start`),
    e: readScalar(item.e, 100, ctx, `${what}'s end`),
    turn: (((o.rest / 360) % 1) + 1) % 1,
    turns: o.keys !== undefined,
    laid: item.m === 2 ? lengthsOf(above, at, quiet).map((l) => ({ ...l, from: (from += l.length) - l.length })) : null,
  };
}

/** A trim edge, in clip keys, and its value at a time. */
interface Edge { rest: number; keys?: ClipKey[]; at(t: number): number }

function edgeOf(rest: number, keys?: ClipKey[]): Edge {
  if (!keys) return { rest, at: () => rest };
  const track: SampledTrack<number> = { kind: 'sampled', keys: keys as SampledTrack<number>['keys'] };
  const cache = new Map();
  return { rest, keys, at: (t) => sampleTrack(track, t, cache)! };
}

/** `p`, in percent, as a fraction held to 0..1, as lottie-web holds it. */
function fractionOf(p: Prop<number>): Edge {
  const unit = (v: number): number => clamp(v / 100, 0, 1);
  const keys = p.keys?.map((k): ClipKey => ({ t: k.t, value: k.value, ...(k.ease[0] !== undefined ? { easing: k.ease[0] } : {}) }));
  return edgeOf(unit(p.rest), keys && keysThrough(keys, unit, [0, 100]));
}

/** How an edge goes through a span it has no key inside: from, to, and the easing between, null where that is part of a curve. */
interface Run { from: number; to: number; easing: ClipKey['easing'] | null }

function runOf({ rest, keys, at }: Edge, a: number, b: number): Run {
  const held = (v: number): Run => ({ from: v, to: v, easing: undefined });
  if (!keys) return held(rest);
  const prev = keys.filter((k) => k.t <= a).at(-1);
  const next = keys.find((k) => k.t >= b);
  if (!prev || !next) return held((prev ?? next)!.value as number);
  const [v, w] = [prev.value as number, next.value as number];
  const { easing } = next;
  // A read key eases straight, by a bezier, or not at all until it comes.
  if (v === w || (typeof easing === 'object' && 'steps' in easing)) return held(v);
  if (easing === undefined) return { from: lerp(v, w, (a - prev.t) / (next.t - prev.t)), to: lerp(v, w, (b - prev.t) / (next.t - prev.t)), easing };
  const whole = prev.t === a && next.t === b;
  return { from: prev.t === a ? v : at(a), to: next.t === b ? w : at(b), easing: whole ? easing : null };
}

/** A span through which one edge stays the lesser and the offset turns both by one amount. */
interface Stretch { a: number; b: number; swapped: boolean | null; shift: number; full: boolean; straddles: boolean }

const isFull = (lo: number, hi: number): boolean => lo <= SAME && hi >= 1 - SAME;

/** How edges at `s` and `e` are drawn while they hold, turned by `turn`. */
function heldStretch(s: number, e: number, turn: number, t: number): Stretch {
  const [lo, hi] = [Math.min(s, e), Math.max(s, e)];
  const passed = turn > 0 && lo + turn >= 1 - SAME;
  const full = turn > 0 && isFull(lo, hi);
  return {
    a: t, b: t, swapped: Math.abs(e - s) <= SAME ? null : e < s, shift: passed ? turn - 1 : turn, full,
    straddles: turn > 0 && !full && !passed && hi + turn > 1 + SAME,
  };
}

/** The stretches of `s` and `e` between `times`, cut where the edges cross and where the offset takes either past the path's end. */
function stretchesOf(s: Edge, e: Edge, turn: number, times: readonly number[]): Stretch[] {
  const gap = (t: number): number => e.at(t) - s.at(t);
  const past = (edge: Edge) => (t: number): number => edge.at(t) + turn - 1;
  return times.slice(1).flatMap((b, n) => {
    const cuts = [gap, ...(turn > 0 ? [past(s), past(e)] : [])].flatMap((f) => crossingsIn(f, times[n], b)).sort((x, y) => x - y);
    const ends = [times[n], ...cuts, b];
    return ends.slice(1).flatMap((q, k): Stretch[] => {
      const p = ends[k];
      if (q - p <= SAME) return [];
      const side = sideIn(gap, p, q);
      const [lo, hi] = side < 0 ? [e, s] : [s, e];
      const passed = turn > 0 && sideIn(past(lo), p, q) >= 0;
      const [low, high] = [runOf(lo, p, q), runOf(hi, p, q)];
      const full = turn > 0 && isFull(Math.max(low.from, low.to), Math.min(high.from, high.to));
      return [{
        a: p, b: q, swapped: side === 0 ? null : side < 0, shift: passed ? turn - 1 : turn, full,
        straddles: turn > 0 && !full && !passed && sideIn(past(hi), p, q) > 0,
      }];
    });
  });
}

/** The keys one drawn edge takes through `stretches`, `source` giving the edge it follows in each and `end` what it is of a full trim. */
function keyed(stretches: readonly Stretch[], source: (s: Stretch) => Edge, end: 0 | 1): ClipKey[] {
  const keys: ClipKey[] = [];
  const reach = (t: number, value: number): void => {
    const last = keys[keys.length - 1];
    if (!last || Math.abs((last.value as number) - value) > SAME) keys.push({ t, value });
  };
  for (const stretch of stretches) {
    const { a, b, shift, full } = stretch;
    const edge = source(stretch);
    if (full || a === b) {
      reach(a, full ? end : (edge.keys?.at(-1)?.value as number | undefined ?? edge.rest) + shift);
      if (b > a) keys.push({ t: b, value: end });
      continue;
    }
    const { from, to, easing } = runOf(edge, a, b);
    reach(a, from + shift);
    if (easing === null) {
      for (let k = 1; k < SAMPLES; k++) {
        const t = lerp(a, b, k / SAMPLES);
        keys.push({ t, value: edge.at(t) + shift });
      }
    }
    keys.push({ t: b, value: to + shift, ...(easing ? { easing } : {}) });
  }
  return keys;
}

const asEdge = (keys: ClipKey[]): Edge => {
  const rest = keys[0].value as number;
  return keys.every((k) => k.value === rest) ? edgeOf(rest) : edgeOf(rest, keys);
};

/** `trim`'s edges, the lesser first, as fractions of all it runs over, turned by its offset; one that wraps past the end is cut off there. */
function edgesOf(trim: Trim, ctx: ReadCtx, what: string): [Edge, Edge] {
  const [s, e] = [fractionOf(trim.s), fractionOf(trim.e)];
  const { turn } = trim;
  const times = [...new Set([...(s.keys ?? []), ...(e.keys ?? [])].map((k) => k.t))].sort((a, b) => a - b);
  if (times[0] > 0) times.unshift(0);
  const after = (edge: Edge): number => (edge.keys?.at(-1)?.value as number | undefined) ?? edge.rest;
  const stretches = [...stretchesOf(s, e, turn, times), heldStretch(after(s), after(e), turn, times.at(-1) ?? 0)];
  if (stretches.some((x) => x.straddles)) {
    ctx.warn(`${what}'s trim wraps past the end of its path, which the import does not carry; it is cut off there`);
  }
  const [{ shift }] = stretches;
  const sides = new Set(stretches.map((x) => x.swapped).filter((x) => x !== null));
  if (sides.size < 2 && stretches.every((x) => x.shift === shift && !x.full)) {
    const [lo, hi] = sides.has(true) ? [e, s] : [s, e];
    const turned = ({ rest, keys }: Edge): Edge => edgeOf(rest + shift, keys?.map((k) => ({ ...k, value: (k.value as number) + shift })));
    return [turned(lo), turned(hi)];
  }
  return [
    asEdge(keyed(stretches, (x) => (x.swapped ? e : s), 0)),
    asEdge(keyed(stretches, (x) => (x.swapped ? s : e), 1)),
  ];
}

/**
 * The map from a fraction of all `trim` runs over to one of the shapes at `drawn`, which one leaf draws in the order
 * the trim lays them, with where it bends: at a shape between them that another leaf draws. Null where that leaf draws all of them.
 */
function shareOf({ laid }: Trim, drawn: readonly string[], ctx: ReadCtx, what: string): { map(v: number): number; bends: number[] } | null {
  if (!laid) return null;
  const own = laid.filter((l) => drawn.includes(l.at));
  const total = laid.reduce((sum, l) => sum + l.length, 0);
  const length = own.reduce((sum, l) => sum + l.length, 0);
  if (own.length < drawn.length || !(length > 0) || total - length <= SAME * total) return null;
  if (laid.some((l) => l.moves)) ctx.warn(`${what} is trimmed along shapes in several groups, one of which changes shape; the import gives each its share by their lengths at first`);
  const runs: { from: number; to: number }[] = [];
  for (const { from, length: l } of own) {
    const last = runs[runs.length - 1];
    if (last && from - last.to <= SAME * total) last.to = from + l;
    else runs.push({ from, to: from + l });
  }
  return {
    map: (v) => runs.reduce((sum, { from, to }, n) => sum + clamp(v * total, n === 0 ? -Infinity : from, n === runs.length - 1 ? Infinity : to) - from, 0) / length,
    bends: runs.flatMap(({ from, to }, n) => [...(n > 0 ? [from / total] : []), ...(n < runs.length - 1 ? [to / total] : [])]),
  };
}

const propOf = ({ rest, keys }: Edge): Prop<number> => ({ rest, ...(keys ? { keys: keys.map((k) => ({ t: k.t, value: k.value as number, ease: [k.easing] })) } : {}) });

/** The edges, start then end, that `trims`, outermost first, give the leaf drawing the shapes at `drawn`; null for no trim. */
export function trimEdges(trims: readonly Trim[], drawn: readonly string[], ctx: ReadCtx, what: string): [Prop<number>, Prop<number>] | null {
  const trim = trims[trims.length - 1];
  if (!trim) return null;
  if (trims.length > 1) ctx.warn(`${what} is cut by ${trims.length} trims, which the import does not stack; the innermost cuts it`);
  if (!trim.laid && drawn.length > 1) ctx.warn(`${what} trims each of its shapes on its own, which the import does not carry; they are trimmed as one path`);
  if (trim.turns) ctx.warn(`${what}'s trim offset moves, which the import does not carry; it holds its first value`);
  const edges = edgesOf(trim, ctx, what);
  const share = shareOf(trim, drawn, ctx, what);
  const [start, end] = share ? edges.map(({ rest, keys }) => edgeOf(share.map(rest), keys && keysThrough(keys, share.map, share.bends))) : edges;
  return [propOf(start), propOf(end)];
}
