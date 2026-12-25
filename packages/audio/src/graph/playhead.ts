import { lerp } from '../lerp';

/**
 * Where a buffer source is in its buffer at a context time, given when it
 * started and stopped and the playback rate it followed, ramps included.
 * A start booked ahead keeps the run before it until that start has passed, so
 * a rate write meanwhile moves the offset the start resumes from.
 */
export interface Playhead {
  /** A node starts at `when`, or at `now` if that is later. Returns its offset: where the run before it is at that
   *  time, or 0 for a non-looping buffer that reached its end, whether or not its end was reported. A run before it
   *  still booked to stop later stops at the new start instead, as the source re-stops its node there. */
  start(when: number, now: number): number;
  /** The node stops at `when`, or at `now` if that is later. */
  stop(when: number, now: number): void;
  /** The rate moves linearly from where it is now to `value` over `rampMs`, for every node still sounding or booked.
   *  Returns the offset a start still ahead of `now` resumes from now, or null when no start is ahead. */
  rate(value: number, rampMs: number, now: number): number | null;
  /** Back to the top, as a non-looping buffer that played out. */
  rewind(now: number): void;
}

/** One node's run: its position at `from`, moving only between `from` and `until`, at a rate of `r0` at `t0` ramping
 *  linearly to `r1` at `t1`, then held. */
interface Span {
  pos: number;
  from: number;
  until: number;
  t0: number;
  r0: number;
  t1: number;
  r1: number;
}

const rateAt = (s: Span, t: number): number => {
  if (t >= s.t1) return s.r1;
  return t <= s.t0 ? s.r0 : lerp(s.r0, s.r1, (t - s.t0) / (s.t1 - s.t0));
};

/** The distance `s` covers from its `t0` to `t`. */
const distance = (s: Span, t: number): number =>
  t <= s.t1
    ? ((t - s.t0) * (s.r0 + rateAt(s, t))) / 2
    : ((s.t1 - s.t0) * (s.r0 + s.r1)) / 2 + (t - s.t1) * s.r1;

export function createPlayhead(duration: number, loop: boolean, initialRate: number): Playhead {
  const wrap = (p: number): number =>
    loop ? ((p % duration) + duration) % duration : Math.min(Math.max(p, 0), duration);
  const at = (s: Span, t: number): number => {
    const x = Math.min(Math.max(t, s.from), s.until);
    return x <= s.from ? wrap(s.pos) : wrap(s.pos + distance(s, x) - distance(s, s.from));
  };
  /** Where a start at `t` after `s` resumes. */
  const resume = (s: Span, t: number): number => {
    const p = at(s, t);
    return !loop && p >= duration ? 0 : p;
  };
  const held = (pos: number, from: number, until: number, t: number, rate: number): Span =>
    ({ pos, from, until, t0: t, r0: rate, t1: t, r1: rate });

  let cur = held(0, 0, 0, 0, initialRate);
  /** The run before `cur`, kept while `cur` starts ahead of the clock. */
  let prev: Span | null = null;
  const forget = (now: number): void => {
    if (prev && now >= cur.from) prev = null;
  };

  return {
    start(when, now) {
      forget(now);
      const from = Math.max(when, now);
      if (cur.until > from) cur.until = Math.max(from, cur.from);
      const offset = resume(cur, from);
      prev = from > now ? cur : null;
      cur = held(offset, from, Infinity, now, cur.r1);
      return offset;
    },
    stop(when, now) {
      forget(now);
      cur.until = Math.max(when, now, cur.from);
    },
    rate(value, rampMs, now) {
      forget(now);
      for (const s of prev ? [prev, cur] : [cur]) {
        s.pos = at(s, now);
        s.from = Math.min(Math.max(now, s.from), s.until);
        s.r0 = rateAt(s, now);
        s.t0 = now;
        s.t1 = now + Math.max(0, rampMs) / 1000;
        s.r1 = value;
      }
      if (!prev) return null;
      cur.pos = resume(prev, cur.from);
      return cur.pos;
    },
    rewind(now) {
      prev = null;
      cur = held(0, now, now, now, cur.r1);
    },
  };
}
