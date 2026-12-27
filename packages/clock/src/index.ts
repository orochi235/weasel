/**
 * @weasel-js/clock — a clock for a run of time. No React and no DOM; the frame
 * loop that drives a registry's clocks is behind `@weasel-js/clock/react`.
 *
 * @packageDocumentation
 */
export { clockPosition, createClock, declaredSpeed } from './clock';
export { historyKept } from './history';
export {
  type HeldPosition,
  holdAt,
  holdPosition,
  type PlacedPosition,
  type PlayheadHold,
  positionOn,
  seekInPass,
  shownInPass,
} from './hold';
export { CLOCK_SPEEDS } from './speeds';
export { holdEndOf, nextReading, readingAt, type Reading, type ReadingOptions } from './reading';
export { type ClockEntry, type ClockRegistry, type ClockTarget, createClockRegistry } from './registry';
export type {
  Clock,
  ClockedMix,
  ClockHandle,
  ClockPosition,
  ClockSpec,
  RunToOptions,
} from './types';
