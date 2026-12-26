/**
 * Where one SMIL animation's keys go on the clip's clock: a pass laid out once, cut where the animation ends, or
 * repeated pass by pass as `accumulate` needs; other repeats looped as a nested timeline; and an indefinite pass
 * held at its first value.
 */
import { sampleTrack, type ClipKey, type ClipSampledTrack, type ClipTimelineTrack, type ClipTrack, type SampledTrack } from '@weasel-js/animator';
import { splitCubicAt } from '@weasel-js/geom';
import type { Interval } from './smilTime';
import type { SmilValue } from './smilValues';

type Warn = (message: string) => void;

const STEP: ClipKey['easing'] = { steps: 1 };
const holds = (k: ClipKey | undefined): boolean => (k?.easing as { steps?: number } | undefined)?.steps === 1;

/** The most keys an accumulating repeat is laid out as, pass by pass; past it, it repeats without accumulating. */
export const KEY_BUDGET = 10_000;

/** How far a clip's keys run for good, in ms: about thirty years. A key cannot sit at `Infinity`. */
export const FOREVER = 1e12;

/** One pass of an animation, and how it is laid out over its interval. */
export interface Pass {
  /** The pass's keys, from 0 to its interval's `pass`. */
  keys: ClipKey[];
  /** Whether its values interpolate, so a cut pass ends on the value reached there; through `interpolate` where given. */
  lerps: boolean;
  interpolate?: (a: string, b: string, u: number) => string;
  /** Each repeat's values moved by the passes before it, as `accumulate="sum"` adds them. */
  step?: (value: SmilValue, passes: number) => SmilValue;
  /** What it lets go to at its end; null where it holds its last value. */
  rest: SmilValue | null;
  /** When it lets go to `rest`, where that is past its end: it holds its last value until then. Default its end. */
  restAt?: number;
  /** Where it holds its last value with no `rest`, how long its track holds it past its end, so the target is held
   *  rather than given the value; `FOREVER` at most. */
  hold?: number;
  /** For a repeat that never ends and accumulates, what the passes before pass `n` add onto it. */
  stair?: (n: number) => SmilValue;
  /** How its keys keep their speed, as the track's `pace`: a motion's path is paced by stop. */
  pace?: 'stop';
}

export type Bezier = [number, number, number, number];

/** Where easing curve `bezier` is at curve parameter `s`: its time, then its progress. */
export function bezierAt([x1, y1, x2, y2]: Bezier, s: number): [number, number] {
  const at = (a: number, b: number): number => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  return [at(x1, x2), at(y1, y2)];
}

