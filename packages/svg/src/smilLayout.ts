/**
 * Where one SMIL animation's keys go on the clip's clock: a pass laid out once, cut where the animation ends, or
 * repeated pass by pass as `accumulate` needs; repeats for good looped as a nested timeline; and an indefinite
 * pass held at its first value.
 */
import { sampleTrack, type ClipKey, type ClipSampledTrack, type ClipTimelineTrack, type ClipTrack, type SampledTrack } from '@weasel-js/animator';
import type { Interval } from './smilTime';
import type { SmilValue } from './smilValues';

type Warn = (message: string) => void;

const STEP: ClipKey['easing'] = { steps: 1 };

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
      const track: SampledTrack<unknown> = { kind: 'sampled', keys: p.keys.map((k) => ({ ...k })) as never, ...(p.interpolate ? { interpolate: p.interpolate as never } : {}) };
      if (!p.lerps) warn(`${name} ends partway through a pass of values that step; it holds the last one reached`);
      out.push({ t: at.begin + span, value: moved((p.lerps ? sampleTrack(track, cut) : [...p.keys].reverse().find((k) => k.t <= cut)!.value) as SmilValue) });
    }
  }
  return out;
}

/** `keys` with a step to `rest` at `at.end`, where it lets go there. */
function withRest(keys: ClipKey[], at: Interval, rest: SmilValue | null): ClipKey[] {
  return rest === null || !Number.isFinite(at.end) ? keys : [...keys, { t: at.end, value: rest, easing: STEP }];
}

/** An animation that repeats forever on `at.pass` as a nested timeline track looping one pass, from `at.begin`. */
function looped(track: ClipSampledTrack, at: Interval): ClipTimelineTrack {
  const nested: ClipTimelineTrack = { kind: 'timeline', label: track.label, at: at.begin, loop: true, timeline: { tracks: [track], duration: at.pass } };
  // Its clock stands at its first frame before it begins, where SMIL shows the element's own value.
  if (at.begin > 0) nested.window = [at.begin, null];
  return nested;
}

/**
 * The tracks one animation makes, `track` with `p` laid out over `at`. An indefinite pass holds its first value
 * from its begin; one repeating for good is {@link looped}; any other is laid out as keys.
 */
export function placed(track: Omit<ClipSampledTrack, 'keys'>, p: Pass, at: Interval, name: string, warn: Warn): ClipTrack[] {
  if (!Number.isFinite(at.pass)) return [{ ...track, keys: withRest([{ t: at.begin, value: p.keys[0].value }], at, p.rest) }];
  if (!Number.isFinite(at.end)) return [looped({ ...track, keys: p.keys }, at)];
  return [{ ...track, keys: withRest(laidOut(p, at, name, warn), at, p.rest) }];
}
