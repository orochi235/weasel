/** A track's keys taken through a map its easings cannot follow. */
import { resolveKeyEasing, type ClipKey } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { easingRange, easingTurns, lottieTangentsOf, stepsPastBudget } from './easing';

/** Told how many steps an easing would expand into where that is past the budget. */
export type WarnExpansion = (steps: number) => void;

/** The samples a span takes where its easing cannot carry the mapped value exactly. */
export const SAMPLES = 24;

const EPS = 1e-9;
/** Halvings that take a time inside one sample to well under a millionth of its span. */
const HALVINGS = 40;

const keyAt = (t: number, value: ClipKey['value'], easing?: ClipKey['easing']): ClipKey => (easing === undefined ? { t, value } : { t, value, easing });

/** The span `from`–`to` as spans that are each straight, one bezier, or a hold, ending on `to`; `valueAt` is the value
 *  a share of the way from one to the other. */
export function piecesInto(from: ClipKey, to: ClipKey, valueAt: (v: number) => ClipKey['value'], warn?: WarnExpansion): ClipKey[] {
  const tangents = lottieTangentsOf(to.easing);
  if (!('expand' in tangents)) return [to];
  const many = stepsPastBudget(to.easing);
  if (many) warn?.(many);
  const pts = tangents.expand;
  const at = (u: number): number => lerp(from.t, to.t, u);
  const last = pts[pts.length - 1];
  const all = [
    keyAt(from.t, valueAt(pts[0].v)),
    ...pts.map((p) => keyAt(at(p.t), valueAt(p.v), p.ease && { bezier: p.ease })),
    keyAt(to.t, valueAt(last.v)),
    keyAt(to.t, to.value),
  ];
  return all.filter((k, n) => {
    const before = all[n - 1] ?? from;
    return k.t !== before.t || k.value !== before.value;
  });
}

/** Where in 0..1 `value` passes any of `breaks`, `value` being sampled at each of `probes`, in order, and bisected
 *  between two that a break lies between. */
export function passesAt(value: (u: number) => number, breaks: readonly number[], probes: readonly number[]): number[] {
  const out: number[] = [];
  for (let n = 0; n + 1 < probes.length; n++) {
    for (const at of breaks) {
      let [a, b] = [probes[n], probes[n + 1]];
      const above = value(a) > at;
      if (value(a) === at || value(b) === at || above === value(b) > at) continue;
      for (let k = 0; k < HALVINGS; k++) {
        const m = (a + b) / 2;
        if (value(m) > at === above) a = m;
        else b = m;
      }
      out.push(b);
    }
  }
  return out;
}

/** The keys into `to` of one span of {@link keysThrough}. */
function spanThrough(from: ClipKey, to: ClipKey, map: (v: number) => number, breaks: readonly number[], warn?: WarnExpansion): ClipKey[] {
  const [a, b] = [from.value as number, to.value as number];
  const whole = keyAt(to.t, map(b), to.easing);
  if (to.t <= from.t) return [whole];
  const ease = resolveKeyEasing(to.easing);
  const value = (u: number): number => lerp(a, b, ease(u));
  // What the easing reaches, from its shape: a peak between samples crosses a break as surely as one on a sample.
  const reached = easingRange(to.easing).map((v) => lerp(a, b, v));
  const [lo, hi] = [Math.min(a, b, ...reached), Math.max(a, b, ...reached)];
  const inside = breaks.filter((v) => v > lo + EPS && v < hi - EPS);
  if (inside.length === 0) return [whole];
  const pieces = piecesInto(from, to, (v) => lerp(a, b, v), warn);
  if (pieces.length > 1) return pieces.flatMap((k, n) => spanThrough(pieces[n - 1] ?? from, k, map, breaks, warn));
  const tangents = lottieTangentsOf(to.easing);
  if ('hold' in tangents) return [whole];
  const straight = 'o' in tangents && tangents.o.x === tangents.o.y && tangents.i.x === tangents.i.y;
  const samples = straight ? [] : Array.from({ length: SAMPLES - 1 }, (_, k) => (k + 1) / SAMPLES);
  const turns = easingTurns(to.easing).map((p) => p.t).filter((t) => t > 0 && t < 1);
  const between = [...new Set([...samples, ...turns])].sort((x, y) => x - y);
  const at = [...between, ...passesAt(value, inside, [0, ...between, 1])].sort((x, y) => x - y);
  return [...at.map((u) => keyAt(lerp(from.t, to.t, u), map(value(u)))), keyAt(to.t, map(b))];
}

/**
 * Number `keys` with each value through `map`, which is linear between `breaks`. A span that stays between
 * two breaks keeps its easing, a straight one is keyed where it passes a break, and any other is sampled,
 * straight between; a jump stays a jump.
 */
export function keysThrough(keys: readonly ClipKey[], map: (v: number) => number, breaks: readonly number[], warn?: WarnExpansion): ClipKey[] {
  return keys.flatMap((k, n) => (n === 0 ? [{ ...k, value: map(k.value as number) }] : spanThrough(keys[n - 1], k, map, breaks, warn)));
}
