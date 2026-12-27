import { clamp01, lerp } from '@weasel-js/geom';

/**
 * A parameter's domain, apart from how it is walked. A scrubber reads it
 * continuously, one value at a time (`at`); a stepped sequence reads every
 * step at once (`walk`). Time is one domain among others (`framesSweep`).
 */
export interface Sweep<V> {
  /** The value `u` of the way along, 0 to 1, clamped: a scrubber's reading. A
   *  domain of discrete steps answers its nearest step. Throws a `RangeError` for `NaN`. */
  at(u: number): V;
  /** Every step in order: a sequence's reading. May never end; `stepsOf` caps it. */
  walk(): Iterable<V>;
  /** How a value reads in a caption or a readout. */
  label(value: V): string;
  /** A step's identity, apart from how it reads: what a sequence keys the step's cell by, so the cell keeps its
   *  state while steps before it come and go. Unset, a primitive step is keyed by its value and an object step by its
   *  label, so object steps that share a label need it to keep their state apart. */
  key?(value: V): string;
}

/** How many steps `stepsOf` takes from a sweep that has not ended by then. */
export const SWEEP_CAP = 256;

/** The first `cap` steps of `sweep`, and whether it had more. `cap` is a whole number, 0 or more. */
export function stepsOf<V>(sweep: Sweep<V>, cap = SWEEP_CAP): { steps: V[]; capped: boolean } {
  if (!(Number.isInteger(cap) && cap >= 0)) throw new RangeError(`a cap is a whole number of steps, not ${cap}`);
  const steps: V[] = [];
  for (const value of sweep.walk()) {
    if (steps.length === cap) return { steps, capped: true };
    steps.push(value);
  }
  return { steps, capped: false };
}

/** `n` to twelve digits, as a label shows it. */
const shown = (n: number): number => +n.toPrecision(12);

/** Sums of a float step drift (0.1 * 3 is 0.30000000000000004): `n` to twelve digits where that is within such
 *  drift of it, measured against `scale`, the largest operand `n` was summed from; otherwise `n`, whose digits
 *  past the twelfth are its own. */
const tidy = (n: number, scale = 0): number => {
  const t = shown(n);
  return Math.abs(t - n) <= 2 * Number.EPSILON * Math.max(Math.abs(n), Math.abs(scale)) ? t : n;
};

const plain = (n: number): string => String(shown(n));

/** How many whole `step`s fit in `span` (both above 0), and whether the last of them lands on `span`'s end. The
 *  quotient is tidied at `scale`, the largest operand `span` was worked out from, so the rounding of the subtraction
 *  or product that gave `span` neither drops a step that lands on the end nor makes one land that falls short. */
function wholeSteps(span: number, step: number, scale: number): { last: number; lands: boolean } {
  const q = tidy(span / step, scale / step);
  const last = Math.floor(q);
  // A span too small beside the step for the quotient to hold underflows to 0, which lands on no end but its own.
  return { last, lands: Number.isFinite(q) && q === last && (last > 0 || span === 0) };
}

const fraction = (u: number): number => {
  if (Number.isNaN(u)) throw new RangeError('a sweep is read at a fraction of the way along, not NaN');
  return clamp01(u);
};

/** What {@link rangeSweep} walks: its ends, and either a `step` or a `count`. */
export type RangeSpec = {
  from: number;
  /** May be `Infinity`, for a walk that only `sweepUntil` or a cap ends. */
  to: number;
  label?: (value: number) => string;
} & ({ step: number; count?: never } | { count: number; step?: never });

/**
 * Numbers from `from` to `to`, either `step` apart (the last step at or before
 * `to`) or `count` of them evenly spaced, both ends included. With `step`, `at`
 * snaps to a step; with `count` it is continuous, as the steps are only samples.
 */
export function rangeSweep(spec: RangeSpec): Sweep<number> {
  const { from, to } = spec;
  if (!Number.isFinite(from) || Number.isNaN(to)) throw new RangeError(`a range runs from a finite number to a number, not ${from} to ${to}`);
  const span = to - from;
  if (spec.step !== undefined) {
    const step = spec.step;
    if (!(step > 0)) throw new RangeError(`a range's step is above 0, not ${step}`);
    const scale = Math.max(Math.abs(from), Math.abs(to));
    // Finite ends far enough apart overflow `span`; halving both sides keeps the sums finite.
    const { last, lands } = !Number.isFinite(to) ? { last: Infinity, lands: false }
      : Number.isFinite(span) ? wholeSteps(Math.abs(span), step, scale)
      : wholeSteps(Math.abs(to / 2 - from / 2), step / 2, scale / 2);
    const dir = span < 0 ? -1 : 1;
    const nth = (i: number): number => {
      if (i === 0) return from;
      // A step that lands on the end is the end itself.
      if (i === last && lands) return to;
      const v = from + dir * step * i;
      return Number.isFinite(v) ? tidy(v, Math.max(Math.abs(from), step * i)) : 2 * (from / 2 + dir * (step / 2) * i);
    };
    return {
      at: (u) => {
        if (!Number.isFinite(last)) throw new RangeError('an endless range has no point a fraction of the way along');
        return nth(Math.round(fraction(u) * last));
      },
      *walk() {
        for (let i = 0; i <= last; i++) yield nth(i);
      },
      label: spec.label ?? plain,
    };
  }
  const count = spec.count;
  if (!(Number.isInteger(count) && count > 0)) throw new RangeError(`a range's count is a whole number above 0, not ${count}`);
  if (!Number.isFinite(to)) throw new RangeError('a range given a count needs a finite end');
  const scale = Math.max(Math.abs(from), Math.abs(to));
  const [lo, hi] = from <= to ? [from, to] : [to, from];
  const along = (u: number): number => (u <= 0 ? from : u >= 1 ? to : Math.min(hi, Math.max(lo, tidy(lerp(from, to, u), scale))));
  return {
    at: (u) => along(fraction(u)),
    *walk() {
      if (count === 1) yield from;
      else for (let i = 0; i < count; i++) yield i === 0 ? from : i === count - 1 ? to : Number.isFinite(span) ? tidy(from + (span * i) / (count - 1), scale) : along(i / (count - 1));
    },
    label: spec.label ?? plain,
  };
}

