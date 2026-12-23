import type { Animator } from '@weasel-js/animator';
import { defaultMotionMs } from '../motionMs';
import { tweenPose, type PoseAnimationAdapter } from '../poseHelpers';
import { startWatched } from '../watchedStart';
import type { LifecycleAdapter, LifecycleAnimation } from './animateLifecycle';
import { setPoseInstant } from './instantPose';
import { lifetimeOf, writingWhile } from './lifetime';

/** An entrance written to the adapter frame by frame, which therefore does not hold the node's own pose. */
interface WrittenEntrance<TPose> {
  /** The pose the node was inserted at. */
  readonly final: TPose;
  readonly alive: () => boolean;
  stop(): void;
}

/** The nodes one `animateLifecycle` is showing in. */
export interface Entrances<TPose> {
  /** Show node `id`, just inserted, in from `enterFrom` of its pose. */
  start(id: string, enterFrom: (final: TPose) => TPose): void;
  /** The entrance being written for `id`, if any. One shown through a pose target writes nothing, so has none. */
  written(id: string): { readonly final: TPose } | undefined;
  /** End the entrance being written for `id`, leaving it where it is. */
  end(id: string): void;
}

export function createEntrances<TNode extends { id: string }, TPose>(
  adapter: LifecycleAdapter<TNode, TPose>,
  animator: Animator,
  opts: LifecycleAnimation<TPose>,
): Entrances<TPose> {
  const entering = new Map<string, WrittenEntrance<TPose>>();

  const tween = (over: PoseAnimationAdapter<TPose>, id: string, from: TPose, to: TPose) => tweenPose(animator, over, {
    id, from, to,
    ms: opts.ms ?? defaultMotionMs(),
    easing: opts.easing,
    geometry: opts.geometry,
    recordOp: false,
  });

  function write(id: string, from: TPose, final: TPose): void {
    const entrance: WrittenEntrance<TPose> = { final, alive: lifetimeOf(adapter, id), stop: () => {} };
    const drop = (): void => { if (entering.get(id) === entrance) entering.delete(id); };
    const gone = (): void => { drop(); entrance.stop(); };
    const written = writingWhile(adapter, entrance.alive, gone);
    setPoseInstant(adapter, id, from);
    entering.set(id, entrance);
    try {
      const { handle, unwatch } = startWatched(animator, () => tween(written, id, from, final), drop);
      entrance.stop = () => { unwatch(); handle.cancel(); };
    } catch (error) {
      drop();
      setPoseInstant(adapter, id, final);
      throw error;
    }
    // A start listener can have removed or replaced the node.
    if (entering.get(id) !== entrance) entrance.stop();
  }

  return {
    start(id, enterFrom) {
      const final = adapter.getPose(id);
      const from = enterFrom(final);
      if (adapter.poseTarget?.(id, opts.geometry)) tween(adapter, id, from, final);
      else write(id, from, final);
    },
    written(id) {
      const entrance = entering.get(id);
      return entrance?.alive() ? entrance : undefined;
    },
    end(id) {
      const entrance = entering.get(id);
      entering.delete(id);
      entrance?.stop();
    },
  };
}
