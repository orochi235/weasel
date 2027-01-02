import type { ColorOverrideRegistry } from '../colorRegistry';
import type { TrimOverrideRegistry } from '../trimRegistry';
import { createLoop, createTweenLoop } from '../loop';
import type { AnimatorEventHub } from '../observe';
import { createStagger } from '../stagger';
import { supervisors } from '../supervisor';
import { stateOf } from '../target';
import { createTimeline } from '../timeline/createTimeline';
import type { OpenTrackHold } from '../timeline/trackHolds';
import type { TimelineOptions } from '../timeline/types';
import type {
  AnimationHandle, AnimationInfo, AnimationKind, Animator, DecayOptions, LiveAnimation, PhysicsHandle,
  PhysicsOptions, SpringOptions, TargetDecayOptions, TargetPhysicsOptions, TargetSpringOptions,
  TargetTweenOptions, TweenOptions,
} from '../types';
import type { ActiveAnimation, AnimationContext } from './context';
import { decayAsPhysics } from './decay';
import type { Handoffs } from './handoff/handoffs';
import { handOffPhysics, handOffTween } from './handoff/start';
import type { AnimatorClock } from './frame';
import { UNHELD } from './heirs';
import { startHold } from './holdAnimation';
import { startHoldRows } from './holdRows';
import { openHold } from './holds';
import { startOffsetPhysics } from './offsetPhysics';
import { startOffsetTween } from './offsetTween';
import { startPhysics } from './physicsAnimation';
import { timeScaleOf, type Table } from './table';
import { checkTweenMs, startTween } from './tweenAnimation';
import { createEmitter, type Emitter } from '@weasel-js/registry';

/** What {@link createAnimatorApi} needs of the animator around it. */
export interface ApiHost {
  ctx: AnimationContext;
  /** The runs handed to the compositor. */
  handoffs: Handoffs;
  table: Table;
  clock: AnimatorClock;
  hub: AnimatorEventHub;
  /** Whether an animation's own tick is running. */
  ticking(): boolean;
  /** Whether a frame is running, its ticks or the showing after them. */
  framing(): boolean;
  /** Runs a callback once the frame's ticks are done. */
  afterTicks(cb: () => void): void;
  subscribers: Pick<Emitter, 'subscribe'>;
  colorOverrides: ColorOverrideRegistry;
  trimOverrides: TrimOverrideRegistry;
  /** Stops the frame loop, once everything is canceled and its targets are shown at rest. */
  halt(): void;
}

/** Gives every animation holding `key` the pause and time scale `pace` answers for it. */
function eachUnder(
  table: Table, key: string, pace: (a: ActiveAnimation) => [paused: boolean, timeScale: number],
): void {
  for (const a of table.under(key)) table.pace(a, ...pace(a));
}

function liveRows(table: Table): LiveAnimation[] {
  const rows: LiveAnimation[] = [];
  for (const a of table.animations.values()) {
    // Ended this frame, it stays on the table until the frame's ticks are done, but runs no more.
    if (a.ended || a.finishing) continue;
    rows.push({
      ...table.infoOf(a),
      paused: a.paused,
      timeScale: a.timeScale,
      elapsed: table.clockOf(a),
      ...(a.compositor ? { compositor: true as const } : {}),
      ...(a.progress ? { progress: a.progress(table.clockOf(a)) } : {}),
    });
  }
  return rows;
}

function startTimeline(host: ApiHost, o: TimelineOptions, watchDirection: Emitter['subscribe']): ReturnType<Animator['timeline']> {
  const { ctx, table, hub } = host;
  const id = ctx.nextId();
  const info = (): AnimationInfo | undefined => {
    const a = table.animations.get(id);
    return a && table.infoOf(a);
  };
  // A seek or an edit between frames shows its targets before it returns, as it calls a track's
  // `onTick`: an export that seeks and renders each frame draws the pose it seeked to.
  const hold: OpenTrackHold = (target, value, weight, axes, fixed, composite) => {
    const s = stateOf(target);
    const show = (): void => { if (!host.framing()) ctx.targets.showNow(s); };
    const held = openHold(ctx, { target: s, value, weight, axes, fixed, composite, onError: (error) => ctx.fail(id, error) });
    show();
    return {
      touch() { held.touch(); show(); },
      leave(commit) { held.leave(commit); show(); },
    };
  };
  return createTimeline(table.register, id, o, {
    get watched() { return hub.watched; },
    fire: (track, path, event, lateBy) => {
      const animation = info();
      if (animation) hub.emit({ type: 'fire', animation, track, path: path.slice(), event, lateBy });
    },
    lap: (lap) => {
      const animation = info();
      if (animation) hub.emit({ type: 'lap', animation, lap });
    },
  }, hold, table.direction, () => {
    const a = table.animations.get(id);
    return a ? { paused: a.heldPaused, timeScale: a.heldScale } : UNHELD;
  }, watchDirection);
}

