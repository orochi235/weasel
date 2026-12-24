/** A track's keys cut to the pass that plays. */
import { resolveKeyEasing, type ClipKey } from '@weasel-js/animator';
import { cutEasing, easingPastCut } from '../smilLayout';
import { lottieTangentsOf } from './easing';
import { piecesInto } from './keysThrough';

/** A value `k` of the way from `a` to `b`, or null where they do not blend. */
type Blend = (a: ClipKey['value'], b: ClipKey['value'], k: number) => ClipKey['value'] | null;

const STEP: ClipKey['easing'] = { steps: 1 };

const eased = ({ t, value }: ClipKey, easing: ClipKey['easing'] | null | undefined): ClipKey => (easing ? { t, value, easing } : { t, value });

/** The span `from`–`to` as spans eased by nothing, a bezier written out, or a hold, the forms a cut can keep part of. */
function cuttable(from: ClipKey, to: ClipKey, blend: Blend): ClipKey[] {
  if (blend(from.value, to.value, 0) === null) return [eased(to, STEP)];
  return piecesInto(from, to, (v) => blend(from.value, to.value, v)!).map((k) => {
    const tangents = lottieTangentsOf(k.easing);
    if ('hold' in tangents) return eased(k, STEP);
    if ('expand' in tangents) return k;
    const { o, i } = tangents;
    return eased(k, o.x === o.y && i.x === i.y ? undefined : { bezier: [o.x, o.y, i.x, i.y] });
  });
}

/** What `keys` show at `t`: the last of several there, or between two, what the later eases to. */
function valueAt(keys: readonly ClipKey[], t: number, blend: Blend): ClipKey['value'] {
  const n = keys.findIndex((k) => k.t > t);
  if (n === 0) return keys[0].value;
  const from = keys[n < 0 ? keys.length - 1 : n - 1];
  if (n < 0 || from.t === t) return from.value;
  const to = keys[n];
  return blend(from.value, to.value, resolveKeyEasing(to.easing)((t - from.t) / (to.t - from.t))) ?? from.value;
}

/**
 * `keys` within 0 to `duration`, with a key where a span crosses either end holding what it shows there, eased along
 * the part of its curve that is left. Empty where the first key comes after `duration`.
 */
export function keysWithin(given: readonly ClipKey[], duration: number, blend: Blend): ClipKey[] {
  if (given[0].t > duration) return [];
  const crosses = (from: ClipKey, to: ClipKey): boolean => [0, duration].some((end) => from.t < end && to.t > end);
  const keys = given.flatMap((k, n) => (n > 0 && crosses(given[n - 1], k) ? cuttable(given[n - 1], k, blend) : [k]));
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
