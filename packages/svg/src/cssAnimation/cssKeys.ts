/**
 * A CSS animation's keyframe stops laid out as clip keys: each pass forward or backward, its
 * iterations, a fractional count cut where it ends, a negative delay cut at 0; and where a finite run
 * repeats, the whole periods a nested timeline loops.
 */
import { sampleTrack, type ClipKey, type SampledTrack } from '@weasel-js/animator';
import { keysWithin } from '../animate/cutKeys';
import { INTERPOLATIONS, type InterpolationName } from '../smil/interpolations';
import type { SmilValue } from '../smil/smilValues';
import { blended, cutPass, passKeys } from './cssPass';
import type { CssAnimation, CssComposition, CssEasing } from './cssTiming';

/** One stop of a `@keyframes` for one property: offset 0..1, value as written, and the easing out of
 *  it, null for the animation's own. `under` marks a stop that is the element's own value, where the
 *  rule gives none at 0% or 100%, and `switches` one that turns over to the next: halfway there, or, between `none` and a `display` that shows,
 *  showing wherever it is anywhere between the two. `composition` is how it composites onto the value beneath, where the
 *  keyframe says, null for the animation's own. */
export interface Stop { offset: number; raw: string; easing: CssEasing | undefined | null; composition?: CssComposition | null; under?: boolean; switches?: 'halfway' | 'shown' }

/** Whether a property's values interpolate between keys, and through what where not number by number. */
export interface Blend { lerps: boolean; interpolate?: InterpolationName }

const STEP: ClipKey['easing'] = { steps: 1 };

/** The value `keys` show at `t`: the last of several at `t`, or where they lead from `t` on. */
function valueAt(keys: ClipKey[], t: number, by: Blend): SmilValue {
  const held = [...keys].reverse().find((k) => k.t <= t) ?? keys[0];
  if (!by.lerps || held.t === t) return held.value as SmilValue;
  const { interpolate } = by;
  return sampleTrack({ kind: 'sampled', keys: keys.map((k) => ({ ...k })), ...(interpolate ? { interpolate: INTERPOLATIONS[interpolate] } : {}) } as SampledTrack<unknown>, t) as SmilValue;
}

/** `keys` cut to 0..`to`, each segment cut keeping the part of its easing inside. */
const windowed = (keys: ClipKey[], to: number, by: Blend): ClipKey[] => keysWithin(keys, to, (a, b, u) => blended(a, b, u, by));

/** Every pass of `a` laid out from its delay; the last cut where a fractional count ends. A run that starts
 *  before 0, by a negative delay, is cut at 0. `count` overrides how many passes a run forever lays out. */
function laidOut(values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend, count?: number): { keys: ClipKey[]; end: number } {
  const passes = Number.isFinite(a.iterations) ? a.iterations : count ?? (a.direction.startsWith('alternate') ? 2 : 1);
  const out: ClipKey[] = [];
  // A run of no passes still lays out the start of its first, where a fill holds it.
  for (let k = 0; k < Math.max(1, Math.ceil(passes)); k++) {
    const backward = a.direction === 'reverse' || (a.direction === 'alternate' && k % 2 === 1) || (a.direction === 'alternate-reverse' && k % 2 === 0);
    const cut = Math.min(1, passes - k) * a.duration;
    const pass = passKeys(values, stops, a, backward, by, cut);
    const start = a.delay + k * a.duration;
    for (const key of cut < a.duration ? cutPass(pass, cut, backward, by) : pass) out.push({ ...key, t: start + key.t, ...(k > 0 && key.t === 0 ? { easing: STEP } : {}) });
  }
  const end = Number.isFinite(a.iterations) ? a.delay + passes * a.duration : Infinity;
  return { keys: a.delay < 0 ? windowed(out, Math.max(0, end), by) : out, end: Math.max(0, end) };
}

export const periodOf = (a: CssAnimation): number => (a.direction.startsWith('alternate') ? 2 * a.duration : a.duration);

/** `a` with the whole periods its negative delay puts before 0 left out, but for the last of a finite run, so what
 *  has gone by costs nothing to lay out. */
export function fromLastPeriod(a: CssAnimation): CssAnimation {
  const period = periodOf(a);
  const passes = period / a.duration;
  const past = Math.min(Math.floor(-a.delay / period), Math.ceil(a.iterations / passes) - 1);
  return past > 0 ? { ...a, delay: a.delay + past * period, iterations: a.iterations - past * passes } : a;
}

/** The keys of a run forever: one period from its delay, or, where the delay is negative, the period from 0. */
function loopedKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend): { keys: ClipKey[]; end: number } {
  const period = periodOf(a);
  const folded = fromLastPeriod(a);
  if (folded.delay >= 0) return laidOut(values, stops, folded, by);
  const twice = laidOut(values, stops, folded, by, 2 * Math.round(period / a.duration));
  return { keys: windowed(twice.keys, period, by), end: Infinity };
}

/** `stops`' keys as `a` lays them out: one period of a run forever, else every pass. */
export function keysOf(values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend): { keys: ClipKey[]; end: number } {
  return Number.isFinite(a.iterations) ? laidOut(values, stops, a, by) : loopedKeys(values, stops, a, by);
}

/** Where a finite run of `a` loops: `loops` whole periods from `at` in a nested timeline, the rest of the run, its
 *  last whole period and any part one after it, laid out as `tail` from where they end. Undefined for a run of fewer
 *  than three periods, which is laid out whole. */
export interface Repeats { at: number; loops: number; tail: CssAnimation }

export function repeatsOf(a: CssAnimation): Repeats | undefined {
  if (!Number.isFinite(a.iterations)) return undefined;
  const period = periodOf(a);
  const passes = period / a.duration;
  // A hair over a whole count, so a run that is whole periods up to rounding loops all of them but its last.
  const loops = Math.floor(a.iterations / passes + 1e-9) - 1;
  const out = a.delay + loops * period;
  if (loops < 2 || !(out > 0)) return undefined;
  return { at: a.delay, loops, tail: { ...a, delay: out, iterations: a.iterations - loops * passes } };
}

/** One period of `a`'s passes from 0: what a nested timeline loops. */
export function periodKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend): ClipKey[] {
  return laidOut(values, stops, { ...a, delay: 0, iterations: periodOf(a) / a.duration }, by).keys;
}

/** What `a` shows as its first pass starts. */
export const firstValue = (values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend): SmilValue =>
  laidOut(values, stops, { ...a, delay: 0, duration: 1, iterations: 0 }, by).keys[0].value as SmilValue;

/** What `a` shows once its passes end, whatever its duration, 0 included. */
export function endValue(values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend): SmilValue {
  // Endless passes of no length end as a forward one does, or as a backward one where every pass runs backward.
  const timing = Number.isFinite(a.iterations)
    ? { iterations: a.iterations > 4 ? 2 + (a.iterations % 2) : a.iterations }
    : { iterations: 1, direction: a.direction === 'reverse' ? 'reverse' as const : 'normal' as const };
  return laidOut(values, stops, { ...a, ...timing, delay: 0, duration: 1 }, by).keys.at(-1)!.value as SmilValue;
}

/** What `a` shows at 0, partway in by its delay, which is not positive. */
export function valueAtZero(values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend): SmilValue {
  const near = fromLastPeriod(a);
  return valueAt(laidOut(values, stops, { ...near, iterations: Math.min(4, near.iterations) }, by).keys, 0, by);
}
