import type { AnimationHandle, Animator } from '@weasel-js/animator';

/** How a watched animation ended: finished, canceled, interrupted by another claiming its key, or broken by a throw. */
export type WatchedEnd = 'end' | 'cancel' | 'interrupt' | 'error';

/**
 * Starts an animation with `start` and calls `ended` once it is over, however it ends: finished, canceled,
 * interrupted, or broken by a throw, which `how` says. One a start listener ended before `start` answered is
 * reported as this returns. `unwatch` stops listening. A `start` that throws reports nothing.
 */
export function startWatched<H extends AnimationHandle>(
  animator: Pick<Animator, 'watch'>,
  start: () => H,
  ended: (how: WatchedEnd) => void,
): { handle: H; unwatch: () => void } {
  let id: AnimationHandle['id'] | undefined;
  const early = new Map<AnimationHandle['id'], WatchedEnd>();
  const unwatch = animator.watch(({ type, animation }) => {
    if (type !== 'end' && type !== 'cancel' && type !== 'interrupt' && type !== 'error') return;
    if (id === undefined) {
      if (!early.has(animation.id)) early.set(animation.id, type);
    } else if (animation.id === id) over(type);
  });
  const over = (how: WatchedEnd): void => {
    unwatch();
    ended(how);
  };
  let handle: H;
  try {
    handle = start();
  } catch (error) {
    unwatch();
    throw error;
  }
  id = handle.id;
  const how = early.get(id);
  if (how !== undefined) over(how);
  return { handle, unwatch };
}