/** The curve parameter at which easing curve `bezier` reaches `v` along `axis`, 0 its time and 1 its progress. */
export function bezierParamAt(bezier: Bezier, axis: 0 | 1, v: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (bezierAt(bezier, mid)[axis] < v) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The part of easing curve `bezier` between curve parameters `s0` and `s1`, as a curve of its own: what eases a
 *  segment cut out of it. Null where the part does not move. */
export function bezierPart([x1, y1, x2, y2]: Bezier, s0: number, s1: number): Bezier | null {
  if (!(s1 > s0)) return null;
  let c = splitCubicAt(0, 0, x1, y1, x2, y2, 1, 1, s1)[0];
  if (s0 > 0) c = splitCubicAt(...c, s0 / s1)[1];
  const w = c[6] - c[0];
  const h = c[7] - c[1];
  if (!(w > 0) || h === 0) return null;
  return [(c[2] - c[0]) / w, (c[3] - c[1]) / h, (c[4] - c[0]) / w, (c[5] - c[1]) / h];
}

/** The part of easing curve `bezier` from 0 to `u` of its time, as a curve of its own: what eases a segment cut at `u`.
 *  Linear where the part does not move. */
export function bezierUpTo(bezier: Bezier, u: number): Bezier | null {
  return u > 0 ? bezierPart(bezier, 0, bezierParamAt(bezier, 0, u)) : null;
}

/** The easing of a key cut at `cut` into the pass `keys`, from the key before it: the part of the next key's curve
 *  up to there, or the step that holds the value across it. */
export function cutEasing(keys: readonly ClipKey[], cut: number): ClipKey['easing'] | undefined {
  const i = keys.findIndex((k) => k.t > cut);
  const next = keys[i];
  const easing = next?.easing as { bezier?: Bezier } | undefined;
  if (i > 0 && holds(next)) return next.easing;
  if (i <= 0 || !easing?.bezier) return undefined;
  const part = bezierUpTo(easing.bezier, (cut - keys[i - 1].t) / (next.t - keys[i - 1].t));
  return part ? { bezier: part } : undefined;
}

/** The easing into the first key of `keys` past `cut`, from a key cut there: the part of its curve from there on, or
 *  to `end` where that comes first. `undefined` where it does not ease by a curve; null where the part does not move. */
export function easingPastCut(keys: readonly ClipKey[], cut: number, end = Infinity): ClipKey['easing'] | null | undefined {
  const i = keys.findIndex((k) => k.t > cut);
  const next = keys[i];
  const easing = next?.easing as { bezier?: Bezier } | undefined;
  if (i <= 0 || !easing?.bezier) return undefined;
  const span = next.t - keys[i - 1].t;
  const from = bezierParamAt(easing.bezier, 0, (cut - keys[i - 1].t) / span);
  const to = end < next.t ? bezierParamAt(easing.bezier, 0, (end - keys[i - 1].t) / span) : 1;
  const part = bezierPart(easing.bezier, from, to);
  return part ? { bezier: part } : null;
}

/** The keys of every pass from `at.begin` to `at.end`, the last cut where the active duration ends, each moved by `p.step`. */
function laidOut(p: Pass, at: Interval, name: string, warn: Warn): ClipKey[] {
  const span = at.end - at.begin;
  const out: ClipKey[] = [];
  for (let start = 0, n = 0; start < span; start += at.pass, n += 1) {
    const cut = span - start;
    const moved = (v: SmilValue): SmilValue => (p.step && n > 0 ? p.step(v, n) : v);
    for (const k of p.keys) if (k.t <= cut) out.push({ ...k, t: at.begin + start + k.t, value: moved(k.value as SmilValue) });
    if (cut < at.pass) {
      const track: SampledTrack<unknown> = {
        kind: 'sampled', keys: p.keys.map((k) => ({ ...k })) as never, ...(p.interpolate ? { interpolate: p.interpolate as never } : {}), ...(p.pace ? { pace: p.pace } : {}),
      };
      if (!p.lerps) warn(`${name} ends partway through a pass of values that step; it holds the last one reached`);
      const into = p.keys.findIndex((k) => k.t > cut);
      if (into > 0 && !holds(p.keys[into]) && (p.keys[into - 1].handles?.out || p.keys[into].handles?.in)) warn(`${name} ends partway along a curve of its path; it reaches the point it stops at along a curve that differs from the path's`);
      const value = moved((p.lerps ? sampleTrack(track, cut) : [...p.keys].reverse().find((k) => k.t <= cut)!.value) as SmilValue);
      const easing = p.lerps ? cutEasing(p.keys, cut) : undefined;
      // Cut across a hold, it stands as the key held does, facing the same way.
      const held = p.lerps && holds(p.keys[into]) ? p.keys[into - 1].handles : undefined;
      out.push({ t: at.begin + span, value, ...(easing ? { easing } : {}), ...(held ? { handles: held } : {}), ...(p.keys[into]?.back ? { back: true } : {}) });
    }
  }
  return out;
}

/** `keys` with a step to `p.rest` where it lets go, or held to `p.hold`. */
function withRest(keys: ClipKey[], at: Interval, p: Pass): ClipKey[] {
  if (!Number.isFinite(at.end)) return keys;
  if (p.rest !== null) return [...keys, { t: p.restAt ?? at.end, value: p.rest, easing: STEP }];
  const hold = Math.min(p.hold ?? at.end, FOREVER);
  return hold > at.end ? [...keys, { t: hold, value: keys[keys.length - 1].value, easing: STEP }] : keys;
}

/** What an accumulating repeat that never ends adds onto `track` pass by pass, `stair(n)` through pass `n`: a track
 *  adding onto it, stepping once a pass for {@link FOREVER}. */
function stairOf(track: Omit<ClipSampledTrack, 'keys'>, stair: (n: number) => SmilValue, at: Interval): ClipSampledTrack {
  const passes = Math.ceil(FOREVER / at.pass);
  return {
    kind: 'sampled', label: track.label, target: track.target, composite: 'add',
    keys: [{ t: at.begin, value: stair(0) }, { t: at.begin + passes * at.pass, value: stair(passes), easing: { steps: passes } }],
  };
}

/** An animation that repeats forever on `at.pass` as a nested timeline track looping one pass, from `at.begin`. */
function looped(track: ClipSampledTrack, at: Interval): ClipTimelineTrack {
  const nested: ClipTimelineTrack = { kind: 'timeline', label: track.label, at: at.begin, loop: true, timeline: { tracks: [track], duration: at.pass } };
  // Its clock stands at its first frame before it begins, where SMIL shows the element's own value.
  if (at.begin > 0) nested.window = [at.begin, null];
  return nested;
}

/**
 * An animation that repeats a whole number of passes and more, without accumulating: a nested timeline track
 * looping one pass for its whole passes from `at.begin`, then a track of the cut last pass and its rest value.
 */
function repeated(track: Omit<ClipSampledTrack, 'keys'>, p: Pass, at: Interval, name: string, warn: Warn): ClipTrack[] {
  // A hair over a whole count, so a span that is whole passes up to rounding has no cut pass of zero length.
  const whole = Math.floor((at.end - at.begin) / at.pass + 1e-9);
  const out = at.begin + whole * at.pass;
  const loop: ClipTimelineTrack = {
    kind: 'timeline', label: track.label, at: at.begin, loop: whole, window: [at.begin, out], timeline: { tracks: [{ ...track, keys: p.keys }], duration: at.pass },
  };
  const cut = laidOut(p, { ...at, begin: out }, name, warn);
  const tail = cut.length > 0 ? cut : [{ t: at.end, value: p.keys[p.keys.length - 1].value }];
  return [loop, { ...track, keys: withRest(tail, at, p) }];
}

/**
 * The tracks one animation makes, `track` with `p` laid out over `at`. An indefinite pass holds its first value
 * from its begin; one repeating for good is {@link looped}, with {@link stairOf} where it accumulates, and one
 * repeating twice or more {@link repeated}; any
 * other, and an accumulating one within {@link KEY_BUDGET}, is laid out as keys.
 */
export function placed(track: Omit<ClipSampledTrack, 'keys'>, p: Pass, at: Interval, name: string, warn: Warn): ClipTrack[] {
  if (!Number.isFinite(at.pass)) return [{ ...track, keys: withRest([{ t: at.begin, value: p.keys[0].value }], at, p) }];
  if (!Number.isFinite(at.end)) {
    const loop = looped({ ...track, keys: p.keys }, at);
    return p.stair ? [loop, stairOf(track, p.stair, at)] : [loop];
  }
  const passes = (at.end - at.begin) / at.pass;
  let { step } = p;
  if (step && Math.ceil(passes) * p.keys.length > KEY_BUDGET) {
    warn(`${name} accumulates over more repeats than the import lays out; each repeat is imported from its first value`);
    step = undefined;
  }
  if (!step && passes >= 2) return repeated(track, { ...p, step }, at, name, warn);
  return [{ ...track, keys: withRest(laidOut({ ...p, step }, at, name, warn), at, p) }];
}
