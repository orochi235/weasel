import { deepEqual } from '@weasel-js/registry';
import { createSetPoseOp } from 'core/ops/setPose';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { Op } from 'core/ops/types';
import type {
  AnimationHandle, Animator, KeyEasing, SpringPresetName,
} from '@weasel-js/animator';
import { checkTargetSpring, checkTargetTween, type Target } from '@weasel-js/animator';
import { lerp as lerpNumber } from '@weasel-js/geom';
import { writePoseTarget } from './poseTarget';
import { rewindingSpring, rewindingTween, type RewindingSpring, type RewindingTween } from './rewind';

export interface PoseAnimationHistory {
  /** The id of the last applied entry. */
  lastApplied(): string | undefined;
  isApplied(id: string): boolean;
  /** The number of applied history entries. */
  index(): number;
}

/** The part of an adapter `tweenPose` and `springPose` use. The adapter `sceneToAdapter` and
 *  `useSceneAdapter` build is one. */
export interface PoseAnimationAdapter<TPose> {
  /** The pose shown on screen, including any override. */
  getPose(id: string): TPose;
  setPose(id: string, pose: TPose): void;
  /** The stored pose, without display overrides, or undefined if the node is absent. */
  getDocumentPose?(id: string): TPose | undefined;
  /** The adapter’s default geometry for pose animation. */
  poseDescriptor?: PoseDescriptor<TPose>;
  applyOps?(ops: Op[], label: string): void;
  /** Lets a rewinding move follow its own history entry. */
  poseHistory?: PoseAnimationHistory;
  /** See `MoveAdapter.untracked`. */
  untracked?<T>(fn: () => T): T;
  /** See `MoveAdapter.poseTarget`. */
  poseTarget?(id: string, descriptor?: PoseDescriptor<TPose>): Target<TPose> | undefined;
}

/** Options for `tweenPose`. */
export interface TweenPoseOptions<TPose> {
  id: string;
  to: TPose;
  /** Where the move appears to start. Default: where the node is. Nothing is written there. */
  from?: TPose;
  ms: number;
  easing?: KeyEasing;
  /** Supplies the pose's axes, and its `lerp` is the path the move follows. Without one the
   *  adapter's own descriptor maps the pose and each axis travels in a straight line. */
  geometry?: PoseDescriptor<TPose>;
  /** When true (default), emit a transform op before the tween so undo
   *  restores the pre-animation pose. */
  recordOp?: boolean;
  /** Label for the recorded op. Default: `'animate'`. */
  opLabel?: string;
  /**
   * When true, a move undone mid-flight travels back to where it began, and one redone
   * mid-way back turns forward again, where by default the node comes to rest on the written
   * pose at once. `onDone` is called only when the move arrives at `to`. Needs an adapter with
   * `poseTarget`. Default false.
   */
  rewind?: boolean;
  onDone?: () => void;
}

/** Options for `springPose`. */
export interface SpringPoseOptions<TPose> {
  id: string;
  to: TPose;
  /** Where the move appears to start. Default: the pose on screen. Nothing is written there. */
  from?: TPose;
  preset?: SpringPresetName;
  stiffness?: number;
  damping?: number;
  mass?: number;
  /** Supplies the pose's axes. On an adapter with `poseTarget` the spring moves each axis on its
   *  own, so a `lerp` here does not bend the move; `tweenPose` follows one. Only an adapter
   *  without `poseTarget` springs along `lerp`. */
  geometry?: PoseDescriptor<TPose>;
  recordOp?: boolean;
  opLabel?: string;
  /** As `TweenPoseOptions.rewind`: undone mid-flight, it springs back to where it began from
   *  where it is, at the speed it has. */
  rewind?: boolean;
  onDone?: () => void;
}

/** The cancel key every move of node `id`'s pose shares. */
export const poseKey = (id: string): string => `pose:${id}`;

let rewinds = 0;

