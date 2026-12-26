/**
 * Every gain write in the package goes through here.
 *
 * Two traps, both silent: a bare `param.value = x` sits *behind* any scheduled
 * ramp, which keeps running and wins; and a ramp with no anchor interpolates
 * from the previous scheduled endpoint rather than from the value the param
 * holds now, so a second ramp jumps before it moves.
 *
 * A step sets `.value` as well: `setValueAtTime` alone moves `.value` only at the
 * next render, so a ramp written later in the same task would anchor at the old value.
 *
 * `now` is the context time the write is anchored at, `ctx.currentTime` by default. Writes that
 * must move together (the two sides of a crossfade) pass one reading of the clock: read apart,
 * the clock can cross a render quantum between them and one ramp lead the other by 128 frames.
 */
export function writeParam(
  ctx: BaseAudioContext,
  param: AudioParam,
  value: number,
  rampMs?: number,
  now: number = ctx.currentTime,
): void {
  // Before the cancel: an AudioParam refuses either, and would throw with the ramp in flight gone.
  checkParam(value, rampMs);
  // Read before the cancel: with a ramp's endpoint gone, `.value` can fall back to the anchor
  // before it, and the new ramp would step back there.
  const held = param.value;
  param.cancelScheduledValues(now);
  if (rampMs && rampMs > 0) {
    param.setValueAtTime(held, now);
    param.linearRampToValueAtTime(value, now + rampMs / 1000);
  } else {
    param.value = value;
    param.setValueAtTime(value, now);
  }
}

/** The largest finite float32. */
export const FLOAT32_MAX = 3.4028234663852886e38;

/** Whether an AudioParam, whose values are float32, takes `value`: past ±2^128 it rounds to an
 *  infinity, and WebIDL's `float` conversion throws. */
const fitsParam = (value: number): boolean => Number.isFinite(Math.fround(value));

/** Throws on a value or ramp an AudioParam refuses, as {@link writeParam} does: for a write kept
 *  until a node exists to take it, which would otherwise throw from that later start. */
export function checkParam(value: number, rampMs?: number): void {
  if (!fitsParam(value) || (rampMs !== undefined && !Number.isFinite(rampMs))) {
    throw new RangeError(`@weasel-js/audio: a param is set to a finite float32 value over a finite time, not ${value} over ${rampMs} ms`);
  }
}

/** Throws on a gain or ramp a caller would keep and an AudioParam refuses: kept, a NaN never
 *  equals what was written, so every later write that recomputes it throws there. */
export function checkGain(what: string, value: number, rampMs?: number): void {
  if (!fitsParam(value) || (rampMs !== undefined && !Number.isFinite(rampMs))) {
    throw new RangeError(`@weasel-js/audio: a ${what} gain is a finite float32 and ramps over a finite time, not ${value} over ${rampMs} ms`);
  }
}

/** Throws on a voice's position coordinate, or anything else the package computes from rather
 *  than writes to a param, that is not finite: the voice processor would mix it into its whole bus as NaN. */
export function checkFinite(what: string, value: number | undefined): void {
  if (value !== undefined && !Number.isFinite(value)) {
    throw new RangeError(`@weasel-js/audio: a ${what} is finite, not ${value}`);
  }
}

/** Throws on a voice's detune or pan, which an AudioParam takes as is, that is not a finite float32. */
export function checkParamValue(what: string, value: number | undefined): void {
  if (value !== undefined && !fitsParam(value)) {
    throw new RangeError(`@weasel-js/audio: a ${what} is a finite float32, not ${value}`);
  }
}

/** Throws on a playback rate that is not a positive finite number: a note's nodes retune by its
 *  logarithm, and the voice processor reads a noise loop backward into NaN. */
export function checkRate(what: string, value: number | undefined): void {
  if (value !== undefined && !(value > 0 && fitsParam(value))) {
    throw new RangeError(`@weasel-js/audio: a ${what} is a positive finite float32, not ${value}`);
  }
}

/** Throws on a length of time, in ms, that is negative or not finite. */
export function checkSpan(what: string, ms: number | undefined): void {
  if (ms !== undefined && !(ms >= 0 && ms < Infinity)) {
    throw new RangeError(`@weasel-js/audio: a ${what} is a finite number of ms, 0 or more, not ${ms}`);
  }
}

/** {@link checkFinite} on each of a point's coordinates. */
export function checkPoint(what: string, p: { x: number; y: number; z?: number } | undefined): void {
  if (!p) return;
  checkFinite(`${what}'s x`, p.x);
  checkFinite(`${what}'s y`, p.y);
  checkFinite(`${what}'s z`, p.z);
}

/** Give a param nothing has scheduled yet its starting value: {@link writeParam} as a step. */
export function initParam(ctx: BaseAudioContext, param: AudioParam, value: number): void {
  writeParam(ctx, param, value);
}
