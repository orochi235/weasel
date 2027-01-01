/**
 * A pose run: poses published per frame, committed once.
 *
 * The frames go to `scene.overrides` — the ephemeral table a drag publishes
 * to — so an edge follows a node the run is moving, and the whole run lands as
 * one undo entry when it settles.
 *
 * **A node another gesture owns is pinned, not driven.** The run publishes
 * through a hold of its own, so an override it did not put there belongs to
 * somebody else — a drag, a resize. It never writes that id, never commits it,
 * and hands it to `step` as pinned so the producer can hold its neighbors
 * against it.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useLatest, useVisibleRaf, type VisibleRaf } from '@weasel-js/react';
import { samePoseValue } from 'core/scene/poseWrites/poseSnapshot';
import type { NodeId, PoseHold, Scene } from '../../core/scene/types';

/** What a producer is told before it is asked for a frame. */
export interface PoseRunCtx<TPose> {
  /** Nodes another gesture is moving, and the pose each is drawn at. The run
   *  will not write these, so a producer holds them fixed. */
  pinned: ReadonlyMap<NodeId, TPose>;
  /** Frames this run has produced, starting at 0. */
  frame: number;
}

/** One frame of a run. */
export interface PoseRunStep<TPose> {
  /** Where the nodes it drives are this frame — the whole picture, not a
   *  delta. An id the frame omits stops being published, which is how a node
   *  leaves the run's hands. */
  poses: Iterable<readonly [NodeId, TPose]>;
  /** Whether the run is finished. The frame is published either way, and a
   *  finished run commits. */
  done: boolean;
}

/** Options for `usePoseRun`. Read fresh each frame, so they may change mid-run. */
export interface UsePoseRunOptions<TPose> {
  scene: Scene<unknown, string, TPose>;
  /** Called once per frame while running, for that frame's poses. */
  step: (ctx: PoseRunCtx<TPose>) => PoseRunStep<TPose>;
  /** The undo entry's name. Default `'Layout'`. */
  label?: string;
  /** How many nodes the commit wrote. Fires after the ops land. */
  onCommit?: (moved: number) => void;
  /** Writes of the caller's own, made inside the commit's batch so they
   *  share its undo entry. `finished` is false when `stop` cut the run short
   *  of where `step` was taking it. */
  commitWith?: (finished: boolean) => void;
  /** Clock injection, for tests. Defaults to `requestAnimationFrame`. */
  requestFrame?: (cb: (t: number) => void) => number;
  cancelFrame?: (handle: number) => void;
}

/** Controls for a pose run. Stable for the life of the component. */
export interface PoseRun {
  /** Begin a new run, counting frames from 0. Idempotent while running. */
  start(): void;
  /** Finish now: commit what is published, then drop the overrides. */
  stop(): void;
  /** Abandon: drop the overrides and write nothing, like a canceled drag. */
  cancel(): void;
  isRunning(): boolean;
}

/** Whether a run may write `id`'s pose: the one rule for the frame it shows
 *  and the commit it makes, so a node locked mid-run stops moving at once
 *  rather than snapping back when the run lands. */
function mayWrite<TPose>(scene: Scene<unknown, string, TPose>, id: NodeId, pinned: ReadonlyMap<NodeId, unknown>): boolean {
  return scene.get(id) !== undefined && !scene.isLocked(id) && !pinned.has(id);
}

/** `step(ctx)`'s poses, read into `into`; `onThrow` runs before a throw from either goes on. */
function stepOrElse<TPose>(
  step: UsePoseRunOptions<TPose>['step'],
  ctx: PoseRunCtx<TPose>,
  into: Map<NodeId, TPose>,
  onThrow: () => void,
): boolean {
  try {
    const { poses, done } = step(ctx);
    into.clear();
    // `poses` may be lazy, so a generator's own throw arrives here rather than from `step`.
    for (const [id, pose] of poses) {
      into.set(id, pose);
    }
    return done;
  } catch (err) {
    onThrow();
    throw err;
  }
}

const NONE_PINNED: ReadonlyMap<NodeId, unknown> = new Map();

/** A hold, and the scene it was taken from. */
interface Held<TPose> { scene: Scene<unknown, string, TPose>; hold: PoseHold<TPose> }

/** One run, from `start` to whatever ends it. A tick or a hold belongs to
 *  the record it was made for, so nothing of an ended run reaches the next. */
interface Run<TPose> {
  /** The hold the run publishes through, and the scene it was taken from. */
  held: Held<TPose> | null;
  /** The last published frame's poses. */
  previews: Map<NodeId, TPose>;
  documentPoses: Map<NodeId, TPose>;
  /** Where the next frame is read, swapped into `previews` once published. */
  next: Map<NodeId, TPose>;
  frame: number;
  finished: boolean;
}

/** Let go of everything `run` holds. Safe to call more than once. */
function release<TPose>(run: Run<TPose>): void {
  const held = run.held;
  run.held = null;
  run.previews.clear();
  run.documentPoses.clear();
  run.next.clear();
  held?.hold.drop();
}

