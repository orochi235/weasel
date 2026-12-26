import { wrapPositive } from '@weasel-js/geom';
import { resolveKeyEasing } from './timeline/keyEasing';
import type { ColorSpace } from '@weasel-js/paint';
import type { Animator } from './types';
import type { KeyEasing } from './timeline/keyEasing';
import type { VertexColorChannel } from './colorRegistry';
import { resolveInterpolator, type ColorInterpolate } from './colorInterpolate';

/** Options for `cycleVertexColors`. */
export interface CycleVertexColorsOptions {
  id: string;
  channel: VertexColorChannel;
  /** ms for the colors to come round once; positive. `direction` turns them the other way. */
  msPerCycle: number;
  direction?: 1 | -1;
  easing?: KeyEasing;
  interpolation?: ColorSpace;
  /** Custom interpolator, as `ColorInterpolate` describes: called with the whole base array
   *  rotated to the current phase and the same rotated one anchor further, and the progress
   *  between them; returns the blended array, as long as `base`, in 0..1 floats. */
  interpolate?: ColorInterpolate;
}

/** Removes an installed color cycle. Unlike the other color helpers this is
 *  not an `AnimationHandle`, because a cycle has no progress to pause or
 *  scale — it only ends. */
export interface CycleHandle {
  cancel(): void;
}

/** Register a function override that phase-rotates the base color array
 *  along the path index. Returns a handle whose `cancel()` removes the
 *  override, unless another has been set on the same node and channel since.
 *  An override set or cleared over the cycle through `animator.colorOverrides` ends it too.
 *
 *  The override computes its value purely from the time the painter passes
 *  `colorOverrides.resolve` (see `ColorOverrideFn`), so there's no per-frame
 *  progress to register with the animator's tick loop. A base whose length is
 *  not a whole number of RGBA anchors is painted as it is. To keep the loop alive (so `<SceneCanvas animator>`'s onTick
 *  subscription continues firing redraws while the cycle is installed),
 *  cycleVertexColors holds an `animator.keepAlive()` entry for the
 *  lifetime of the cycle; `cancel()` releases it, and `animator.cancelAll()` ends the cycle
 *  with it. */
export function cycleVertexColors(
  animator: Animator,
  opts: CycleVertexColorsOptions,
): CycleHandle {
  if (!(opts.msPerCycle > 0)) {
    throw new RangeError(`cycleVertexColors: msPerCycle is a positive time, not ${opts.msPerCycle}`);
  }
  const interp = resolveInterpolator(opts);
  const { id, channel, msPerCycle } = opts;
  const direction = opts.direction ?? 1;
  const easing = resolveKeyEasing(opts.easing);

  const override = (base: readonly number[], tMs: number): number[] => {
    const n = base.length / 4;
    if (n === 0 || !Number.isInteger(n)) return base.slice();
    const cycles = tMs / msPerCycle;
    const whole = Math.floor(cycles);
    const phase = wrapPositive((whole + easing(cycles - whole)) * n * direction, n);
    const phaseInt = Math.floor(phase);
    const phaseFrac = phase - phaseInt;

    // Every anchor shares one phase, so the interpolator blends the two rotated arrays once.
    const a = new Array<number>(base.length);
    const b = new Array<number>(base.length);
    for (let i = 0; i < n; i++) {
      const aIdx = ((i + phaseInt) % n) * 4;
      const bIdx = ((i + phaseInt + 1) % n) * 4;
      for (let c = 0; c < 4; c++) {
        a[i * 4 + c] = base[aIdx + c]!;
        b[i * 4 + c] = base[bIdx + c]!;
      }
    }
    return interp(a, b, phaseFrac);
  };

  // Cycle's "value" is a function of the painter's time, not a tween-style
  // progress. We don't register a per-frame ticking animation, so without
  // an explicit keep-alive entry the animator's RAF loop would idle and
  // SceneCanvas's onTick redraw subscription would never fire. Keep the
  // loop running until cancel().
  let canceled = false;
  let releaseKeepAlive: (() => void) | undefined;
  let unsubscribe: (() => void) | undefined;
  const end = (): void => {
    if (canceled) return;
    canceled = true;
    unsubscribe?.();
    // Only the override goes: colors a canceled animation left on the target show again. One set
    // over the cycle since is someone else's to clear.
    if (animator.colorOverrides.get(id, channel) === override) animator.colorOverrides.unset(id, channel);
  };
  const cancel = (): void => {
    end();
    releaseKeepAlive?.();
  };
  // Registered first, so `cancelAll` from anywhere after, the override's own notification
  // included, finds the cycle. A `start` listener can end it before `keepAlive` returns.
  releaseKeepAlive = animator.keepAlive(end);
  if (canceled) {
    releaseKeepAlive();
    return { cancel };
  }
  try {
    // Watching before the override goes in, so a subscriber that replaces or clears it from the
    // notification `set` sends ends the cycle too.
    unsubscribe = animator.colorOverrides.subscribe(() => {
      if (animator.colorOverrides.get(id, channel) !== override) cancel();
    });
    animator.colorOverrides.set(id, channel, override);
  } catch (error) {
    cancel();
    throw error;
  }

  return { cancel };
}