/** The animator's public surface over its table, clock, and primitives. */
export function createAnimatorApi(host: ApiHost): Animator {
  const { ctx, table, clock, hub, handoffs } = host;
  const { animations } = table;
  const directionChanged = createEmitter();
  const createSupervisor = supervisors({
    nextId: ctx.nextId,
    issued: ctx.issued,
    atEnd: ctx.atEnd,
    ahead: ctx.ahead,
    starting: ctx.starting,
    register: table.register,
    cancelStartsOnError: table.cancelStartsOnError,
    finish: table.finish,
    sleep: ctx.sleep,
    adopt: table.adopt,
    afterTicks: host.afterTicks,
    rateOf: (id) => {
      const a = animations.get(id);
      return a && !clock.paused && clock.timeScale !== 0 ? table.rateOf(a) : 0;
    },
  });

  const physics = <T,>(
    o: PhysicsOptions<T> | TargetPhysicsOptions<T>,
    kind: AnimationKind = 'physics',
  ): PhysicsHandle<T> => (o.target
    ? ctx.claim(() => handOffPhysics(handoffs, o, kind) ?? startOffsetPhysics(ctx, o, kind))
    : startPhysics(ctx, o, kind));

  const api: Animator = {
    tween: <T,>(o: TweenOptions<T> | TargetTweenOptions<T>): AnimationHandle => {
      checkTweenMs(o.ms);
      return o.target ? ctx.claim(() => handOffTween(handoffs, o) ?? startOffsetTween(ctx, o)) : startTween(ctx, o);
    },
    spring: <T,>(o: SpringOptions<T> | TargetSpringOptions<T>): AnimationHandle => physics<T>(o, 'spring'),
    decay: <T,>(o: DecayOptions<T> | TargetDecayOptions<T>): AnimationHandle =>
      physics<T>(decayAsPhysics(o), 'decay'),
    physics,
    hold: (o) => ctx.claim(() => startHold(ctx, o)),
    holdRows: (o) => ctx.claim(() => startHoldRows(ctx, o)),
    // The handle's own cancel: an id alone may name another animator's animation.
    cancel: (handle, o) => handle.cancel(o),
    cancelKey: (key) => table.cancelByKey(key),
    cancelAll: () => {
      // Halted before the reports and the last show, which may start what needs the next frame.
      table.cancelAll(() => {
        clock.frameT = null;
        host.halt();
        ctx.targets.show();
        if (ctx.targets.resting) ctx.wake();
        // No frame comes to let go of what the cancels left, so it goes now.
        ctx.targets.releaseDeparted();
        ctx.codec.sweep();
      });
    },
    isActive: (key) => {
      for (const a of key == null ? animations.values() : table.under(key)) if (!a.ended && !a.finishing) return true;
      return false;
    },
    canMove(target) {
      const s = stateOf(target);
      return !s.closed && !ctx.targets.elsewhere(s as never);
    },
    isTicking: host.ticking,
    pause: () => { handoffs.settle(); clock.paused = true; handoffs.retime(); },
    resume: () => { handoffs.settle(); clock.paused = false; handoffs.retime(); },
    isPaused: () => clock.paused,
    setTimeScale: (s) => {
      const scale = timeScaleOf(s);
      handoffs.settle();
      if ((scale < 0) === (clock.timeScale < 0)) clock.timeScale = scale;
      else {
        table.turn(() => { clock.timeScale = scale; });
        directionChanged.emit();
      }
      handoffs.retime();
    },
    timeScale: () => clock.timeScale,
    playbackDirection: table.direction,
    pauseKey: (key) => eachUnder(table, key, (a) => [true, a.timeScale]),
    resumeKey: (key) => eachUnder(table, key, (a) => [false, a.timeScale]),
    setTimeScaleByKey: (key, s) => {
      const scale = timeScaleOf(s);
      eachUnder(table, key, (a) => [a.paused, scale]);
    },
    loop: (factory, loopOpts) => createLoop(createSupervisor, table.watchCompletion, factory, loopOpts),
    tweenLoop: (tweenLoopOpts) => createTweenLoop(api, createSupervisor, table.watchCompletion, tweenLoopOpts),
    stagger: ((items, delay, factory, staggerOpts) =>
      createStagger(
        api,
        createSupervisor,
        table.watchCompletion,
        items,
        delay,
        factory as never,
        staggerOpts,
      )) as Animator['stagger'],
    timeline: (o: TimelineOptions) => startTimeline(host, o, directionChanged.subscribe),
    colorOverrides: host.colorOverrides,
    trimOverrides: host.trimOverrides,
    onTick: (cb) => host.subscribers.subscribe(cb),
    keepAlive: (onCancel) => {
      const sup = createSupervisor({ kind: 'keepAlive' });
      if (onCancel) sup.setOnCancel(onCancel);
      return () => sup.cancel();
    },
    watch: (listener) => hub.add(listener),
    live: () => liveRows(table),
  };
  return api;
}
