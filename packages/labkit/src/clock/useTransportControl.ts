import { useEffect, useReducer, useSyncExternalStore } from 'react';
import { useTrialClock, useTrialClockHandle } from './hooks';
import { type TransportControl, transportControl } from './transportControl';
import { type TransportHold, transportHoldOf } from './transportHold';

const NO_SUBSCRIBE = () => () => {};
const NO_HOLD: TransportHold = { speed: 1, backward: false, touched: false };

/**
 * The transport control over a trial's clock, resolved as {@link useTrialClock};
 * `null` when there is none. Re-renders on every frame the clock moves, and each
 * action that moves the clock or its speed or direction marks the clock as worked by hand. A `trialId` of `null`
 * resolves no clock, for a caller that needs the control only some of the time.
 */
export function useTransportControl(trialId?: string | null): TransportControl | null {
  const clock = useTrialClock(trialId);
  const handle = useTrialClockHandle(trialId);
  const [, frame] = useReducer((n: number) => n + 1, 0);
  useEffect(() => handle?.onFrame(frame), [handle]);

  const hold = clock ? transportHoldOf(clock) : null;
  const heldNow = () => hold?.get() ?? NO_HOLD;
  const held = useSyncExternalStore(hold?.subscribe ?? NO_SUBSCRIBE, heldNow, heldNow);
  if (!clock || !hold) return null;
  const control = transportControl(clock, held, hold.set, hold.touch, handle?.restart);
  type Act = 'play' | 'pause' | 'toggle' | 'setSpeed' | 'stepSpeed' | 'setBackward' | 'seek';
  // Built from the hold as it stands when called, so another transport's change since this render is kept.
  const touching =
    <K extends Act>(name: K) =>
    (...args: Parameters<TransportControl[K]>): void => {
      const state = () => [
        clock.rate,
        clock.ramping,
        clock.elapsed,
        clock.pass,
        hold.get(),
        hold.chosen(),
      ];
      const was = state();
      const now = transportControl(clock, hold.get(), hold.set, hold.touch, handle?.restart);
      (now[name] as (...a: Parameters<TransportControl[K]>) => void)(...args);
      if (state().some((v, i) => !Object.is(v, was[i]))) hold.touch();
    };
  return {
    ...control,
    play: touching('play'),
    pause: touching('pause'),
    toggle: touching('toggle'),
    setSpeed: touching('setSpeed'),
    stepSpeed: touching('stepSpeed'),
    setBackward: touching('setBackward'),
    seek: touching('seek'),
  };
}