function recordTransformOp<TPose>(
  adapter: PoseAnimationAdapter<TPose>,
  opts: { id: string; to: TPose; recordOp?: boolean; opLabel?: string; rewind?: boolean },
  from: TPose,
): boolean {
  if (!(opts.recordOp ?? true) || !adapter.applyOps) return false;
  const { id, to, opLabel: label = 'animate' } = opts;
  // A rewinding move follows its own undo, so its entry never merges with another move's.
  const coalesceKey = opts.rewind ? `transform:${id}:rewind:${++rewinds}` : undefined;
  adapter.applyOps([createSetPoseOp<TPose>({ id, from, to, label, coalesceKey })], label);
  return true;
}

/** Where a move whose op is recorded goes: the pose the op left stored, which the scene may have rounded,
 *  for the move's own commit to leave alone. `opts.to` where the op moved nothing. */
function recordMove<TPose>(
  animator: Animator, adapter: PoseAnimationAdapter<TPose>, target: Target<TPose>, opts: Parameters<typeof recordTransformOp<TPose>>[1],
): { to: TPose; applied?: () => boolean } {
  if (!animator.canMove(target)) throw new Error('animator: this target is being moved by another animator');
  const before = target.committed();
  const history = opts.rewind && opts.recordOp !== false ? adapter.poseHistory : undefined;
  const previous = history?.lastApplied();
  if (opts.recordOp !== false && adapter.applyOps) {
    writePoseTarget(target, () => { recordTransformOp(adapter, opts, before); });
  }
  const id = history?.lastApplied();
  const after = target.committed();
  return {
    to: deepEqual(before, after) ? opts.to : after,
    applied: history && id !== undefined && id !== previous ? () => history.isApplied(id) : undefined,
  };
}

function frameLerp<TPose>(
  adapter: PoseAnimationAdapter<TPose>, geometry: PoseDescriptor<TPose> | undefined, name: string,
): NonNullable<PoseDescriptor<TPose>['lerp']> {
  const by = geometry ?? adapter.poseDescriptor ?? (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>);
  if (!by.lerp) throw new Error(`${name}: geometry has no lerp; supply geometry: { ..., lerp }`);
  return by.lerp;
}

function frameWriter<TPose>(
  adapter: PoseAnimationAdapter<TPose>, opts: Parameters<typeof recordTransformOp<TPose>>[1] & { from?: TPose },
) {
  const { id } = opts;
  const read = () => adapter.getDocumentPose ? adapter.getDocumentPose(id) : adapter.getPose(id);
  const document = read();
  const before = document === undefined ? adapter.getPose(id) : document;
  const start = opts.from ?? adapter.getPose(id);
  let stored: TPose | undefined = before;
  const write = (pose: TPose): void => {
    if (adapter.untracked) adapter.untracked(() => adapter.setPose(id, pose));
    else adapter.setPose(id, pose);
    stored = read();
  };
  let handle: AnimationHandle;
  const history = adapter.poseHistory;
  let recordedId: string | undefined;
  let recordedIndex = 0;
  return {
    start,
    record(animation: AnimationHandle): AnimationHandle {
      handle = animation;
      if (recordTransformOp(adapter, opts, before)) {
        const destination = read();
        if (history && !deepEqual(destination, before)) {
          recordedId = history.lastApplied();
          recordedIndex = history.index();
        }
        if (!deepEqual(destination, start)) write(start);
      }
      return handle;
    },
    tick(pose: TPose): void {
      const applied = recordedId === undefined || !history || history.index() >= recordedIndex || history.isApplied(recordedId);
      if (applied && deepEqual(read(), stored)) write(pose);
      else handle.cancel({ commit: false });
    },
  };
}

