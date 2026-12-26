import { clamp01, linear } from '@weasel-js/geom';
import { resolveKeyEasing, type KeyEasing } from './timeline/keyEasing';
import type { ColorSpace } from '@weasel-js/paint';
import type {
  AnimationHandle,
  Animator,
  SpringPresetName,
} from './types';
import type { VertexColorChannel } from './colorRegistry';
import type { Target } from './target';
import { constantsFor } from './engine/offsetPhysics';
import { resolveInterpolator, type ColorInterpolate } from './colorInterpolate';

/** Options for `tweenVertexColors`. */
export interface TweenVertexColorsOptions {
  id: string;
  channel: VertexColorChannel;
  /** Per-anchor RGBA, flat, in 0..1 floats (matches the renderer's
   *  `stroke.vertexColors` / `PathDrawCommand.vertexColors` color space).
   *  Length must equal `from.length`. */
  to: readonly number[];
  /** Per-anchor RGBA, flat, in 0..1 floats. Length must equal `to.length`
   *  and be a positive multiple of 4. */
  from: readonly number[];
  ms: number;
  easing?: KeyEasing;
  interpolation?: ColorSpace;
  interpolate?: ColorInterpolate;
  onDone?: () => void;
}

function validateLengths(from: readonly number[], to: readonly number[]): void {
  if (from.length !== to.length) {
    throw new Error(
      `vertex colors: length mismatch (from=${from.length}, to=${to.length})`,
    );
  }
  if (from.length === 0 || from.length % 4 !== 0) {
    throw new Error(
      `vertex colors: length ${from.length} must be a positive multiple of 4`,
    );
  }
}

const cancelKeyFor = (id: string, channel: VertexColorChannel): string =>
  `colors:${id}:${channel}`;

/** Under a thousandth of full scale from `to`, and slower than that a second, a color spring is done. */
const COLOR_REST = 0.001;

/** Asks for `id`'s color target on `channel` and starts `start` on it. A start that throws lets go
 *  of a target this call made, and leaves one that was there as it was. */
function startOnTarget(
  registry: Animator['colorOverrides'],
  id: string,
  channel: VertexColorChannel,
  length: number,
  start: (target: Target<number[]>) => AnimationHandle,
): AnimationHandle {
  const made = registry.lengthOf(id, channel) !== length;
  const target = registry.target(id, channel, length);
  try {
    return start(target);
  } catch (error) {
    if (made) registry.release(id, channel);
    throw error;
  }
}

/** What the from-to helpers share: the node's color target, moved by a path through `colorsAt`.
 *  `from` and `to` are the helper's own copies, which `colorsAt` reads too. */
function tweenColors(
  animator: Animator,
  opts: { id: string; channel: VertexColorChannel; from: number[]; to: number[]; onDone?: () => void },
  ms: number,
  easing: KeyEasing | undefined,
  colorsAt: (t: number) => number[],
): AnimationHandle {
  const { id, channel } = opts;
  const registry = animator.colorOverrides;
  return startOnTarget(registry, id, channel, opts.from.length, (target) => animator.tween<number[]>({
    target,
    from: opts.from,
    to: opts.to,
    ms,
    easing,
    cancelKey: cancelKeyFor(id, channel),
    interrupt: false,
    interpolate: (_from, _to, t) => colorsAt(t),
    onDone: () => {
      registry.release(id, channel);
      opts.onDone?.();
    },
  }));
}

/**
 * Animate one node's per-anchor colors from `from` to `to` over `ms`.
 *
 * It moves the node's color target (`animator.colorOverrides.target`) rather
 * than writing the scene, so nothing is recorded in history and the node's own
 * data is untouched. Another tween or stagger on the same node and channel adds
 * to this one; a spring interrupts it. What it painted is dropped when the last
 * animation on the node and channel finishes, and held where it was if canceled
 * until `animator.colorOverrides.clear`.
 */
export function tweenVertexColors(
  animator: Animator,
  opts: TweenVertexColorsOptions,
): AnimationHandle {
  validateLengths(opts.from, opts.to);
  const interp = resolveInterpolator(opts);
  const from = opts.from.slice();
  const to = opts.to.slice();
  return tweenColors(animator, { ...opts, from, to }, opts.ms, opts.easing, (t) => interp(from, to, t));
}

/** Options for `springVertexColors`. */
export interface SpringVertexColorsOptions {
  id: string;
  channel: VertexColorChannel;
  /** Per-anchor RGBA in 0..1 floats. See `TweenVertexColorsOptions.to`. */
  to: readonly number[];
  /** Per-anchor RGBA in 0..1 floats. See `TweenVertexColorsOptions.from`. */
  from: readonly number[];
  preset?: SpringPresetName;
  stiffness?: number;
  damping?: number;
  mass?: number;
  onDone?: () => void;
}

/**
 * `tweenVertexColors` driven by a spring instead of a duration. Each number
 * springs on its own, so an underdamped spring overshoots `to` and the path is
 * a straight line in RGB.
 *
 * It interrupts whatever is animating the node and channel, and starts at the
 * velocity of the one it interrupts, so retargeting mid-flight does not stall.
 * After the path's anchor count changed it starts at rest.
 */
