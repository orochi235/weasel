import type { NodeId, PoseDescriptor, Scene } from '@weasel-js/core';
import type { Animator, EasingFn } from '@weasel-js/animator';
import { transitionCancelKey } from './cancelKey';
import { createTransitionHandle, type StageSettings } from './transitionHandle';
import { createTransitionProgress, type TransitionProgress } from './transitionProgress';
import { createStageRemoval } from './transitionRemoval';
import { createItemRuns, type ItemRuns } from './transitionRuns';
import { customTweenJob, holdJob, poseTweenJob, type TweenJob } from './transitionTweens';
import type { D3Transition } from './types';

interface TransitionCtx<TData, TPose> {
  scene: Scene<unknown, string, TPose>;
  animator: Animator;
  geometry: PoseDescriptor<TPose>;
  ids: readonly NodeId[];
  data: readonly TData[];
  /** Each node's pose before the join, shared by the selection and every one filtered from it.
   *  The first transition to start on a node takes its entry, so a later one tweens from where
   *  the node stands. */
  priorPoses: Map<NodeId, TPose>;
  /** `scene.incarnation` of each id when the selection was made: the nodes
   *  this transition belongs to, as opposed to later ones reusing an id. */
  incarnations: ReadonlyMap<NodeId, number | undefined>;
  name: string;
}

/** One transition in a chain, as the transition chained after it sees it. */
interface Stage {
  /** The first transition in this one's chain. */
  root: Stage;
  schedule(deferReady?: boolean): void;
  /** Run `fn` once item `i` has finished this transition. Never runs if the
   *  transition or the item is interrupted, before or after. */
  whenItemDone(i: number, fn: () => void, defer?: boolean): void;
  interrupt(): void;
  /** Stop item `i` in this transition and every one chained after it, as if
   *  it had finished without running what waits on it; `interrupted`, as an interrupt. */
  cancelItem(i: number, interrupted?: boolean): void;
  /** Whether item `i` was dropped from this transition: interrupted, lost, or canceled. */
  dropped(i: number): boolean;
}

/**
 * A transition is *lazy*: tweens don't spawn until `.end()` is called on it or
 * on a transition chained to it. The first transition to start on a node after
 * its join tweens it from `priorPoses[id]` → the joined pose (or its `.pose()`
 * target), and takes that entry; any other tweens from wherever the node stands,
 * and only when it has a `.pose()`. {@link transitionCancelKey} names its tweens.
 */
export function createTransition<TData, TPose>(
  ctx: TransitionCtx<TData, TPose>,
): D3Transition<TData, TPose> {
  return makeStage(ctx, null, { duration: 250, easing: undefined }).handle;
}

/** Where the first transition on a node after its join tweens it: from its prior pose, by
 *  default to its joined one. */
interface Seed<TPose> {
  from: TPose;
  joined: TPose;
}

/**
 * The first transition on a node after its join heads by default for the post-join pose: take
 * the node's prior pose, record the joined one, then write the prior pose before any tween
 * spawns, or non-delayed tweens flash one frame of the joined pose and delayed ones hold it for
 * the whole delay. The writes are one batch, one undo entry: a scene subscriber hears them only
 * once all have landed, so none can reach a node it replaced in between.
 */
function seedFromPoses<TPose>(
  scene: Scene<unknown, string, TPose>,
  ids: readonly NodeId[],
  priorPoses: Map<NodeId, TPose>,
  present: (i: number) => boolean,
): Map<NodeId, Seed<TPose>> {
  const seeds = new Map<NodeId, Seed<TPose>>();
  const taken: NodeId[] = [];
  ids.forEach((id, i) => {
    const from = priorPoses.get(id);
    if (from === undefined || !present(i)) return;
    taken.push(id);
    // One already at its prior pose, as an exiting node is, has no move to make.
    const joined = scene.get(id)!.pose;
    if (from !== joined) seeds.set(id, { from, joined });
  });
  scene.batch('d3Bind.transition', () => {
    for (const [id, { from }] of seeds) scene.setPose(id, from);
    for (const id of taken) priorPoses.delete(id);
  });
  return seeds;
}

