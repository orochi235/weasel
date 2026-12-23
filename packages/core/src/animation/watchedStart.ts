import type { AnimationHandle, Animator } from '@weasel-js/animator';

/**
 * Starts an animation with `start` and calls `ended` once it is over, however it ends: finished, canceled,
 * interrupted, or broken by a throw. One a start listener ended before `start` answered is reported as this returns.
 * `unwatch` stops listening. A `start` that throws reports nothing.
 */
export function startWatched<H extends AnimationHandle>(
  animator: Pick<Animator, 'watch'>,
  start: () => H,
  ended: () => void,
): { handle: H; unwatch: () => void } {
  let id: AnimationHandle['id'] | undefined;
  const early = new Set<AnimationHandle['id']>();
  const unwatch = animator.watch(({ type, animation }) => {
    if (type !== 'end' && type !== 'cancel' && type !== 'interrupt' && type !== 'error') return;
    if (id === undefined) early.add(animation.id);
    else if (animation.id === id) over();
  });
  const over = (): void => {
    unwatch();
    ended();
  };
  let handle: H;
  try {
    handle = start();
  } catch (error) {
    unwatch();
    throw error;
  }
  id = handle.id;
  if (early.has(id)) over();
  return { handle, unwatch };
}
