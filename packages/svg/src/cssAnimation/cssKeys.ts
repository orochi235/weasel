/**
 * A CSS animation's keyframe stops laid out as clip keys: each pass forward or backward, its
 * iterations, a fractional count cut where it ends, a negative delay cut at 0; and where a finite run
 * repeats, the whole periods a nested timeline loops.
 */
import { sampleTrack, type ClipKey, type SampledTrack } from '@weasel-js/animator';
import { reversedEasing, type CssAnimation, type CssEasing } from './cssTiming';
import { switchedHalfway } from '../smil/dashSwitch';
import type { SmilValue } from '../smil/smilValues';
import { cutEasing, easingPastCut } from '../smil/smilLayout';

/** One stop of a `@keyframes` for one property: offset 0..1, value as written, and the easing out of
 *  it, null for the animation's own. `under` marks a stop that is the element's own value, where the
 *  rule gives none at 0% or 100%, and `switches` one that turns over to the next halfway there. */
export interface Stop { offset: number; raw: string; easing: CssEasing | undefined | null; under?: boolean; switches?: boolean }

const STEP: ClipKey['easing'] = { steps: 1 };

/** One pass's keys, 0 to `duration`, forward or backward, eased by each stop or else by `a`. */
function passKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, backward: boolean): ClipKey[] {
  const eased = stops.map((s, i): ClipKey => {
    const key: ClipKey = { t: s.offset * a.duration, value: values[i] };
    const into = i > 0 ? (stops[i - 1].easing === null ? a.easing : stops[i - 1].easing) : undefined;
    if (into) key.easing = into;
    return key;
  });
  const keys = switchedHalfway(eased, new Set(stops.flatMap((s, i) => (s.switches ? [i] : []))));
  if (!backward) return keys;
  return keys.map((_k, i, all): ClipKey => {
    const from = all[all.length - 1 - i];
    const next = all[all.length - i];
    const key: ClipKey = { t: a.duration - from.t, value: from.value };
    const e = next ? reversedEasing(next.easing as CssEasing | undefined) : undefined;
    if (i > 0 && e) key.easing = e;
    return key;
  });
}

/** The value `keys` show at `t`: the last of several at `t`, or where they lead from `t` on. */
function valueAt(keys: ClipKey[], t: number, lerps: boolean): SmilValue {
  const held = [...keys].reverse().find((k) => k.t <= t) ?? keys[0];
  if (!lerps || held.t === t) return held.value as SmilValue;
  return sampleTrack({ kind: 'sampled', keys: keys.map((k) => ({ ...k })) } as SampledTrack<unknown>, t) as SmilValue;
}

/** `keys` cut to `from`..`to`: what they show at each end sampled there, those between kept, and a segment cut eased
 *  along the part of its curve it keeps. */
function windowed(keys: ClipKey[], from: number, to: number, lerps: boolean): ClipKey[] {
  const out: ClipKey[] = [{ t: from, value: valueAt(keys, from, lerps) }];
  for (const k of keys) {
    if (k.t <= from) continue;
    const first = out.length === 1 && !keys.some((c) => c.t === from);
    const past = first && lerps ? easingPastCut(keys, from, to) : undefined;
    if (k.t >= to) {
      const into = k.t === to ? k : { t: to, value: valueAt(keys, to, lerps), ...(lerps ? withEasing(cutEasing(keys, to)) : k.easing ? { easing: k.easing } : {}) };
      out.push(past === undefined ? into : { ...into, ...withEasing(past) });
      break;
    }
    out.push(past === undefined ? k : { ...k, ...withEasing(past) });
  }
  return out;
}

/** `easing` as a key's field, none where it is linear. */
const withEasing = (easing: ClipKey['easing'] | null | undefined): Pick<ClipKey, 'easing'> => (easing ? { easing } : {});

/** Every pass of `a` laid out from its delay; the last cut where a fractional count ends. A run that starts
 *  before 0, by a negative delay, is cut at 0. `count` overrides how many passes a run forever lays out. */
