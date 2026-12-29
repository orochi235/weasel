/** A track's keys cut to the pass that plays. */
import { resolveKeyEasing, type ClipKey } from '@weasel-js/animator';
import { cubicAxisExtremaTs, cubicEvalAt, lerp } from '@weasel-js/geom';
import { turnedOver } from '../smil/dashSwitch';
import { bezierPart, cutEasing, easingPastCut } from '../smil/smilLayout';
import { isHold, lottieTangentsOf, stepsOf, stepValue, type Steps } from './easing';
import { piecesInto } from './keysThrough';

/** A value `k` of the way from `a` to `b`, or null where they do not blend. */
type Blend = (a: ClipKey['value'], b: ClipKey['value'], k: number) => ClipKey['value'] | null;

const STEP: ClipKey['easing'] = { steps: 1 };

const eased = ({ t, value }: ClipKey, easing: ClipKey['easing'] | null | undefined): ClipKey => (easing ? { t, value, easing } : { t, value });

/**
 * The span `from`–`to`, eased by `steps`, as runs of whole steps and the single steps each of `cuts` falls in, each run
 * one key eased by its steps: so a cut keeps what it plays of them without a key per step, of which an imported endless
 * repeat has a billion.
 */
function compactSteps(from: ClipKey, to: ClipKey, { steps: n, jump = 'end' }: Steps, cuts: readonly number[], blend: Blend): ClipKey[] {
  const time = (i: number): number => lerp(from.t, to.t, i / n);
  const at = (v: number): ClipKey['value'] => blend(from.value, to.value, v)!;
  const within = cuts.filter((c) => c > from.t && c < to.t).flatMap((c) => {
    const k = Math.floor(((c - from.t) / (to.t - from.t)) * n);
    return [k, k + 1];
  });
  const bounds = [...new Set([0, ...within.filter((i) => i > 0 && i < n), n])].sort((a, b) => a - b);
  // Steps that jump at their start do so at `from`.
  const out: ClipKey[] = stepValue(0, n, jump) === 0 ? [] : [{ t: from.t, value: at(stepValue(0, n, jump)) }];
  for (let j = 1; j < bounds.length; j++) {
    const [i, k] = [bounds[j - 1], bounds[j]];
    // The value from boundary `k` on, were the steps to go on: what a run of them eases to, by steps that jump at their end.
    const next = k === n && k - i === 1 ? 1 : stepValue(k, n, jump);
    out.push({ t: time(k), value: k === n && next === 1 ? to.value : at(next), easing: k - i === 1 ? STEP : { steps: k - i } });
    if (k === n && next !== 1) out.push({ t: to.t, value: to.value });
  }
  return out;
}

/** The span `from`–`to` as spans eased by nothing, a bezier written out, a hold, or runs of steps, the forms a cut at
 *  `cuts` can keep part of. */
function cuttable(from: ClipKey, to: ClipKey, cuts: readonly number[], blend: Blend): ClipKey[] {
  if (isHold(to.easing)) return [to];
  if (blend(from.value, to.value, 0) === null) {
    return from.value === to.value ? [eased(to, STEP)] : turnedOver(from, to, (u) => u >= 0.5);
  }
  const steps = stepsOf(to.easing);
  if (steps) return compactSteps(from, to, steps, cuts, blend);
  const pieces = piecesInto(from, to, (v) => blend(from.value, to.value, v)!);
  return pieces.map((k, n) => {
    const before = pieces[n - 1] ?? from;
    const tangents = lottieTangentsOf(k.easing);
    if ('hold' in tangents) return [eased(k, STEP)];
    if ('expand' in tangents) return [k];
    const { o, i } = tangents;
    return o.x === o.y && i.x === i.y ? [eased(k, undefined)] : oneWayParts(before, k, [o.x, o.y, i.x, i.y], blend);
  }).flat();
}

/**
 * `to`, eased from `from` by `bezier`, as keys at each turn of its value, each eased by its part of the curve: so each
 * moves one way, and a cut through one keeps what the curve reached before it, which its two ends do not say.
 */
function oneWayParts(from: ClipKey, to: ClipKey, bezier: [number, number, number, number], blend: Blend): ClipKey[] {
  const [x1, y1, x2, y2] = bezier;
  const at = [0, ...cubicAxisExtremaTs(0, y1, y2, 1).sort((a, b) => a - b), 1];
  return at.slice(1).map((s, n) => {
    const part = bezierPart(bezier, at[n], s);
    if (n === at.length - 2) return eased(to, part && { bezier: part });
    const [x, y] = cubicEvalAt(0, 0, x1, y1, x2, y2, 1, 1, s);
    return eased({ t: lerp(from.t, to.t, x), value: blend(from.value, to.value, y)! }, part && { bezier: part });
  });
}

/** What `keys` show at `t`: the last of several there, or between two, what the later eases to. */
function valueAt(keys: readonly ClipKey[], t: number, blend: Blend): ClipKey['value'] {
  const n = keys.findIndex((k) => k.t > t);
  if (n === 0) return keys[0].value;
  const from = keys[n < 0 ? keys.length - 1 : n - 1];
  if (n < 0 || from.t === t) return from.value;
  const to = keys[n];
  if (from.value === to.value) return from.value;
  return blend(from.value, to.value, resolveKeyEasing(to.easing)((t - from.t) / (to.t - from.t))) ?? from.value;
}

/**
 * `keys` within 0 to `duration`, with a key where a span crosses either end holding what it shows there, eased along
 * the part of its curve that is left. Empty where the first key comes after `duration`.
 */
export function keysWithin(given: readonly ClipKey[], duration: number, blend: Blend): ClipKey[] {
  if (given[0].t > duration) return [];
  const crosses = (from: ClipKey, to: ClipKey): boolean => [0, duration].some((end) => from.t < end && to.t > end);
  const keys = given.flatMap((k, n) => (n > 0 && crosses(given[n - 1], k) ? cuttable(given[n - 1], k, [0, duration], blend) : [k]));
  const inside = keys.filter((k) => k.t >= 0 && k.t <= duration);
  const last = keys[keys.length - 1];
  if (last.t > duration && inside.at(-1)?.t !== duration) {
    inside.push(eased({ t: duration, value: valueAt(keys, duration, blend) }, cutEasing(keys, duration)));
  }
  if (keys[0].t >= 0 || inside[0]?.t === 0) return inside;
  const past = easingPastCut(keys, 0, duration);
  const [next, ...others] = inside;
  const start = { t: 0, value: valueAt(keys, 0, blend) };
  return next ? [start, past === undefined ? next : eased(next, past), ...others] : [start];
}