/** Whether the first transition on these nodes would tween one: some node waiting to be
 *  seeded stands somewhere other than its prior pose. */
function seedsAny<TPose>(
  scene: Scene<unknown, string, TPose>,
  ids: readonly NodeId[],
  priorPoses: ReadonlyMap<NodeId, TPose>,
  present: (i: number) => boolean,
): boolean {
  return ids.some((id, i) => {
    const from = priorPoses.get(id);
    return from !== undefined && present(i) && from !== scene.get(id)!.pose;
  });
}

/** Throws where a transition would tween a pose with no `lerp` to tween it by. */
function refuseWithoutLerp(geometry: PoseDescriptor<unknown>): void {
  if (geometry.lerp) return;
  throw new Error(
    'd3Bind.transition: its pose descriptor has no `lerp` — pass `poseDescriptor` with one in D3BindOptions',
  );
}

/**
 * Where item `i` tweens its pose. A node this transition seeded goes from its prior pose to its
 * `.pose()`, or to the joined pose without one; any other from where it stands to its `.pose()`,
 * if any.
 */
function itemEnds<TData, TPose>(
  ctx: TransitionCtx<TData, TPose>,
  i: number,
  poseFn: ((d: TData, i: number) => TPose) | null,
  seeds: ReadonlyMap<NodeId, Seed<TPose>>,
  active: () => boolean,
): { from: TPose; to: TPose | undefined } | null {
  const id = ctx.ids[i];
  const target = poseFn ? poseFn(ctx.data[i], i) : undefined;
  if (!active()) return null;
  const seed = seeds.get(id);
  const here = ctx.scene.get(id)!.pose;
  if (!seed) return { from: here, to: target };
  // An older transition still moving the node through this one's delay has moved it off the
  // seed: start from where it stands, as d3 reads a start value when the item starts.
  return { from: here, to: target ?? seed.joined };
}

/** Item `i`'s tweens: its pose, when it has somewhere to go, and every custom tween; `lost`
 *  says the node has left the scene, and stops a tween writing to it. */
function itemJobs<TData, TPose>(
  ctx: TransitionCtx<TData, TPose>,
  settings: StageSettings<TData, TPose>,
  i: number,
  ends: { from: TPose; to: TPose | undefined },
  active: () => boolean,
  lost: () => boolean,
): readonly TweenJob[] | null {
  const { scene, animator, name } = ctx;
  const id = ctx.ids[i];
  const d = ctx.data[i];
  const jobs: TweenJob[] = [];
  if (ends.to !== undefined) {
    jobs.push(poseTweenJob(animator, settings, transitionCancelKey(scene, name, id), ends.from, ends.to, ctx.geometry.lerp!, (pose) => {
      if (!lost()) scene.setPose(id, pose);
    }));
  }
  for (const ct of settings.tweens) {
    const from = ct.from(d, i);
    if (!active()) return null;
    const to = ct.to(d, i);
    if (!active()) return null;
    jobs.push(customTweenJob(
      animator, settings, transitionCancelKey(scene, name, id, ct.name), ct, from, to,
      (value) => { if (!lost()) ct.apply(d, id, value); },
    ));
  }
  // With nothing to tween, the item still lasts its duration, as a d3 transition does, unless its node leaves.
  if (jobs.length === 0) jobs.push(holdJob(animator, settings, transitionCancelKey(scene, name, id), () => void lost()));
  return jobs;
}

/** Item `i`'s delay in ms, 0 or more. A delay function answering `NaN` is warned of and starts
 *  the item at once: by now the transition is running, too late to refuse it. */
function itemDelay<TData>(delay: ((d: TData, i: number) => number) | null, d: TData, i: number): number {
  if (!delay) return 0;
  const ms = delay(d, i);
  if (Number.isNaN(ms)) {
    console.warn(`d3Bind.transition.delay: the delay function answered NaN for item ${i}; starting it at once`);
    return 0;
  }
  return Math.max(0, ms);
}

