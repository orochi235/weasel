/**
 * The animator a render worker runs. An animation is code, so it crosses the way a node function
 * does: the worker module registers each program under a key, and the page plays it by that key.
 * Its time comes from the page with each frame, so it moves only while the page's frame loop runs.
 */
import { createHostedAnimator, type AnimationHandle, type Animator } from '@weasel-js/animator';
import type { Scene } from '../../core/scene/types';
import type { AnimationOp, FrameTime } from './protocol';
import { getOwn } from '@weasel-js/registry';

/** An animator call the worker has taken in, at the time the page made it, or the mark of a resume. */
export type TakenAnimation = { at: FrameTime; op: AnimationOp; resumed?: undefined } | { at: FrameTime; resumed: true; op?: undefined };

/** What a worker animation is handed: the worker's animator, the worker's copy of the scene,
 *  and the `params` the page played it with. */
export interface WorkerAnimationContext {
  animator: Animator;
  scene: Scene<unknown, string, unknown>;
  params: unknown;
}

/** One program the page can play by its key. Return the handle of what it started, so the page
 *  can cancel, pause or rescale it; a program that starts several returns the one to steer, or
 *  none, and the page steers them by the keys it gave them.
 *
 *  A play the page cancels before it is sent — by the handle's `cancel` or by `cancelAll`, both
 *  queued with it for the same frame — never runs its program, whatever that program would have
 *  started or changed: every run it would have begun, and any edit it would have made to the scene. */
export type WorkerAnimation = (ctx: WorkerAnimationContext) => AnimationHandle | void;

export interface WorkerAnimations {
  /** The paint overrides the walk lays over the nodes. */
  readonly animator: Animator;
  /** Take the frame's time, which {@link advance} reaches once its calls are applied. */
  at(time: FrameTime | undefined): void;
  /** Apply every call in order, each at the time the page made it: the animator reaches that time first, calls made
   *  at one time sharing one step, as a frame's would. A call made on the page's timeline before where the animator
   *  stands (one held for a scene that was refused) applies where it stands; one made on another timeline than the
   *  frame's applies at the frame's start. A `resumed` mark says the time up to the next step went unseen. Answers
   *  the error of each call that failed. */
  run(calls: readonly (TakenAnimation | AnimationOp)[], scene: Scene<unknown, string, unknown>): unknown[];
  /** Advance to the frame's time. */
  advance(): void;
  /** How many runs the page can still steer by id: each one played and not yet ended. */
  live(): number;
  /** Cancel every run and clear the paint overrides, for a host that stops. */
  dispose(): void;
}

