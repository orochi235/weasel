import { tweenPose, type PoseAnimationAdapter } from '../poseHelpers';
import { defaultMotionMs } from '../motionMs';
import { setPoseInstant } from './instantPose';
import { overlayAdapter } from './overlayAdapter';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { AnimationHandle, Animator, KeyEasing } from '@weasel-js/animator';

/** How nodes enter and leave. `enterFrom` derives the pose a new node starts
 *  at, given where it belongs; `exitTo` derives the pose a departing node
 *  animates to before it is actually removed. Omit either to leave that
 *  transition instant. */
export interface LifecycleAnimation<TPose> {
  /** Pose to animate the new object FROM at insert. */
  enterFrom?: (final: TPose) => TPose;
  /** Pose to animate the existing object TO at remove. */
  exitTo?: (current: TPose) => TPose;
  /** Default: 200ms, or none under `prefers-reduced-motion`. */
  ms?: number;
  easing?: KeyEasing;
  geometry?: PoseDescriptor<TPose>;
}

/** The part of an adapter `animateLifecycle` reads and wraps. The adapter `sceneToAdapter` and
 *  `useSceneAdapter` build is one. */
export interface LifecycleAdapter<TNode extends { id: string }, TPose> extends PoseAnimationAdapter<TPose> {
  insertNode(node: TNode, index?: number): void;
  removeNode(id: string): void;
}

/** Wrap an adapter so inserts and removals animate — the scene-graph
 *  equivalent of CSS enter/leave transitions. The result is the adapter it
 *  was given, with `insertNode` and `removeNode` replaced. */
export function animateLifecycle<
  TNode extends { id: string },
  TPose,
  A extends LifecycleAdapter<TNode, TPose> = LifecycleAdapter<TNode, TPose>,
>(
  adapter: A & LifecycleAdapter<TNode, TPose>,
  animator: Animator,
  opts: LifecycleAnimation<TPose>,
): A {
  /** Each node whose exit is running, with what ends that exit and removes the node at once. */
  const leaving = new Map<string, () => void>();

  return overlayAdapter(adapter, {
    insertNode(object: TNode, index?: number): void {
      // A node back before its exit ended replaces the one leaving, which the adapter still holds.
      leaving.get(object.id)?.();
      adapter.insertNode(object, index);
      if (!opts.enterFrom) return;
      const final = adapter.getPose(object.id);
      const start = opts.enterFrom(final);
      // A pose target shows the start pose itself; without one it has to be written.
      const written = !adapter.poseTarget?.(object.id, opts.geometry);
      if (written) setPoseInstant(adapter, object.id, start);
      try {
        tweenPose(animator, adapter, {
          id: object.id,
          from: start,
          to: final,
          ms: opts.ms ?? defaultMotionMs(),
          easing: opts.easing,
          geometry: opts.geometry,
          recordOp: false,
        });
      } catch (error) {
        if (written) setPoseInstant(adapter, object.id, final);
        throw error;
      }
    },
    removeNode(id: string): void {
      if (!opts.exitTo) {
        adapter.removeNode(id);
        return;
      }
      if (leaving.has(id)) return;
      let handle: AnimationHandle | undefined;
      const target = adapter.poseTarget?.(id, opts.geometry);
      const home = target?.committed();
      const current = adapter.getPose(id);
      const restore = (): void => {
        if (target) target.commit(home as TPose);
        else setPoseInstant(adapter, id, current);
      };
      let unwatch = (): void => {};
      const remove = (): void => {
        if (leaving.get(id) !== removeNow) return;
        leaving.delete(id);
        unwatch();
        // The exit pose was only for show: the node is removed as it stood, so undo restores that.
        restore();
        adapter.removeNode(id);
      };
      const removeNow = (): void => {
        remove();
        handle?.cancel();
      };
      // Ids canceled before the tween call returned its handle, as a start listener can.
      const early = new Set<AnimationHandle['id']>();
      // A canceled tween never calls onDone, and the node still has to go.
      unwatch = animator.watch((event) => {
        if (event.type !== 'cancel' && event.type !== 'interrupt') return;
        if (!handle) early.add(event.animation.id);
        else if (event.animation.id === handle.id) remove();
      });
      leaving.set(id, removeNow);
      try {
        handle = tweenPose(animator, adapter, {
          id,
          to: opts.exitTo(current),
          ms: opts.ms ?? defaultMotionMs(),
          easing: opts.easing,
          geometry: opts.geometry,
          recordOp: false,
          onDone: remove,
        });
      } catch (error) {
        leaving.delete(id);
        unwatch();
        throw error;
      }
      if (early.has(handle.id)) remove();
    },
  });
}
