import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type {
  AnimationHandle, Animator, HoldHandle, SpringPresetName, StaggerDelay, StaggerOptions,
} from '@weasel-js/animator';
import { springPose, type PoseAnimationAdapter } from './poseHelpers';
import { startWatched } from './watchedStart';

/** Options for `staggerSpringPose`: the items and their delays, each item's destination, and
 *  the spring tuning. `cancelKey` and `label` belong to the stagger as a whole; each item's
 *  spring keeps its own `pose:<id>` key. */
export interface StaggerSpringPoseOptions<TItem, TPose> extends StaggerOptions {
  /** Each is a node id, or carries one in a string `id` field. */
  items: readonly TItem[];
  delay: StaggerDelay;
  to: (item: TItem, index: number) => TPose;
  /**
   * Where each item's move appears to start. On an adapter with `poseTarget` the item is shown
   * there from the call, through its delay, by a hold that its spring takes over; canceled while
   * it waits, the hold commits where it stands, as a canceled spring does. Elsewhere the item
   * starts there once its delay is over. Nothing is written there. Default: the pose on screen as
   * each item's spring starts.
   */
  from?: (item: TItem, index: number) => TPose;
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
  /** As `SpringPoseOptions.rewind`, for each item's spring. */
  rewind?: boolean;
}

function itemId(item: unknown): string {
  if (item != null && typeof item === 'object' && 'id' in item) {
    const id = (item as { id: unknown }).id;
    if (typeof id === 'string') return id;
  }
  if (typeof item === 'string' || typeof item === 'number') return String(item);
  throw new Error(
    'staggerSpringPose: each item must either be a primitive (string/number) ' +
      'or have a string `id` field. Otherwise pose ids would collide.',
  );
}

/** `springPose` for each of `items`, started `delay` apart as `animator.stagger` counts it. */
export function staggerSpringPose<TItem, TPose>(
  animator: Animator,
  adapter: PoseAnimationAdapter<TPose>,
  opts: StaggerSpringPoseOptions<TItem, TPose>,
): AnimationHandle {
  const items = [...opts.items];
  const ids = items.map(itemId);
  const froms = opts.from ? items.map((item, i) => opts.from!(item, i)) : null;
  const waiting = new Map<number, HoldHandle>();
  const letGo = (end: (hold: HoldHandle) => void): void => {
    const holds = [...waiting.values()];
    waiting.clear();
    for (const hold of holds) end(hold);
  };
  const start = (): AnimationHandle => animator.stagger(items, opts.delay).each(
    (item, i) => {
      waiting.get(i)?.release({ commit: false });
      waiting.delete(i);
      return springPose(animator, adapter, {
        id: ids[i]!,
        to: opts.to(item, i),
        from: froms?.[i],
        preset: opts.preset,
        stiffness: opts.stiffness,
        damping: opts.damping,
        mass: opts.mass,
        geometry: opts.geometry,
        recordOp: opts.recordOp,
        opLabel: opts.opLabel,
        rewind: opts.rewind,
      });
    },
    { cancelKey: opts.cancelKey, label: opts.label },
  );
  if (!froms) return start();
  try {
    ids.forEach((id, i) => {
      const target = adapter.poseTarget?.(id, opts.geometry);
      if (target) waiting.set(i, animator.hold({ target, value: froms[i]!, label: 'stagger from' }));
    });
    // The stagger ending with items still waiting was canceled; their holds go with it.
    return startWatched(animator, start, () => letGo((hold) => hold.cancel())).handle;
  } catch (error) {
    // It never ran, so nothing it showed is committed.
    letGo((hold) => hold.release({ commit: false }));
    throw error;
  }
}
