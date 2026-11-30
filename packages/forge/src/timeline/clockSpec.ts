import type { ClockSpec } from '@weasel-js/clock';
import type { SpanOverride, TimelineSpec } from './types';
import { isFiniteNumber } from '@weasel-js/registry';

const positive = (n: number | undefined): n is number => isFiniteNumber(n) && n > 0;

/** A span's length, in ms: anything not a positive finite number stands as 1 ms, so a timeline can never throw. */
const lengthOf = (duration: number): number => (positive(duration) ? duration : 1);

/** A loop that is neither a boolean nor a positive pass count stands as the default, endless. */
export const loopOf = (loop: unknown): boolean | number =>
  typeof loop === 'boolean' || (typeof loop === 'number' && positive(loop)) ? loop : true;

const startOf = (start: number | undefined): number => (isFiniteNumber(start) ? start : 0);

/** The clock a story's timeline declares. It opens paused at the span's start, and loops unless told not to. */
export function clockSpecOf(spec: TimelineSpec): ClockSpec {
  return {
    duration: lengthOf(spec.duration),
    origin: startOf(spec.start),
    loop: loopOf(spec.loop),
    speed: positive(spec.rate) ? spec.rate : 1,
  };
}

/** The clock override a story's `setSpan` asks for. One with no `start` keeps the clock's origin. */
export function spanOverrideOf(span: SpanOverride): { duration: number; origin?: number } {
  return span.start === undefined
    ? { duration: lengthOf(span.duration) }
    : { duration: lengthOf(span.duration), origin: startOf(span.start) };
}
