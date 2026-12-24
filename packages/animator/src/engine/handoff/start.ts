import { easeOutQuad } from '@weasel-js/geom';
import { resolveKeyEasing } from '../../timeline/keyEasing';
import type { ElementBinding } from '../../elementTarget';
import { readTarget, stateOf, type TargetState } from '../../target';
import type {
  AnimationHandle, AnimationKind, PhysicsHandle, TargetPhysicsOptions, TargetTweenOptions,
} from '../../types';
import type { AnimationSeed } from '../context';
import { velocityFor } from '../carried';
import { axesFor } from '../offsets';
import { applyOffset, offsetBetween } from '../offsetMath';
import { constantsFor, startOffsetPhysics } from '../offsetPhysics';
import { startOffsetTween } from '../offsetTween';
import { standsAt } from '../tweenPath';
import { eligible, free, refuse } from './eligible';
import type { Handoffs } from './handoffs';
import { physicsMotion, tweenMotion, type Motion } from './motion';
import { launch } from './run';
import { continueOnMainThread, type Carried } from './takeBack';

interface Begun {
  s: TargetState;
  binding: ElementBinding;
  seed: AnimationSeed;
}

/** Interrupts what holds the call's key and makes its seed, where the call can be handed off;
 *  null where it must run on the main thread. `ahead` reads and checks the call's own input
 *  first, so a call refused for it leaves what holds its key running. A number is the id the
 *  interrupt named, where the call must then run on the main thread under it. */
function begin(
  hs: Handoffs,
  o: TargetTweenOptions<unknown> | TargetPhysicsOptions<unknown>,
  kind: AnimationKind,
  ahead: (s: TargetState) => void,
): Begun | number | null {
  const { ctx } = hs.host;
  const s = stateOf(o.target) as TargetState;
  const binding = eligible(hs.host, s, o);
  if (!binding) return null;
  ahead(s);
  const interrupts = o.interrupt !== false;
  const seed = {
    id: ctx.nextId(), kind, cancelKey: o.cancelKey, label: o.label, target: s, keepExisting: !interrupts, targetOnly: o.interrupt === 'target',
  } as AnimationSeed;
  if (o.cancelKey != null && interrupts) ctx.interrupt(o.cancelKey, seed);
  if (!free(hs.host, s)) {
    refuse(o, 'something started on its target as the interrupted animation stopped');
    return seed.id;
  }
  return { s, binding, seed };
}

/** Commits `value` on `s` and runs `then`, which samples what shows it; a throw from `then` puts
 *  back what was committed. */
function committing<R>(s: TargetState, value: unknown, then: () => R): R {
  const was = s.get();
  s.set(value);
  try {
    return then();
  } catch (error) {
    s.set(was);
    throw error;
  }
}

/** A tween on an element target, handed to the compositor; null where it cannot be. */
export function handOffTween<T>(hs: Handoffs, o: TargetTweenOptions<T>): AnimationHandle | null {
  if (!(o.ms > 0 && o.ms < Infinity)) {
    return (o.compositor ?? 'off') === 'off' ? null : refuse(o, o.ms > 0 ? 'it never ends' : 'it has no duration');
  }
  let easing: (u: number) => number = easeOutQuad;
  const blendFrom = (from: T): ((u: number) => T) | null => (o.interpolator ? o.interpolator(from, o.to)
    : o.interpolate ? (u: number) => o.interpolate!(from, o.to, u) : null);
  let standing: number[] | null = null;
  let early: ((u: number) => T) | null = null;
  const begun = begin(hs, o as TargetTweenOptions<unknown>, 'tween', (s) => {
    axesFor(s.axes, o.to, 'to');
    if (o.from !== undefined) axesFor(s.axes, o.from, 'from');
    easing = resolveKeyEasing(o.easing ?? easeOutQuad);
    // A factory that throws leaves what the call would interrupt running.
    if (o.from !== undefined) early = blendFrom(o.from);
    else if ((o.interpolator || o.interpolate) && o.cancelKey != null && o.interrupt !== false) {
      standing = hs.host.ctx.standing(o.cancelKey, s);
      if (standing) early = blendFrom(s.axes.from(standing) as T);
    }
  });
  if (begun === null) return null;
  const { ctx } = hs.host;
  if (typeof begun === 'number') return startOffsetTween(ctx, o, begun);
  const { s, binding, seed } = begun;
  const ax = s.axes as TargetState<T>['axes'];
  const fromValue = o.from ?? (s.get() as T);
  const from = axesFor(ax, fromValue, 'from');
  const blend = o.from !== undefined || (standing && standsAt(standing, from)) ? early : blendFrom(fromValue);
  /** The motion to the destination as the target stored it, which its setter may have rounded. */
  const motion = (): Motion => tweenMotion({
    ms: o.ms,
    easing,
    from,
    delta: offsetBetween(ax, ax.to(s.get() as T), from),
    path: blend && ((e) => ax.to(blend(e))),
  });
  if (ctx.atEnd()) seed.startAt = o.ms;
  seed.progress = (now) => Math.min(1, Math.max(0, now / o.ms));
  ctx.seedClock();
  const run = committing(s, o.to, () => launch(hs, s, binding, motion(), seed, {
    endCommit: () => null,
    takeBack: (m, local, backward, done) =>
      continueOnMainThread(ctx, { target: o.target, cancelKey: o.cancelKey, label: o.label }, m, local, backward, done),
    onDone: o.onDone,
  }));
  const handle = ctx.register(seed);
  run.start();
  return handle;
}