export function springVertexColors(
  animator: Animator,
  opts: SpringVertexColorsOptions,
): AnimationHandle {
  validateLengths(opts.from, opts.to);
  constantsFor(opts, 'spring', true);
  const { id, channel } = opts;
  const registry = animator.colorOverrides;
  const length = opts.from.length;
  const key = cancelKeyFor(id, channel);
  // A changed anchor count carries no velocity across, so the spring starts at rest there; what it
  // interrupts lets go of the old target first, which another length could not be asked for over.
  const held = registry.lengthOf(id, channel);
  if (held !== undefined && held !== length) animator.cancelKey(key);
  return startOnTarget(registry, id, channel, length, (target) => animator.spring<number[]>({
    target,
    from: opts.from.slice(),
    to: opts.to.slice(),
    preset: opts.preset,
    stiffness: opts.stiffness,
    damping: opts.damping,
    mass: opts.mass,
    restThreshold: COLOR_REST,
    cancelKey: key,
    onDone: () => {
      registry.release(id, channel);
      opts.onDone?.();
    },
  }));
}

/** Options for `staggerVertexColors`. `origin` picks which anchor the wave
 *  starts from and `perAnchorDelay` how far behind each successive anchor
 *  runs. */
export interface StaggerVertexColorsOptions {
  id: string;
  channel: VertexColorChannel;
  /** Per-anchor RGBA in 0..1 floats. See `TweenVertexColorsOptions.to`. */
  to: readonly number[];
  /** Per-anchor RGBA in 0..1 floats. See `TweenVertexColorsOptions.from`. */
  from: readonly number[];
  anchorMs: number;
  perAnchorDelay: number;
  origin?: 'first' | 'last' | number;
  easing?: KeyEasing;
  interpolation?: ColorSpace;
  interpolate?: ColorInterpolate;
  onDone?: () => void;
}

/** Run the same color change across a node's anchors as a wave, each anchor
 *  starting later than the one before it. It moves the same target as
 *  `tweenVertexColors`, and adds to other animations the same way. */
export function staggerVertexColors(
  animator: Animator,
  opts: StaggerVertexColorsOptions,
): AnimationHandle {
  validateLengths(opts.from, opts.to);
  const interp = resolveInterpolator(opts);
  const { anchorMs, perAnchorDelay } = opts;
  const from = opts.from.slice();
  const to = opts.to.slice();
  const n = from.length / 4;
  const easing = resolveKeyEasing(opts.easing);
  if (!(anchorMs >= 0 && anchorMs < Infinity)) {
    throw new RangeError(`staggerVertexColors: anchorMs is a time of at least 0, not ${anchorMs}`);
  }
  if (!(perAnchorDelay >= 0 && perAnchorDelay < Infinity)) {
    throw new RangeError(`staggerVertexColors: perAnchorDelay is a time of at least 0, not ${perAnchorDelay}`);
  }
  if (typeof opts.origin === 'number' && !Number.isFinite(opts.origin)) {
    throw new RangeError(`staggerVertexColors: origin is an anchor's index, not ${opts.origin}`);
  }

  const originIndex =
    opts.origin === 'last' ? n - 1 :
    typeof opts.origin === 'number' ? Math.max(0, Math.min(n - 1, opts.origin)) :
    0;

  const maxDistance = Math.max(originIndex, n - 1 - originIndex);
  const totalMs = maxDistance * perAnchorDelay + anchorMs;

  // A caller's interpolator is promised the complete arrays, so it is called with them once per
  // distinct progress in a frame and each anchor takes its own four numbers from the answer. The
  // built-in lerp is per anchor by construction and blends slices.
  const whole = opts.interpolate !== undefined;
  const colorsAt = (elapsedMs: number): number[] => {
    const out = new Array<number>(from.length);
    const atProgress = whole ? new Map<number, number[]>() : undefined;
    for (let i = 0; i < n; i++) {
      const distance = Math.abs(i - originIndex);
      const startMs = distance * perAnchorDelay;
      const k = i * 4;
      // An anchor that has not started shows its `from`, whatever the easing answers at 0.
      if (elapsedMs < startMs) {
        for (let c = 0; c < 4; c++) out[k + c] = from[k + c]!;
        continue;
      }
      // An anchor given no time of its own steps to its end as it starts.
      const localT = anchorMs === 0 ? 1 : Math.min(1, (elapsedMs - startMs) / anchorMs);
      const eased = easing(localT);
      if (atProgress) {
        // Keyed by the progress the callback is given, which is held to 0..1.
        const at = clamp01(eased);
        let blended = atProgress.get(at);
        if (!blended) atProgress.set(at, blended = interp(from, to, at));
        for (let c = 0; c < 4; c++) out[k + c] = blended[k + c]!;
        continue;
      }
      const fSlice = [from[k]!, from[k + 1]!, from[k + 2]!, from[k + 3]!];
      const tSlice = [to[k]!, to[k + 1]!, to[k + 2]!, to[k + 3]!];
      const blended = interp(fSlice, tSlice, eased);
      for (let c = 0; c < 4; c++) out[k + c] = blended[c]!;
    }
    return out;
  };

  return tweenColors(animator, { ...opts, from, to }, totalMs, linear, (t) => colorsAt(t * totalMs));
}