function holdForScene<TPose>(
  run: Run<TPose>, scene: Scene<unknown, string, TPose>, isCurrent: () => boolean,
): Held<TPose> | null {
  if (run.held?.scene === scene) return run.held;
  release(run);
  if (!isCurrent()) return null;
  return run.held = { scene, hold: scene.overrides.hold() };
}

/**
 * Drive node poses frame by frame through `scene.overrides`, committing them as
 * one undo entry when `step` reports done or `stop` is called. Idle until
 * `start`; unmounting abandons the run without writing.
 */
export function usePoseRun<TPose>(opts: UsePoseRunOptions<TPose>): PoseRun {
  const optsRef = useLatest(opts);

  /** The run in progress, null when idle. */
  const current = useRef<Run<TPose> | null>(null);
  const mounted = useRef(false);
  const pendingStart = useRef(false);

  /** End `run` if it is still the current one: no more frames are asked for it. */
  const halt = (run: Run<TPose>, loop: VisibleRaf): void => {
    if (current.current !== run) return;
    current.current = null;
    loop.cancel();
  };

  const commit = (run: Run<TPose>, finished: boolean): void => {
    const scene = optsRef.current.scene;
    if (run.held && run.held.scene !== scene) {
      release(run);
      return;
    }
    const also = optsRef.current.commitWith;
    let moved = 0;
    try {
      if (run.previews.size > 0 || also !== undefined) {
        // A gesture may have taken a node, or a lock landed, since the last frame.
        const pinned = run.held?.hold.others() ?? NONE_PINNED;
        scene.batch(optsRef.current.label ?? 'Layout', () => {
          for (const [id, pose] of run.previews) {
            if (!mayWrite(scene, id, pinned)) continue;
            const before = scene.get(id);
            if (!before || !samePoseValue(run.documentPoses.get(id), before.pose)) continue;
            scene.setPose(id, pose);
            if (scene.get(id)?.pose !== before?.pose) moved++;
          }
          also?.(finished);
        });
      }
    } finally {
      release(run);
    }
    optsRef.current.onCommit?.(moved);
  };

  const tick = (loop: VisibleRaf): void => {
    const run = current.current;
    if (!mounted.current || run === null) return;
    const held = holdForScene(run, optsRef.current.scene, () => current.current === run);
    if (held === null) return;
    const { scene, hold } = held;
    const pinned = hold.others();
    // A producer that throws ends the run as a cancel would, not left running with no frame coming.
    const done = stepOrElse(optsRef.current.step, { pinned, frame: run.frame }, run.next, () => { halt(run, loop); release(run); });
    // `step` or its poses may have stopped, canceled or restarted the run: its frame is discarded, never published into the next.
    if (current.current !== run) return;
    const pinnedNow = hold.others();
    run.documentPoses.clear();
    for (const id of run.next.keys()) {
      const node = scene.get(id);
      if (!node || scene.isLocked(id) || pinnedNow.has(id)) run.next.delete(id);
      else run.documentPoses.set(id, node.pose);
    }
    [run.previews, run.next] = [run.next, run.previews];
    run.frame++;
    run.finished = done;
    hold.set(run.previews);
    // So may a listener told of the frame.
    if (current.current !== run) return;
    if (done) {
      halt(run, loop);
      commit(run, true);
      return;
    }
    loop.request();
  };

  // The gate defaults an absent clock to `requestAnimationFrame` itself, so
  // these pass straight through rather than being defaulted twice.
  const loop = useVisibleRaf((_time, loop) => { tick(loop); }, {
    phase: 'update',
    requestFrame: opts.requestFrame,
    cancelFrame: opts.cancelFrame,
  });

  useLayoutEffect(() => {
    const run = current.current;
    if (run?.held && run.held.scene !== opts.scene) release(run);
  }, [opts.scene]);

  const begin = (): void => {
    if (current.current) return;
    current.current = { held: null, previews: new Map(), documentPoses: new Map(), next: new Map(), frame: 0, finished: false };
    loop.request();
  };

  useLayoutEffect(() => {
    mounted.current = true;
    if (pendingStart.current) {
      pendingStart.current = false;
      begin();
    }
    return () => {
      mounted.current = false;
      // Teardown is not a decision: an unmounted run abandons its frames
      // rather than writing them. Not running once unmounted, so the `start`
      // a remount makes (StrictMode's, an Activity shown again) runs.
      const run = current.current;
      current.current = null;
      loop.cancel();
      if (run) release(run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop]);

  return useMemo<PoseRun>(() => ({
    start() {
      if (mounted.current) begin();
      else pendingStart.current = true;
    },
    stop() {
      pendingStart.current = false;
      const run = current.current;
      if (!run) return;
      halt(run, loop);
      commit(run, run.finished);
    },
    cancel() {
      pendingStart.current = false;
      const run = current.current;
      if (!run) return;
      halt(run, loop);
      release(run);
    },
    isRunning: () => current.current !== null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [loop]);
}
