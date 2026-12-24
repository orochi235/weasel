import type { AnimationHandle, Animator } from '@weasel-js/animator';
import { interruptNode, trackItem, untrackItem } from './liveTransitions';
import type { TweenJob } from './transitionTweens';

/** What each item of one transition has running: its tweens, its pending delay, and its live-item entry. */
export interface ItemRuns {
  /** Run `fn` after `ms`, unless item `i` is stopped first. */
  wait(i: number, ms: number, fn: () => void): void;
  /** Claim the node and stop the runs it supersedes. */
  claim(i: number, active: () => boolean): void;
  /** Start an item's prepared jobs and finish once all of them finish. */
  launch(i: number, jobs: readonly TweenJob[], onDone: () => void): void;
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
  animator: Animator,
  keys: readonly string[],
  stops: readonly (() => void)[],
  order: number,
): ItemRuns {
  /** Each item's running tweens; `gone` once the animator has stopped one itself. */
  const handles = new Map<number, Array<{ handle: AnimationHandle | null; gone: boolean }>>();
  const pendingDelays = new Map<number, { handle: AnimationHandle | null }>();
  const untrack = (i: number): void => untrackItem(animator, keys[i], stops[i]);
  const runs: ItemRuns = {
    wait(i, ms, fn) {
      const wait: { handle: AnimationHandle | null } = { handle: null };
      pendingDelays.set(i, wait);
      let reachedEnd = false;
      const finish = (next: () => void): void => {
        if (pendingDelays.get(i) !== wait) return;
        pendingDelays.delete(i);
        next();
      };
      wait.handle = animator.tween({
        from: 0,
        to: 1,
        ms,
        onTick: (value) => { reachedEnd = ms < Infinity && value === 1; },
        onDone: () => finish(reachedEnd ? fn : stops[i]),
        onCancel: () => finish(stops[i]),
      });
      if (pendingDelays.get(i) !== wait) wait.handle.cancel();
    },
    claim: (i, active) => interruptNode(animator, keys[i], { stop: stops[i], order, active }),
    launch(i, jobs, onDone) {
      let jobsLeft = jobs.length;
      const jobDone = (): void => {
        if (--jobsLeft === 0) onDone();
      };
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
    },
    track: (i) => trackItem(animator, keys[i], stops[i], order),
    untrack,
    stop(i) {
      const wait = pendingDelays.get(i);
      pendingDelays.delete(i);
      wait?.handle?.cancel();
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