/** Whether item `i`'s node is still the one its join bound, not removed or replaced under its id. */
function presentIn<TData, TPose>(ctx: TransitionCtx<TData, TPose>, i: number): boolean {
  const token = ctx.scene.incarnation(ctx.ids[i]);
  return token !== undefined && token === ctx.incarnations.get(ctx.ids[i]);
}

/** Run each of a child stage's `count` items once its `parent` finishes it. An item the parent
 *  dropped before the child existed never reached it through `cancelItem`, so it is dropped here. */
function queueBehind(parent: Stage, child: Stage, count: number, run: (i: number) => void, defer: boolean): void {
  for (let i = 0; i < count; i++) {
    if (parent.dropped(i)) child.cancelItem(i);
    else parent.whenItemDone(i, () => run(i), defer);
  }
}

/** `fn()`, or null once item `i` is dropped through `drop` because it threw: a delay or pose
 *  callback that throws drops its item, as an interrupt does, so the rest still run and end. */
function orDrop<T>(i: number, drop: (i: number) => void, fn: () => T): T | null {
  try {
    return fn();
  } catch (err) {
    console.error(`d3Bind.transition: a callback threw for item ${i}; dropping it`, err);
    drop(i);
    return null;
  }
}

/** How one transition runs item `i`: its delay, then its tweens, unless it was dropped or its node lost on the way. */
function createItemRunner<TData, TPose>(
  ctx: TransitionCtx<TData, TPose>,
  settings: StageSettings<TData, TPose>,
  progress: TransitionProgress,
  runs: ItemRuns,
  root: () => Stage,
  seeds: () => ReadonlyMap<NodeId, Seed<TPose>>,
): { runItem(i: number): void } {
  /** The scene can lose a node mid-tween (an undo, any outside `remove`), or
   *  swap in another under the same id. Stop the item through the whole chain,
   *  so neither a tween nor a pending `.remove()` touches the id again. */
  const lost = (i: number): boolean => {
    if (presentIn(ctx, i)) return false;
    root().cancelItem(i);
    return true;
  };
  const interrupt = (i: number): void => root().cancelItem(i, true);
  const finishItem = (i: number): void => progress.finish(i, () => runs.untrack(i));
  const runItem = (i: number): void => {
    const active = (): boolean => !progress.canceled && !progress.done(i) && !lost(i);
    if (!active()) return;
    const delayMs = orDrop(i, interrupt, () => itemDelay(settings.delay, ctx.data[i], i));
    if (delayMs === null || !active()) return;

    const start = (): void => {
      if (!active()) return;
      runs.claim(i, active);
      if (!active()) return;
      if (!orDrop(i, interrupt, () => { progress.start(); return true; }) || !active()) return;
      const jobs = orDrop(i, interrupt, () => {
        const ends = itemEnds(ctx, i, settings.pose, seeds(), active);
        return ends && itemJobs(ctx, settings, i, ends, active, () => lost(i));
      });
      if (jobs && active()) runs.launch(i, jobs, () => finishItem(i));
    };
    if (delayMs > 0) runs.wait(i, delayMs, start);
    else start();
  };
  return { runItem };
}

/** Each transition's creation order, which decides which of two on a node interrupts the other. */
let nextOrder = 0;

