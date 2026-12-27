import { useLatest } from '@weasel-js/core';
import { useNotified } from '@weasel-js/react';
import { useContext, useEffect, useSyncExternalStore } from 'react';
import { useLabCommandsOptional } from '../lab/LabContext';
import { ClockRegistryContext, TrialClockContext } from './contexts';
import type { ClockedMix, TrialClock, TrialClockHandle } from './trialClock';

const NO_SUBSCRIBE = () => () => {};

/**
 * A trial's clock: `trialId`'s, else the one of the trial this renders inside
 * (none for a trial that declares none), else, outside every trial, the lab's
 * focused trial's, else the lab's own. `null` when there is none,
 * and for a `trialId` of `null`, which subscribes to no clock.
 * Re-renders on rate, seek and loop changes, never per frame — read `elapsed`
 * per frame through {@link useClockFrame}.
 */
export function useTrialClock(trialId?: string | null): TrialClock | null {
  const clock = useTrialClockHandle(trialId)?.clock ?? null;
  useNotified(clock);
  return clock;
}

/**
 * The blits mix the trial's `clock.mix` made, resolved as {@link useTrialClock};
 * `null` when it declares none. Probe it per frame inside {@link useClockFrame}
 * or a `timed` layer, which run after the mix has followed the clock.
 */
export function useTrialMix<M extends ClockedMix = ClockedMix>(trialId?: string | null): M | null {
  const handle = useTrialClockHandle(trialId);
  // Starting the run over can make its mix again.
  const mix = () => handle?.mix ?? null;
  return useSyncExternalStore(handle?.clock.subscribe ?? NO_SUBSCRIBE, mix, mix) as M | null;
}

/** The handle behind {@link useTrialClock}, resolved the same way; re-renders
 *  only when which handle that is changes. */
export function useTrialClockHandle(trialId?: string | null): TrialClockHandle | null {
  const registry = useContext(ClockRegistryContext);
  const trial = useContext(TrialClockContext);
  const own = typeof trial === 'symbol' ? null : trial;
  const lab = useLabCommandsOptional();
  // The registry answers for a named trial, and outside every trial; anything else is settled here, and hears no trial
  // come or go.
  const asked = typeof trialId === 'string' || (trialId === undefined && trial === null);
  const answers = asked ? registry : null;
  function resolve() {
    if (!asked) return trialId === null ? null : own;
    if (trialId !== undefined && trialId !== null) return answers?.get(trialId) ?? null;
    const focused = lab?.focusedTrialId;
    return (focused ? answers?.get(focused) : null) ?? answers?.shared ?? null;
  }
  useSyncExternalStore(answers?.subscribe ?? NO_SUBSCRIBE, resolve, resolve);
  return resolve();
}

/**
 * Run `fn` after each frame a clock moves, with its `elapsed` and `pass`,
 * outside React's render — for a renderer that draws imperatively, or text that
 * changes every frame written into a ref. The clock is resolved as
 * {@link useTrialClock}, so a lab-level readout follows one too.
 */
export function useClockFrame(
  fn: (elapsed: number, pass: number) => void,
  trialId?: string | null,
): void {
  const handle = useTrialClockHandle(trialId);
  const latest = useLatest(fn);
  useEffect(
    () => handle?.onFrame((elapsed, pass) => latest.current(elapsed, pass)),
    [handle, latest],
  );
}