export function createWorkerAnimations(
  programs: Readonly<Record<string, WorkerAnimation>>,
  requestFrame: () => void,
): WorkerAnimations {
  let now = 0;
  /** The frame's time, which `advance` reaches. */
  let target: FrameTime | undefined;
  /** The last time the animator was brought to, on either timeline. */
  let reached: FrameTime | undefined;
  let following = false;
  // On a clock, the clock's next move brings the next frame: one asked for inside a follow would
  // only ask again at the same time.
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => { if (!following) requestFrame(); } });
  const { animator } = hosted;
  const handles = new Map<number, AnimationHandle>();
  /** The page's ids for each run, by the animator's id on its handle: a program may hand back one run to several plays. */
  const pageIds = new Map<number, Set<number>>();
  /** Run `animationId` stopped: no page id on it steers anything now. */
  const forget = (animationId: number) => {
    for (const id of pageIds.get(animationId) ?? []) handles.delete(id);
    pageIds.delete(animationId);
  };
  /** Runs that stopped while their program was still starting them. */
  let stoppedDuringPlay: Set<number> | null = null;
  animator.watch((e) => {
    if (e.type !== 'end' && e.type !== 'cancel' && e.type !== 'interrupt' && e.type !== 'error') return;
    stoppedDuringPlay?.add(e.animation.id);
    forget(e.animation.id);
  });
  const one = (id: number, fn: (h: AnimationHandle) => void) => {
    const h = handles.get(id);
    if (h) fn(h);
  };
  const apply = (op: AnimationOp, scene: Scene<unknown, string, unknown>): void => {
    switch (op.op) {
      case 'play': {
        const program = getOwn(programs, op.key);
        if (!program) throw new Error(`weasel render worker: no animation registered as "${op.key}"`);
        const stopped = new Set<number>();
        stoppedDuringPlay = stopped;
        let handle: AnimationHandle | void;
        try { handle = program({ animator, scene, params: op.params }); } finally { stoppedDuringPlay = null; }
        if (!handle || stopped.has(handle.id)) return;
        handles.set(op.id, handle);
        let ids = pageIds.get(handle.id);
        if (!ids) pageIds.set(handle.id, ids = new Set());
        ids.add(op.id);
        return;
      }
      case 'cancel': one(op.id, (h) => { h.cancel(); forget(h.id); }); handles.delete(op.id); return;
      case 'pause': one(op.id, (h) => h.pause()); return;
      case 'resume': one(op.id, (h) => h.resume()); return;
      case 'scale': one(op.id, (h) => h.setTimeScale(op.scale)); return;
      case 'cancelKey': animator.cancelKey(op.key); return;
      case 'pauseKey': animator.pauseKey(op.key); return;
      case 'resumeKey': animator.resumeKey(op.key); return;
      case 'cancelAll': animator.cancelAll(); handles.clear(); pageIds.clear(); return;
      case 'pauseAll': animator.pause(); return;
      case 'resumeAll': animator.resume(); return;
      case 'scaleAll': animator.setTimeScale(op.scale);
    }
  };
  /** Bring the animator to `time`: the page's time never backward, a clock's wherever it went. */
  const reach = (time: FrameTime): void => {
    if (reached && sameTime(reached, time)) return;
    if ('time' in time) {
      if (reached && 'time' in reached && time.time < reached.time) { now = reached.time; return; }
      reached = time;
      now = time.time;
      hosted.tick(now);
      return;
    }
    reached = time;
    now = time.elapsed;
    following = true;
    try { hosted.follow(time.elapsed, time.rate); } finally { following = false; }
  };
  return {
    animator,
    at(time) {
      if (!time) return;
      target = time;
      // What `now` reads for a call with no time of its own.
      now = 'time' in time ? time.time : time.elapsed;
    },
    run(calls, scene) {
      const failed: unknown[] = [];
      for (const call of calls) {
        try {
          if (typeof call.op === 'string') { apply(call as AnimationOp, scene); continue; }
          const taken = call as TakenAnimation;
          const { at } = taken;
          // On another timeline than the frame's (the clock came or went since), it applies where the frame starts.
          const onFrameTimeline = !target || ('time' in at) === ('time' in target);
          if (taken.resumed) {
            // The step to the resume charges nothing for the time before it.
            hosted.resumed();
            if (onFrameTimeline) reach(at);
            continue;
          }
          if (onFrameTimeline) reach(at);
          apply(taken.op, scene);
        } catch (e) { failed.push(e); }
      }
      return failed;
    },
    live: () => handles.size,
    dispose() {
      try {
        hosted.dispose();
      } finally {
        handles.clear();
        pageIds.clear();
      }
    },
    advance() {
      if (!target) return hosted.tick(now);
      // Each frame steps, even where a call already brought the animator to its time: what that call started takes
      // its first value here. Never back on the page's timeline.
      if ('time' in target && reached && 'time' in reached && target.time < reached.time) return hosted.tick(now);
      reached = undefined;
      reach(target);
    },
  };
}

const sameTime = (a: FrameTime, b: FrameTime): boolean => ('time' in a
  ? 'time' in b && a.time === b.time
  : !('time' in b) && a.elapsed === b.elapsed && a.rate === b.rate);