/** A spring, a coast, or physics on an element target, handed to the compositor; null where it
 *  cannot be. */
export function handOffPhysics<T>(hs: Handoffs, o: TargetPhysicsOptions<T>, kind: AnimationKind): PhysicsHandle<T> | null {
  const { ctx } = hs.host;
  let velocity: number[] | null = null;
  let dest: number[] | null = null;
  let given: number[] | null = null;
  let constants = {} as ReturnType<typeof constantsFor>;
  const restThreshold = o.restThreshold ?? 0.01;
  // From the destination's side of each angle axis, so the spring turns the short way round.
  const motionOf = (ax: TargetState['axes'], at: readonly number[], v: readonly number[]): Motion => physicsMotion({
    start: dest ? applyOffset(ax, dest, offsetBetween(ax, at, dest)) : at, velocity: v, to: dest, ...constants, threshold: restThreshold,
  });
  const begun = begin(hs, o as TargetPhysicsOptions<unknown>, kind, (s) => {
    dest = o.to == null ? null : axesFor(s.axes, o.to, 'to');
    constants = constantsFor(o, kind, dest != null);
    given = o.from === undefined ? null : axesFor(s.axes, o.from, 'from');
    // Read ahead of the interrupt, which stops the animation whose velocity this is.
    if (o.velocity !== undefined) velocity = axesFor(s.axes, o.velocity, 'velocity');
    else if (o.cancelKey != null && o.interrupt !== false) velocity = velocityFor(ctx.codec, s, o.cancelKey, true);
    // The interrupt commits what the target shows, which is where it would start.
    const at = given ?? s.axes.to(readTarget(s));
    if (o.compositor === 'require' && motionOf(s.axes, at, velocity ?? at.map(() => 0)).ms <= 0) {
      refuse(o, 'it starts at rest');
    }
  });
  if (begun === null) return null;
  if (typeof begun === 'number') return startOffsetPhysics(ctx, o, kind, { id: begun, velocity });
  const { s, binding, seed } = begun;
  const ax = s.axes as TargetState<T>['axes'];
  const start = given ?? ax.to(s.get() as T);
  const motionFrom = (at: readonly number[], v: readonly number[]): Motion => motionOf(ax as TargetState['axes'], at, v);
  const motionNow = (): Motion => motionFrom(start, velocity ?? start.map(() => 0));
  const carried = (): Carried<T> => ({
    target: o.target, cancelKey: o.cancelKey, label: o.label,
    physics: { kind, to: dest, ...constants, restThreshold },
  });
  const go = () => {
    // The destination as the target stored it, which its setter may have rounded.
    if (dest) dest = ax.to(s.get() as T);
    const motion = motionNow();
    if (motion.ms <= 0) return o.compositor === 'require' ? refuse(o, 'it starts at rest') : null;
    ctx.seedClock();
    return launch(hs, s, binding, motion, seed, {
      // A coast commits where it stops; a spring's destination is committed already.
      endCommit: (m) => (dest ? null : m.at(m.ms)),
      takeBack: (m, local, backward, done) => continueOnMainThread(ctx, carried(), m, local, backward, done),
      onDone: o.onDone,
    });
  };
  const run = o.to == null ? go() : committing(s, o.to, go);
  // Its interrupt has run, naming this id: the main thread takes both, and the velocity read.
  if (!run) return startOffsetPhysics(ctx, o, kind, { id: seed.id, velocity });
  const handle = ctx.register(seed);
  run.start();
  const here = (): [number[], number[]] => [run.motion.at(run.local()), run.motion.velocity(run.local())];
  /** What carries the run on once taken back; null before then. Taken back playing backward, it
   *  carries on as a tween, which has neither method. */
  const carrierFor = (method: 'setTarget' | 'setVelocity'): PhysicsHandle<T> | null => {
    const child = run.child as PhysicsHandle<T> | null;
    if (child && !child[method] && ctx.has(child.id)) {
      throw new Error(`${kind}: ${method} is unavailable while it plays backward on the main thread, taken back from the compositor`);
    }
    return child;
  };
  return {
    ...handle,
    setTarget(next) {
      const child = carrierFor('setTarget');
      if (child) { child.setTarget?.(next); return; }
      if (run.gone) return;
      const [at, v] = here();
      const was = dest;
      if (next == null) {
        if (dest == null) return;
        dest = null;
      } else {
        if (!(constants.stiffness > 0)) throw new Error(`${kind}: setTarget needs a positive stiffness`);
        dest = axesFor(ax, next, 'setTarget');
      }
      try {
        // Without one, the committed value stops where the spring had brought it; the coast carries the rest.
        committing(s, next ?? ax.from(at), () => {
          if (dest) dest = ax.to(s.get() as T);
          run.replace(motionFrom(at, v));
        });
      } catch (error) {
        dest = was;
        throw error;
      }
    },
    setVelocity(v) {
      const child = carrierFor('setVelocity');
      if (child) { child.setVelocity?.(v); return; }
      if (run.gone) return;
      run.replace(motionFrom(here()[0], axesFor(ax, v, 'setVelocity')));
    },
  };
}
