import type { AnimationHandle } from '@weasel-js/animator';
import { after } from '@weasel-js/registry';
import { interruptNode, trackItem, untrackItem } from './liveTransitions';
import type { TweenJob } from './transitionTweens';

/** What each item of one transition has running: its tweens, its pending delay, and its live-item entry. */
export interface ItemRuns {
  /** Run `fn` after `ms`, unless item `i` is stopped first. */
  wait(i: number, ms: number, fn: () => void): void;
  /**
   * After `delayMs`, unless `canceled()` by then, build item `i`'s jobs with `prepare` (null: it
   * has gone), interrupt other transitions on its node and start them, calling `onDone` once every
   * one has finished. A job stopped short of its
   * end from outside (`animator.cancelKey`, `cancelAll`, a tick that threw) stops the item
   * through `stops[i]`, as an interrupt, since that job will never finish.
   */
  launch(
    i: number, prepare: () => readonly TweenJob[] | null, delayMs: number, canceled: () => boolean, onDone: () => void,
  ): void;
  /** Register item `i` as waiting to run on its node. */
  track(i: number): void;
  untrack(i: number): void;
  /** Cancel item `i`'s delay and tweens, and untrack it. */
  stop(i: number): void;
}

/**
 * Item runs for the transition created `order`th, whose item `i` tweens under `keys[i]`, and
 * stops through `stops[i]` when another transition starting on its node interrupts it.
 */
export function createItemRuns(
  animator: object,
  keys: readonly string[],
  stops: readonly (() => void)[],
  order: number,
): ItemRuns {
  /** Each item's running tweens; `gone` once the animator has stopped one itself. */
  const handles = new Map<number, Array<{ handle: AnimationHandle | null; gone: boolean }>>();
  const pendingDelays = new Map<number, () => void>();
  const untrack = (i: number): void => untrackItem(animator, keys[i], stops[i]);
  const runs: ItemRuns = {
    wait(i, ms, fn) {
      pendingDelays.set(i, after(ms, () => {
        pendingDelays.delete(i);
        fn();
      }));
    },
    launch(i, prepare, delayMs, canceled, onDone) {
      const spawn = (): void => {
        if (canceled()) return;
        const jobs = prepare();
        // `prepare` emits `start`, whose listener may have interrupted the item.
        if (!jobs || canceled()) return;
        let jobsLeft = jobs.length;
        const jobDone = (): void => {
          if (--jobsLeft === 0) onDone();
        };
        interruptNode(animator, keys[i], { stop: stops[i], order });
        const list = handles.get(i) ?? [];
        handles.set(i, list);
        for (const job of jobs) {
          const run: { handle: AnimationHandle | null; gone: boolean } = { handle: null, gone: false };
          list.push(run);
          // A finished tween stays on the animator's table until its frame is done, so a chained
          // one starting from this `onDone` under the same key retires it, as a cancel: gone first.
          try {
            run.handle = job(() => {
              run.gone = true;
              jobDone();
            }, () => {
              if (run.gone) return;
              // Marked first: the stop below cancels this item's handles, and this one is already off the table.
              run.gone = true;
              stops[i]();
            });
          } catch (err) {
            // The animator refuses a value it cannot tween (a custom tween with no interpolate, over
            // neither a number nor numeric axes): drop the item as an interrupt, or it never ends.
            console.error(`d3Bind.transition: a tween could not start for item ${i}; dropping it`, err);
            run.gone = true;
            stops[i]();
            break;
          }
          // Stopped while this one started: it may have missed that stop's cancel, and the rest never start.
          if (handles.get(i) !== list) {
            run.handle?.cancel();
            break;
          }
        }
      };
      // A delay callback may have interrupted the item already, its teardown finding no timer to clear.
      if (canceled()) return;
      if (delayMs > 0) runs.wait(i, delayMs, spawn);
      else spawn();
    },
    track: (i) => trackItem(animator, keys[i], stops[i], order),
    untrack,
    stop(i) {
      pendingDelays.get(i)?.();
      pendingDelays.delete(i);
      const list = handles.get(i) ?? [];
      handles.delete(i);
      for (const run of list) {
        if (!run.gone) {
          run.gone = true;
          run.handle?.cancel();
        }
      }
      untrack(i);
    },
  };
  return runs;
}
