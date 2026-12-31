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
import { cssRefusal, plan, type Planned } from './keyframes';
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
 *  first, and answers why the run it foresees cannot go to the compositor, so a call refused for
 *  either leaves what holds its key running. A number is the id the interrupt named, where the
 *  call must then run on the main thread under it. */
function begin(
  hs: Handoffs,
  o: TargetTweenOptions<unknown> | TargetPhysicsOptions<unknown>,
  kind: AnimationKind,
  ahead: (s: TargetState, binding: ElementBinding) => string | null,
): Begun | number | null {
  const { ctx } = hs.host;
  const s = stateOf(o.target) as TargetState;
  const binding = eligible(hs.host, s, o);
  if (!binding) return null;
  const why = ahead(s, binding);
  if (why) return refuse(o, why);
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

function sameAxes(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
}

/** Commits `value` on `s`, meaning its destination to be `dest`, and runs `then` on `planned`: planned again by `again`
 *  toward the destination the setter stored, where it stored another. A throw puts back what was committed, and so
 *  does an `again` that answers null, for a run the main thread must take, which answers null in turn. */
function committing<R>(
  s: TargetState, value: unknown, dest: readonly number[] | null, planned: Planned,
  again: (stored: number[]) => Planned | null, then: (planned: Planned) => R,
): R | null {
  const was = s.get();
  s.set(value);
  try {
    const stored = dest && s.axes.to(s.get());
    const settled = stored && !sameAxes(stored, dest) ? again(stored) : planned;
    if (settled) return then(settled);
  } catch (error) {
    s.set(was);
    throw error;
  }
  s.set(was);
  return null;
}

/** A tween on an element target, handed to the compositor; null where it cannot be. */
export function handOffTween<T>(hs: Handoffs, o: TargetTweenOptions<T>): AnimationHandle | null {
  if (!(o.ms > 0 && o.ms < Infinity)) {
    return (o.compositor ?? 'off') === 'off' ? null : refuse(o, o.ms > 0 ? 'it never ends' : 'it has no duration');
  }
  let to: number[] = [];
  let easing: (u: number) => number = easeOutQuad;
  const blendFrom = (from: T): ((u: number) => T) | null => (o.interpolator ? o.interpolator(from, o.to)
    : o.interpolate ? (u: number) => o.interpolate!(from, o.to, u) : null);
  const motionFrom = (ax: TargetState<T>['axes'], from: number[], blend: ((u: number) => T) | null): Motion => tweenMotion({
    ms: o.ms,
    easing,
    from,
    delta: offsetBetween(ax, to, from),
    path: blend && ((e) => ax.to(blend(e))),
  });
  /** Where it would start, read ahead of the interrupt, and the run it foresees from there. */
  let standing: number[] = [];
  let early: ((u: number) => T) | null = null;
  let foreseen = null as Planned | null;
  const begun = begin(hs, o as TargetTweenOptions<unknown>, 'tween', (s, binding) => {
    const ax = s.axes as TargetState<T>['axes'];
    to = axesFor(ax, o.to, 'to');
    if (o.from !== undefined) standing = axesFor(ax, o.from, 'from');
    easing = resolveKeyEasing(o.easing ?? easeOutQuad);
    // A factory that throws leaves what the call would interrupt running.
    if (o.from !== undefined) early = blendFrom(o.from);
    else {
      const left = o.cancelKey != null && o.interrupt !== false ? hs.host.ctx.standing(o.cancelKey, s) : null;
      standing = left ?? ax.to(s.get() as T);
      if (o.interpolator || o.interpolate) early = blendFrom(left ? ax.from(left) : s.get() as T);
    }
    foreseen = plan(binding, s, motionFrom(ax, standing, early));
    return cssRefusal(foreseen);
  });
  if (begun === null) return null;
  const { ctx } = hs.host;
  if (typeof begun === 'number') return startOffsetTween(ctx, o, begun);
  const { s, binding, seed } = begun;
  const ax = s.axes as TargetState<T>['axes'];
  const fromValue = o.from ?? (s.get() as T);
  const from = axesFor(ax, fromValue, 'from');
  const blend = o.from !== undefined || standsAt(standing, from) ? early : blendFrom(fromValue);
  /** The run planned and checked again, from `from` toward `to` as it is now; null where it must run on the main
   *  thread. */
  const replan = (): Planned | null => {
    const next = plan(binding, s, motionFrom(ax, from, blend));
    const why = cssRefusal(next);
    return why ? refuse(o, why) : next;
  };
  // Where the interrupt left it elsewhere than foreseen.
  const planned = o.from === undefined && !sameAxes(standing, from) ? replan() : foreseen!;
  if (!planned) return startOffsetTween(ctx, o, seed.id);
  if (ctx.atEnd()) seed.startAt = o.ms;
  seed.progress = (now) => Math.min(1, Math.max(0, now / o.ms));
  ctx.seedClock();
  // A path of its own ends where it ends, whatever the setter stored.
  const toStored = (stored: number[]): Planned | null => { to = stored; return replan(); };
  const run = committing(s, o.to, blend ? null : to, planned, toStored, (p) => launch(hs, s, binding, p, seed, {
    endCommit: () => null,
    takeBack: (m, local, backward, done) =>
      continueOnMainThread(ctx, { target: o.target, cancelKey: o.cancelKey, label: o.label }, m, local, backward, done),
    onDone: o.onDone,
  }));
  if (!run) return startOffsetTween(ctx, o, seed.id);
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
  /** Where it would start, read ahead of the interrupt, and the run it foresees from there. */
  let at: number[] = [];
  let foreseen = null as Planned | null;
  const begun = begin(hs, o as TargetPhysicsOptions<unknown>, kind, (s, binding) => {
    dest = o.to == null ? null : axesFor(s.axes, o.to, 'to');
    constants = constantsFor(o, kind, dest != null);
    given = o.from === undefined ? null : axesFor(s.axes, o.from, 'from');
    // Read ahead of the interrupt, which stops the animation whose velocity this is.
    if (o.velocity !== undefined) velocity = axesFor(s.axes, o.velocity, 'velocity');
    else if (o.cancelKey != null && o.interrupt !== false) velocity = velocityFor(ctx.codec, s, o.cancelKey, true);
    // The interrupt commits what the target shows, which is where it would start.
    at = given ?? s.axes.to(readTarget(s));
    const motion = motionOf(s.axes, at, velocity ?? at.map(() => 0));
    if (o.compositor === 'require' && motion.ms <= 0) refuse(o, 'it starts at rest');
    foreseen = plan(binding, s, motion);
    return cssRefusal(foreseen);
  });
  if (begun === null) return null;
  if (typeof begun === 'number') return startOffsetPhysics(ctx, o, kind, { id: begun, velocity });
  const { s, binding, seed } = begun;
  const ax = s.axes as TargetState<T>['axes'];
  const start = given ?? ax.to(s.get() as T);
  const motionFrom = (at: readonly number[], v: readonly number[]): Motion => motionOf(ax as TargetState['axes'], at, v);
  const planNow = (): Planned => plan(binding, s, motionFrom(start, velocity ?? start.map(() => 0)));
  /** `p`, or null where it must run on the main thread. */
  const runnable = (p: Planned): Planned | null => {
    const why = p.motion.ms <= 0 ? 'it starts at rest' : cssRefusal(p);
    return why ? refuse(o, why) : p;
  };
  // Its interrupt has run, naming this id: the main thread takes both, and the velocity read.
  const onMainThread = () => startOffsetPhysics(ctx, o, kind, { id: seed.id, velocity });
  // The interrupt left it elsewhere than foreseen: its run is planned and checked again.
  const planned = runnable(sameAxes(at, start) ? foreseen! : planNow());
  if (!planned) return onMainThread();
  ctx.seedClock();
  const carried = (): Carried<T> => ({
    target: o.target, cancelKey: o.cancelKey, label: o.label,
    physics: { kind, to: dest, ...constants, restThreshold },
  });
  const go = (p: Planned) => launch(hs, s, binding, p, seed, {
    // A coast commits where it stops; a spring's destination is committed already.
    endCommit: (m) => (dest ? null : m.at(m.ms)),
    takeBack: (m, local, backward, done) => continueOnMainThread(ctx, carried(), m, local, backward, done),
    onDone: o.onDone,
  });
  const toStored = (stored: number[]): Planned | null => { dest = stored; return runnable(planNow()); };
  const run = o.to == null ? go(planned) : committing(s, o.to, dest, planned, toStored, go);
  if (!run) return onMainThread();
  const handle = ctx.register(seed);
  run.start();
  const here = (): [number[], number[]] => [run.motion.at(run.local()), run.motion.velocity(run.local())];
  /** What carries the run on once taken back; null before then. Taken back playing backward, it
   *  carries on as a tween, which has neither method. */
  /** `m` planned for the run to take up; null where its CSS keeps it off the compositor, after
   *  `compositor: 'require'` throws. */
  const replan = (m: Motion): Planned | null => {
    const next = plan(binding, s, m);
    const why = cssRefusal(next);
    return why ? refuse(o, why) : next;
  };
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
        const planned = replan(motionFrom(at, v));
        // Without one, the committed value stops where the spring had brought it; the coast carries the rest.
        const toStored = (stored: number[]): Planned | null => { dest = stored; return replan(motionFrom(at, v)); };
        const took = planned && committing(s, next ?? ax.from(at), dest, planned, toStored, (p) => { run.replace(p); return true; });
        if (took) return;
        // The run the redirect makes needs the main thread: what is taken back there takes it.
        dest = was;
        run.takeBack();
        carrierFor('setTarget')?.setTarget?.(next);
      } catch (error) {
        dest = was;
        throw error;
      }
    },
    setVelocity(v) {
      const child = carrierFor('setVelocity');
      if (child) { child.setVelocity?.(v); return; }
      if (run.gone) return;
      const planned = replan(motionFrom(here()[0], axesFor(ax, v, 'setVelocity')));
      if (planned) { run.replace(planned); return; }
      run.takeBack();
      carrierFor('setVelocity')?.setVelocity?.(v);
    },
  };
}
