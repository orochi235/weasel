/**
 * One pass of a CSS animation as clip keys, forward or backward. A keyframe's own value and what the animation shows
 * at its offset differ where the easing out of it jumps at its start: both are keyed there, the value shown last, as
 * a clip shows the last of several keys at one time and holds the first before it.
 */
import { resolveKeyEasing, type ClipKey } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { keysWithin } from '../animate/cutKeys';
import { breakpointsOf, expandedOf, stepsOf, stepValue } from '../animate/easing';
import { JUST_AFTER_MS, turnedOver } from '../smil/dashSwitch';
import { INTERPOLATIONS } from '../smil/interpolations';
import type { SmilValue } from '../smil/smilValues';
import type { Blend, Stop } from './cssKeys';
import { reversedEasing, type CssAnimation, type CssEasing } from './cssTiming';

const STEP: ClipKey['easing'] = { steps: 1 };

/** `u` of the way from `a` to `b`; null where nothing is between them. */
export function blended(a: ClipKey['value'], b: ClipKey['value'], u: number, by: Blend): ClipKey['value'] | null {
  if (!by.lerps) return null;
  if (by.interpolate) return INTERPOLATIONS[by.interpolate](a as SmilValue, b as SmilValue, u);
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, u);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => lerp(x as number, b[i] as number, u));
  return null;
}

/** The keys after one stop up to the next. `starts` is the last of them at the stop's own time, where the easing jumps
 *  there, and `ends` what the easing ends on, where that is not the next stop's value, which is keyed after it. */
interface Segment { keys: ClipKey[]; starts?: ClipKey; ends?: ClipKey }

/** A segment whose value turns over from `from`'s to `to`'s where the progress is one `turned` takes. */
function turning(from: ClipKey, to: ClipKey, turned: (progress: number) => boolean): Segment {
  const keys = turnedOver(from, to, turned);
  const starts = keys.filter((k) => k.t === from.t).at(-1);
  if (turned(resolveKeyEasing(to.easing)(1))) return { keys, starts };
  const ends: ClipKey = { t: to.t, value: from.value, easing: STEP };
  return { keys: [...keys.slice(0, -1), ends, { t: to.t, value: to.value, easing: STEP }], starts, ends };
}

/** A segment that interpolates, its easing split at its start where it jumps there. */
function eased(from: ClipKey, to: ClipKey, by: Blend): Segment {
  const whole: Segment = { keys: [to] };
  const ease = resolveKeyEasing(to.easing);
  if (!to.easing || (ease(0) === 0 && ease(1) === 1)) return whole;
  const at = (v: number): ClipKey['value'] | null => blended(from.value, to.value, v, by);
  if (at(0) === null) return whole;
  const steps = stepsOf(to.easing);
  if (steps) {
    const { steps: n, jump } = steps;
    const starts: ClipKey = { t: from.t, value: n === 1 && jump === 'start' ? to.value : at(stepValue(0, n, jump ?? 'end'))! };
    // Past the first jump, steps that jumped at the start alone have none left at either end.
    const rest: ClipKey['easing'] = jump === 'both' ? { steps: n, jump: 'end' } : n === 1 ? STEP : { steps: n, jump: 'none' };
    return { keys: [starts, { ...to, easing: rest }], starts };
  }
  const keys = expandedOf(to.easing).map(({ t, v }): ClipKey => ({ t: t === 1 ? to.t : lerp(from.t, to.t, t), value: at(v)! }));
  return { keys: [...keys, { t: to.t, value: to.value, easing: STEP }], starts: keys.filter((k) => k.t === from.t).at(-1), ends: keys.at(-1) };
}

function segmentOf(from: ClipKey, to: ClipKey, switches: Stop['switches'], by: Blend): Segment {
  if (from.t === to.t) return { keys: [to] };
  if (switches === 'halfway') return turning(from, to, (p) => p >= 0.5);
  if (switches === 'shown') return turning(from, to, to.value === 0 ? (p) => p >= 1 : (p) => p > 0);
  return eased(from, to, by);
}

/** A forward pass's keys. `edges` are those beside a stop's own value at its time, or before another at one time, and `stepped` those of them a step's
 *  jump at its start puts there. */
interface Forward { keys: ClipKey[]; edges: Set<ClipKey>; stepped: Set<ClipKey> }

function forwardKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, by: Blend): Forward {
  const at = (i: number): ClipKey => ({ t: stops[i].offset * a.duration, value: values[i] });
  const out: Forward = { keys: [at(0)], edges: new Set(), stepped: new Set() };
  for (let i = 1; i < stops.length; i++) {
    const { easing: own, switches } = stops[i - 1];
    const into = own === null ? a.easing : own;
    const { keys, starts, ends } = segmentOf(at(i - 1), { ...at(i), ...(into ? { easing: into } : {}) }, switches, by);
    for (const edge of [starts, ends]) if (edge) out.edges.add(edge);
    keys.forEach((k, n) => { if (keys[n + 1]?.t === k.t) out.edges.add(k); });
    if (starts && stepsOf(into)) out.stepped.add(starts);
    // Only steps hold a keyframe's own value before the animation starts; any other easing is read there too.
    if (i === 1 && starts && !stepsOf(into)) out.keys.pop();
    out.keys.push(...keys.slice(i === 1 && starts && !stepsOf(into) ? keys.indexOf(starts) : 0));
    if (i === stops.length - 1 && ends) out.keys.pop();
  }
  return out;
}

/** Whether a backward segment eased by `easing` has a jump to put off: one within it, a `linear()`'s among them, or a
 *  step's at its start where the run is cut short, which may split the segment there. */
function jumpsLate(easing: ClipKey['easing'], isCut: boolean): boolean {
  if (typeof easing === 'object' && 'linear' in easing && easing.linear !== undefined) {
    return breakpointsOf(easing.linear).some((p, i, all) => p.t > 0 && p.t < 1 && all[i + 1]?.t === p.t);
  }
  const steps = stepsOf(easing);
  return steps !== null && (steps.steps > 1 || (isCut && steps.jump !== undefined && steps.jump !== 'end'));
}

/** `forward`'s keys traveled the other way. What shows at a keyframe's time is what a forward pass shows there, so
 *  the values beside it come just after; but where the run ends, at `cut`, a step's jump has not been reached. Steps
 *  within a segment start just after it does, so each jump comes just after the time a forward pass jumps at. */
function backwardKeys({ keys, edges, stepped }: Forward, duration: number, cut: number): ClipKey[] {
  const out: ClipKey[] = [];
  let late = false;
  for (let i = keys.length - 1; i >= 0; i--) {
    const from = keys[i];
    const next = keys[i + 1];
    const t = duration - from.t;
    const along = next !== undefined && next.t === from.t;
    late = along && (late || edges.has(from) || (edges.has(next) && !(stepped.has(next) && t === cut)));
    const into = next && (late ? STEP : reversedEasing(next.easing as CssEasing | undefined));
    const start = out.at(-1);
    if (start && into && start.t === duration - next.t && jumpsLate(into, cut < duration)) out.push({ t: start.t + JUST_AFTER_MS, value: start.value, easing: STEP });
    out.push({ t: Math.max(late ? Math.min(duration, t + JUST_AFTER_MS) : t, out.at(-1)?.t ?? 0), value: from.value, ...(into ? { easing: into } : {}) });
  }
  return out;
}

/** `keys`, a pass's, up to `cut`, where its run ends. A backward pass's steps jump just after their time, but one the run
 *  ends on has been taken. */
export function cutPass(keys: ClipKey[], cut: number, backward: boolean, by: Blend): ClipKey[] {
  const within = (to: number): ClipKey[] => keysWithin(keys, to, (a, b, u) => blended(a, b, u, by));
  const next = keys.find((k) => k.t >= cut);
  if (!backward || !next || next.t === cut || !stepsOf(next.easing)) return within(cut);
  return within(cut + 2 * JUST_AFTER_MS).map((k) => (k.t > cut ? { ...k, t: cut } : k));
}

/** One pass's keys, 0 to its duration, forward or backward, eased by each stop or else by `a`; `cut` is when a run
 *  that ends in it does. */
export function passKeys(values: SmilValue[], stops: Stop[], a: CssAnimation, backward: boolean, by: Blend, cut: number): ClipKey[] {
  const forward = forwardKeys(values, stops, a, by);
  return backward ? backwardKeys(forward, a.duration, cut) : forward.keys;
}