/**
 * Animate one node's pose to `to` over `ms`.
 *
 * On an adapter with `poseTarget`, the destination is committed as the move starts. A
 * scene-backed adapter shows the travel through the scene's pose overrides, so the document
 * holds `to` throughout and nothing is written per frame; a store with no overrides, behind
 * `createWrittenPoseTarget`, is written the pose on screen each frame and `to` as the move ends. Moves on one node add: a
 * second `tweenPose` bends the first toward its own destination and cancels nothing. They share
 * the key `pose:<id>` for `cancelKey`, `pauseKey`, and `isActive`.
 *
 * By default one transform op covering the whole move is recorded up front, so one undo
 * returns the node to where it started. Undone mid-flight, the node comes to rest on the
 * undone pose, or with `rewind` travels back to it.
 *
 * An adapter without `poseTarget`, and a pose its descriptor gives no axes for, keep the older
 * behavior: `setPose` is written each frame, and a new move on the node cancels the one running.
 */
export function tweenPose<TPose>(
  animator: Animator,
  adapter: PoseAnimationAdapter<TPose>,
  opts: TweenPoseOptions<TPose>,
): AnimationHandle {
  const cancelKey = poseKey(opts.id);
  const target = adapter.poseTarget?.(opts.id, opts.geometry);
  if (target) {
    const committed = target.committed();
    const lerp = opts.geometry?.lerp;
    const move: RewindingTween<TPose> = {
      target,
      from: opts.from ?? committed,
      to: opts.to,
      ms: opts.ms,
      easing: opts.easing,
      cancelKey,
      interrupt: false,
      interpolate: lerp && ((a, b, t) => lerp(a, b, t)),
      onDone: opts.onDone,
    };
    // The op goes ahead of the move, whose commit it must not find in place, so a move the
    // animator would refuse is refused before anything is written.
    checkTargetTween(target, move);
    const recorded = recordMove(animator, adapter, target, opts);
    move.to = recorded.to;
    return opts.rewind ? rewindingTween(animator, move, committed, recorded.applied) : animator.tween<TPose>(move);
  }
  const lerp = frameLerp(adapter, opts.geometry, 'tweenPose');
  const writer = frameWriter(adapter, opts);
  return writer.record(animator.tween<TPose>({
    from: writer.start,
    to: opts.to,
    ms: opts.ms,
    easing: opts.easing,
    cancelKey,
    interpolate: (a, b, t) => lerp(a, b, t),
    onTick: writer.tick,
    onDone: opts.onDone,
  }));
}

/**
 * `tweenPose` driven by a spring instead of a duration, with the same op recording.
 *
 * On an adapter with `poseTarget` it interrupts every move under `pose:<id>` and starts at
 * their velocity, from the pose on screen. Otherwise it falls back as `tweenPose` does.
 */
export function springPose<TPose>(
  animator: Animator,
  adapter: PoseAnimationAdapter<TPose>,
  opts: SpringPoseOptions<TPose>,
): AnimationHandle {
  const cancelKey = poseKey(opts.id);
  const target = adapter.poseTarget?.(opts.id, opts.geometry);
  if (target) {
    const committed = target.committed();
    const move: RewindingSpring<TPose> = {
      target,
      // Read ahead of the op: the spring starts from the pose on screen, wherever that commit
      // and the interrupted moves leave the committed one.
      from: opts.from ?? adapter.getPose(opts.id),
      to: opts.to,
      preset: opts.preset,
      stiffness: opts.stiffness,
      damping: opts.damping,
      mass: opts.mass,
      cancelKey,
      onDone: opts.onDone,
    };
    checkTargetSpring(target, move);
    const recorded = recordMove(animator, adapter, target, opts);
    move.to = recorded.to;
    return opts.rewind ? rewindingSpring(animator, move, committed, recorded.applied) : animator.spring<TPose>(move);
  }
  const lerp = frameLerp(adapter, opts.geometry, 'springPose');
  const writer = frameWriter(adapter, opts);
  // The spring integrates progress from 0 to 1, and lerp makes the pose from it.
  return writer.record(animator.spring<number>({
    from: 0,
    to: 1,
    preset: opts.preset,
    stiffness: opts.stiffness,
    damping: opts.damping,
    mass: opts.mass,
    cancelKey,
    interpolate: lerpNumber,
    onTick: (progress) => writer.tick(lerp(writer.start, opts.to, progress)),
    onDone: opts.onDone,
  }));
}