function laidOut(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean, count?: number): { keys: ClipKey[]; end: number } {
  const passes = Number.isFinite(a.iterations) ? a.iterations : count ?? (a.direction.startsWith('alternate') ? 2 : 1);
  const out: ClipKey[] = [];
  // A run of no passes still lays out the start of its first, where a fill holds it.
  for (let k = 0; k < Math.max(1, Math.ceil(passes)); k++) {
    const backward = a.direction === 'reverse' || (a.direction === 'alternate' && k % 2 === 1) || (a.direction === 'alternate-reverse' && k % 2 === 0);
    const pass = passKeys(values, stops, a, backward);
    const cut = Math.min(1, passes - k) * a.duration;
    const start = a.delay + k * a.duration;
    for (const key of pass) if (key.t <= cut) out.push({ ...key, t: start + key.t, ...(k > 0 && key.t === 0 ? { easing: STEP } : {}) });
    if (cut < a.duration && !pass.some((p) => p.t === cut)) {
      out.push({ t: start + cut, value: valueAt(pass, cut, lerps), ...(lerps ? withEasing(cutEasing(pass, cut)) : {}) });
    }
  }
  const end = Number.isFinite(a.iterations) ? a.delay + passes * a.duration : Infinity;
  return { keys: a.delay < 0 ? windowed(out, 0, Math.max(0, end), lerps) : out, end: Math.max(0, end) };
}

/** `a` with a negative delay folded into its first period, for a run forever. */
function foldedDelay(a: CssAnimation, period: number): CssAnimation {
  return a.delay < 0 && !Number.isFinite(a.iterations) ? { ...a, delay: -(-a.delay % period) } : a;
}

export const periodOf = (a: CssAnimation): number => (a.direction.startsWith('alternate') ? 2 * a.duration : a.duration);

/** The keys of a run forever: one period from its delay, or, where the delay is negative, the period from 0. */
function loopedKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean): { keys: ClipKey[]; end: number } {
  const period = periodOf(a);
  const folded = foldedDelay(a, period);
  if (folded.delay >= 0) return laidOut(values, stops, folded, lerps);
  const twice = laidOut(values, stops, folded, lerps, 2 * Math.round(period / a.duration));
  return { keys: windowed(twice.keys, 0, period, lerps), end: Infinity };
}

/** `stops`' keys as `a` lays them out: one period of a run forever, else every pass. */
export function keysOf(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean): { keys: ClipKey[]; end: number } {
  return Number.isFinite(a.iterations) ? laidOut(values, stops, a, lerps) : loopedKeys(values, stops, a, lerps);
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
export function periodKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean): ClipKey[] {
  return laidOut(values, stops, { ...a, delay: 0, iterations: periodOf(a) / a.duration }, lerps).keys;
}

/** What `a` shows as its first pass starts. */
export const firstValue = (values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean): SmilValue =>
  laidOut(values, stops, { ...a, delay: 0, duration: 1, iterations: 0 }, lerps).keys[0].value as SmilValue;

/** What `a` shows once its passes end, whatever its duration, 0 included. */
export function endValue(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean): SmilValue {
  // Endless passes of no length end as a forward one does, or as a backward one where every pass runs backward.
  const timing = Number.isFinite(a.iterations)
    ? { iterations: a.iterations > 4 ? 2 + (a.iterations % 2) : a.iterations }
    : { iterations: 1, direction: a.direction === 'reverse' ? 'reverse' as const : 'normal' as const };
  return laidOut(values, stops, { ...a, ...timing, delay: 0, duration: 1 }, lerps).keys.at(-1)!.value as SmilValue;
}

/** What `a` shows at 0, partway in by its delay, which is not positive. */
export function valueAtZero(values: SmilValue[], stops: Stop[], a: CssAnimation, lerps: boolean): SmilValue {
  const period = periodOf(a);
  const past = Math.floor(-a.delay / period);
  const near = { ...a, delay: a.delay + past * period, iterations: Math.min(4, a.iterations - (past * period) / a.duration) };
  return valueAt(laidOut(values, stops, near, lerps).keys, 0, lerps);
}