function makeStage<TData, TPose>(
  ctx: TransitionCtx<TData, TPose>,
  parent: Stage | null,
  inherited: { duration: number; easing: EasingFn | undefined },
): { handle: D3Transition<TData, TPose>; stage: Stage } {
  const { scene, ids, priorPoses, name } = ctx;
  const settings: StageSettings<TData, TPose> = {
    duration: inherited.duration, easing: inherited.easing, delay: null, pose: null, tweens: [], remove: false,
  };
  const progress = createTransitionProgress(ids.length);
  const children: Stage[] = [];
  let scheduled = false;
  /** The nodes this transition is the first to start on since their join. */
  let seeds = new Map<NodeId, Seed<TPose>>();
  const keys = ids.map((id) => transitionCancelKey(scene, name, id));
  // Interrupted on a node: this transition and those chained after it, not a sibling chained off the same one.
  const stops = ids.map((_, i) => (): void => {
    if (presentIn(ctx, i)) stage.cancelItem(i, true);
    else stage.root.cancelItem(i);
  });
  const runs = createItemRuns(ctx.animator, keys, stops, nextOrder++);

  const present = (i: number): boolean => presentIn(ctx, i);
  const canSeed = (i: number): boolean => !progress.done(i) && present(i);
  const { runItem } = createItemRunner(ctx, settings, progress, runs, () => stage.root, () => seeds);

  const removal = createStageRemoval(scene, ids, {
    cancelItem: (i) => stage.root.cancelItem(i),
    whenItemDone: (i, fn) => stage.whenItemDone(i, fn),
    dropped: (i) => progress.dropped(i),
    present,
  });
  const armRemoval = (): void => {
    if (!progress.canceled) removal.arm();
  };

  const stage: Stage = {
    root: undefined as unknown as Stage,
    schedule(deferReady = false) {
      if (scheduled || progress.ended) return;
      // Before anything changes, so a refused transition can be started again and refused again.
      if (!parent && seedsAny(scene, ids, priorPoses, canSeed)) refuseWithoutLerp(ctx.geometry as PoseDescriptor<unknown>);
      if (parent) {
        // Can refuse, and schedules its children, this one among them.
        parent.schedule();
        if (scheduled || progress.ended) return;
      }
      scheduled = true;
      for (let i = 0; i < ids.length; i++) {
        if (!progress.done(i)) runs.track(i);
      }
      // Seed writes notify subscribers, which may interrupt the tracked items.
      if (!parent) {
        try {
          seeds = seedFromPoses(scene, ids, priorPoses, canSeed);
        } catch (err) {
          for (let i = 0; i < ids.length; i++) runs.untrack(i);
          scheduled = false;
          throw err;
        }
      }
      if (progress.ended) return;
      if (settings.remove) armRemoval();
      if (parent) queueBehind(parent, stage, ids.length, runItem, deferReady);
      else for (let i = 0; i < ids.length; i++) runItem(i);
      progress.settle();
      for (const child of children) child.schedule();
    },
    whenItemDone(i, fn, defer = false) {
      progress.whenDone(i, fn, defer);
    },
    interrupt() {
      progress.cancel(() => {
        for (let i = 0; i < ids.length; i++) runs.stop(i);
        removal.releaseAll();
      });
      for (const child of children) child.interrupt();
    },
    cancelItem(i, interrupted = false) {
      if (progress.drop(i, interrupted)) runs.stop(i);
      removal.release(ids[i]);
      for (const child of children) child.cancelItem(i, interrupted);
      progress.settle();
    },
    dropped: (i) => progress.dropped(i),
  };
  stage.root = parent ? parent.root : stage;

  const handle = createTransitionHandle(settings, {
    on: progress.on,
    pose: () => refuseWithoutLerp(ctx.geometry as PoseDescriptor<unknown>),
    chain() {
      const next = makeStage(ctx, stage, { duration: settings.duration, easing: settings.easing });
      children.push(next.stage);
      if (progress.canceled) next.stage.interrupt();
      // Already in flight: queue behind it now, but let the caller finish
      // configuring before an item whose turn has already come runs.
      else if (scheduled && !progress.ended) next.stage.schedule(true);
      return next.handle;
    },
    interrupt: () => stage.interrupt(),
    // Armed at once, not at schedule, so a join reclaiming a node before a lazy chain's end() still
    // cancels its removal there.
    remove: armRemoval,
    end() {
      stage.schedule();
      return progress.end;
    },
  });
  return { handle, stage };
}
