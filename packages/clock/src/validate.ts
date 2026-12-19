import { CLOCK_SPEEDS } from './speeds';
import type { ClockSpec } from './types';

export const checkDuration = (duration: number): void => {
  if (!(duration > 0)) throw new RangeError(`a clock's duration is positive, not ${duration}`);
};

export const speedsOf = (spec: ClockSpec): number[] => {
  const speeds = [...(spec.speeds ?? CLOCK_SPEEDS)].sort((a, b) => a - b);
  if (speeds.length === 0 || speeds.some((r) => !(r > 0) || !Number.isFinite(r)))
    throw new RangeError('a clock offers at least one rate, each finite and positive');
  return speeds;
};

export const checkRate = (rate: number, seekable: boolean): void => {
  if (!Number.isFinite(rate)) throw new RangeError(`a clock's rate is finite, not ${rate}`);
  if (rate < 0 && !seekable)
    throw new RangeError('a clock that is not seekable cannot run backward');
};

export const checkRampTime = (over: number): void => {
  if (!Number.isFinite(over)) throw new RangeError(`a clock ramps over a finite time, not ${over}`);
};

export const checkSpeed = (speed: number): void => {
  if (!(speed > 0) || !Number.isFinite(speed))
    throw new RangeError(`a clock's speed is finite and positive, not ${speed}`);
};

export const checkStep = (step: number): void => {
  if (!(step > 0)) throw new RangeError(`a clock runs in steps of a positive number of ms, not ${step}`);
};

export const checkKeep = (keep: number): void => {
  if (!(keep > 0)) throw new RangeError(`a clock keeps a positive span of history, not ${keep}`);
};

export const checkKeepEvery = (every: number): void => {
  if (!(every > 0) || !Number.isFinite(every))
    throw new RangeError(`a clock copies state every finite, positive number of ms, not ${every}`);
};

export const checkOrigin = (origin: number): void => {
  if (!Number.isFinite(origin)) throw new RangeError(`a clock's origin is finite, not ${origin}`);
};

export const checkLoop = (loop: boolean | number): void => {
  if (typeof loop === 'number' && Number.isNaN(loop)) throw new RangeError("a clock's loop is a count of passes, not NaN");
};