/** The values of a list, in its order; `at` snaps to the nearest. `key` names each step's identity (see
 *  {@link Sweep.key}): give it where object steps can share a label. */
export function valuesSweep<V>(list: readonly V[], label: (value: V) => string = String, key?: (value: V) => string): Sweep<V> {
  if (list.length === 0) throw new RangeError('a sweep over values needs at least one');
  return {
    at: (u) => list[Math.round(fraction(u) * (list.length - 1))]!,
    walk: () => list,
    label,
    ...(key ? { key } : {}),
  };
}

/** What `framesSweep` reads of a clock's declaration; a `ClockSpec` is one. */
export interface FrameSpan {
  /** ms per pass; omitted, the run never ends. */
  duration?: number;
  /** Passes: `true` endless, `false` one, `n` that many, read as a clock reads it: below 1 is one pass, and a
   *  fraction above it ends partway through the last. */
  loop?: boolean | number;
  /** The time elapsed 0 is shown as, for the labels. */
  origin?: number;
}

/** How {@link framesSweep} walks a clock's run. */
export interface FrameOptions {
  /** ms between frames. */
  every: number;
  /** `'first'`, the default, walks one pass; `'all'` walks the whole run, which
   *  for an endless loop never ends. */
  passes?: 'first' | 'all';
  /** The elapsed ms the walk starts from, leaving out the frames before it: those from it on stay where they are,
   *  `every` apart from 0. It costs no more however late it is. Default 0. */
  from?: number;
  label?: (elapsed: number) => string;
}

const ms = (t: number): string => `${shown(t)} ms`;

/**
 * The frames of a clock's run, as elapsed ms, `every` apart from 0. A run that
 * ends shows its last frame; a pass that loops back stops short of its end,
 * which is the next pass's start, and a frame that lands on a pass's line is that
 * line as a clock places it, the pass times `duration`. `at` is continuous over the span walked.
 */
export function framesSweep(span: FrameSpan, options: FrameOptions): Sweep<number> {
  const { every, from = 0 } = options;
  if (!(every > 0)) throw new RangeError(`frames are a time above 0 apart, not ${every}`);
  if (!(Number.isFinite(from) && from >= 0)) throw new RangeError(`frames are walked from a time of 0 ms or later, not ${from}`);
  const duration = span.duration ?? Infinity;
  if (!(duration >= 0)) throw new RangeError(`a run lasts 0 ms or more, not ${duration}`);
  const loop = span.loop ?? false;
  if (Number.isNaN(loop)) throw new RangeError('a run loops a number of times, not NaN');
  const passes = loop === true ? Infinity : loop === false ? 1 : Math.max(1, loop);
  const walked = options.passes === 'all' ? passes : 1;
  // No length times no end is no length, where the product is NaN.
  const end = duration === 0 ? 0 : duration * walked;
  // The end is a frame only where nothing follows it: the run's end, not a pass's.
  const ends = walked === passes && Number.isFinite(passes) && Number.isFinite(end);
  const origin = span.origin ?? 0;
  const label = options.label ?? ((t: number) => ms(origin + t));
  const nth = (i: number): number => {
    const t = every * i;
    const line = Number.isFinite(duration) ? wholeSteps(t, duration, t) : null;
    return line?.lands ? line.last * duration : tidy(t);
  };
  return {
    at: (u) => {
      if (!Number.isFinite(end)) throw new RangeError('an endless run has no point a fraction of the way along');
      const along = fraction(u);
      if (from === 0) return end * along;
      return along === 1 ? end : Math.min(end, lerp(from, end, along));
    },
    *walk() {
      // A frame that lands on the end is the end itself, which only a run that ends shows, after the frames before it.
      const { last, lands } = wholeSteps(end, every, end);
      const before = lands ? last : last + 1;
      // One before the quotient's, which can round past the first frame wanted.
      for (let i = Math.max(0, Math.floor(from / every) - 1); i < before; i++) {
        const t = nth(i);
        if (t >= end) break;
        if (t >= from) yield t;
      }
      if (ends && end >= from) yield end;
    },
    label,
  };
}

/** `sweep` walked only as far as the step before the first one `done` accepts:
 *  "every frame until it repeats". `at` is the inner sweep's. */
export function sweepUntil<V>(sweep: Sweep<V>, done: (value: V, index: number) => boolean): Sweep<V> {
  return {
    // Called on `sweep`, as a class's methods read their own fields.
    at: (u) => sweep.at(u),
    *walk() {
      let i = 0;
      for (const value of sweep.walk()) {
        if (done(value, i++)) return;
        yield value;
      }
    },
    label: (value) => sweep.label(value),
    ...(sweep.key ? { key: (value: V) => sweep.key!(value) } : {}),
  };
}
