/** Wheel travel, in px of delta, worth one more step within a burst. */
export const WHEEL_STEP_PX = 60;
/** The most steps one wheel event takes, however far it travels. */
export const WHEEL_MAX_STEPS = 1_000;
/** How long the wheel rests, in ms, before its next event starts a new burst. */
export const WHEEL_BURST_MS = 150;

/**
 * Count a wheel's turns as whole steps, so one notch of a mouse wheel is one step and a trackpad's stream of small
 * deltas is one step per {@link WHEEL_STEP_PX} of travel: the first event of a burst steps at once, and a rest or a
 * turn the other way starts a new burst. The answer is signed as `delta` is, at most {@link WHEEL_MAX_STEPS} either
 * way. Each `key` keeps its own burst, so two canvases sharing an action keep theirs apart.
 *
 * `deltaMode` is the wheel event's: a delta counted in lines or pages comes from a mouse wheel, whose every event is a
 * notch and one step, however far it says it went. `delta` left in pixels, or with no mode, is measured as travel.
 */
export function createWheelSteps<K extends object>(): (key: K, delta: number, now?: number, deltaMode?: number) => number {
  const bursts = new WeakMap<K, { travel: number; last: number; sign: number }>();
  return (key, delta, now = Date.now(), deltaMode = 0) => {
    if (!Number.isFinite(delta) || delta === 0) return 0;
    let burst = bursts.get(key);
    if (!burst) bursts.set(key, burst = { travel: 0, last: -Infinity, sign: 0 });
    // A clock set back since the last notch gives a negative gap: a new burst, not one going on.
    const gap = now - burst.last;
    const fresh = !(gap >= 0 && gap <= WHEEL_BURST_MS) || burst.sign !== Math.sign(delta);
    burst.last = now;
    burst.sign = Math.sign(delta);
    if (fresh || deltaMode !== 0) {
      burst.travel = 0;
      return Math.sign(delta);
    }
    burst.travel += delta;
    const steps = Math.floor(Math.abs(burst.travel) / WHEEL_STEP_PX);
    burst.travel -= Math.sign(burst.travel) * steps * WHEEL_STEP_PX;
    return Math.sign(delta) * Math.min(steps, WHEEL_MAX_STEPS);
  };
}
