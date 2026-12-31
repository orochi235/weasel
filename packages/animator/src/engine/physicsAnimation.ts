import { SPRING_PRESETS } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import type { AnimationKind, PhysicsHandle, PhysicsOptions } from '../types';
import { allFinite, axesOf, type Axes } from './axes';
import type { AnimationContext } from './context';
import { createSteering } from './steering';

export function resolveSpringConstants(o: { preset?: string; stiffness?: number; damping?: number; mass?: number }) {
  const preset = o.preset == null ? null : getOwn(SPRING_PRESETS, o.preset);
  if (preset === undefined) {
    throw new Error(`animator: \`preset\` ${JSON.stringify(o.preset)} is not one of ${Object.keys(SPRING_PRESETS).join(', ')}`);
  }
  return {
    stiffness: o.stiffness ?? preset?.stiffness ?? 170,
    damping: o.damping ?? preset?.damping ?? 26,
    mass: o.mass ?? preset?.mass ?? 1,
  };
}

/** The length of `v` across its axes. */
export function lengthOf(v: readonly number[]): number {
  let sum = 0;
  for (const x of v) sum += x * x;
  return Math.sqrt(sum);
}

/** `from`'s axes, refused for a value blits can't move as numbers. */
function requireAxes<T>(from: T, kind: AnimationKind): Axes<T> {
  const axes = axesOf(from);
  if (!axes) {
    throw new Error(`${kind}: \`from\` is not a number, an array of numbers, or a plain object of numeric fields, which are the values it moves`);
  }
  return axes;
}

/** A spring or a coast that hands each frame's value to the caller's `onTick`. */
export function startPhysics<T>(
  ctx: AnimationContext,
  o: PhysicsOptions<T>,
  kind: AnimationKind,
): PhysicsHandle<T> {
  const { codec } = ctx;
  const { stiffness, damping, mass } = resolveSpringConstants(o);
  // Past these, no step of the motion is a number for long: it never rests, and ticks NaN.
  if (!(mass > 0 && damping >= 0 && stiffness >= 0) || !Number.isFinite(mass + damping + stiffness)) {
    throw new Error(`${kind}: mass is positive, and damping and stiffness 0 or more, each finite`);
  }
  const axes = requireAxes(o.from, kind);
  /** `v`'s numbers, refused where any is not finite: the spring would never rest, and tick NaN. */
  const finite = (v: T, what: string): number[] => {
    const a = axes.to(v);
    if (!allFinite(a)) throw new Error(`${kind}: ${what} is not all finite numbers`);
    return a;
  };
  const checkShape = (v: T, what: string): number[] => {
    if (axesOf(v)?.shape !== axes.shape) throw new Error(`${kind}: ${what} is not the same shape as \`from\``);
    return finite(v, what);
  };
  const start = finite(o.from, '`from`');
  // Nothing pulls a spring with no stiffness to `to`, so it would tick forever and never end.
  const reachable = (what: string): void => {
    if (stiffness === 0) throw new Error(`${kind}: ${what} needs stiffness above 0 to reach it`);
  };
  if (o.to != null) reachable('`to`');
  const restThreshold = o.restThreshold ?? 0.01;
  let target: { value: T; axes: number[] } | null = o.to == null ? null : { value: o.to, axes: checkShape(o.to, '`to`') };
  let velocity = o.velocity == null ? new Array<number>(axes.count).fill(0) : checkShape(o.velocity, '`velocity`');
  let started = false;
  /** On its clock, the soonest it can have landed, from blits; until then a tick reads no voice.
   *  0 asks the next tick to read it. */
  let restFrom = 0;
  const steering = createSteering();

  const id = ctx.nextId();
  ctx.seedClock();
  // Started ahead of `register`, whose `start` listeners may already cancel it.
  const reader = codec.spring({
    id, axes: axes.count, from: start, to: target && target.axes, velocity: velocity.slice(),
    stiffness, damping, mass, settle: restThreshold, tag: o.cancelKey,
  });
  const landed = (): boolean => codec.landed(id);

  /** Its tick ended it: the frame runs its `onDone` once every animation has ticked. */
  let done = false;
  /** Ends it. As for a tween: canceled from its own onTick, it is off the table and never completes. */
  const end = (): true => {
    codec.stop(id);
    done = true;
    return true;
  };
  const baseHandle = ctx.register({
    id,
    kind,
    cancelKey: o.cancelKey,
    label: o.label,
    onCancel: () => codec.stop(id),
    onFinish() { if (done) o.onDone?.(); },
    tick(nowMs, rate) {
      if (ctx.tripwire()) { codec.stop(id); return true; }
      // Played backward, it ends where it started, as a tween does.
      if (rate < 0 && (nowMs <= 0 || codec.rewound(id))) {
        const redirected = steering.during(() => o.onTick(axes.from(reader.cols, reader.at)));
        if (!ctx.has(id)) return true;
        return redirected ? false : end();
      }
      // A coast that starts below the threshold ends on its first frame rather than ticking once.
      if (!started) {
        started = true;
        if (target == null && lengthOf(velocity) < restThreshold) return end();
      }
      // Backward, its clock runs against the bound, so every tick reads.
      const early = rate >= 0 && nowMs < restFrom;
      const landing = !early && landed();
      // One value a frame: the frame it lands on hands over its destination.
      const redirected = steering.during(() => o.onTick(landing && target ? target.value : axes.from(reader.cols, reader.at)));
      if (!ctx.has(id)) return true;
      if (redirected || early) return false;
      if (!landing) {
        restFrom = rate > 0 ? nowMs + codec.landsIn(id) : 0;
        return false;
      }
      return end();
    },
  });

  return {
    ...baseHandle,
    setTarget: (newTo: T | null) => {
      if (!codec.has(id) || (newTo == null && target == null)) return;
      if (newTo != null) reachable('setTarget');
      target = newTo == null ? null : { value: newTo, axes: checkShape(newTo, 'setTarget') };
      steering.accepted();
      restFrom = 0;
      codec.retarget(id, target && target.axes);
    },
    setVelocity: (v: T) => {
      if (!codec.has(id)) return;
      velocity = checkShape(v, 'setVelocity');
      steering.accepted();
      restFrom = 0;
      codec.push(id, velocity);
    },
  };
}
