import { useEffect, useState, type RefObject } from 'react';
import { createStepRepeat, REPEAT_DELAY_MS, REPEAT_EVERY_MS, type StepRepeat } from '@weasel-js/ui-input';
import { useKitSetting, useLatest } from '@weasel-js/react';
import type {} from '../../kitSettings';

type StepKey = 'ArrowUp' | 'ArrowDown';

/**
 * A held stepper: {@link createStepRepeat} timed by `numberField.repeatDelayMs` and `repeatEveryMs`. `spin`
 * steps and `spent` says a key has nowhere left to go; each is read through its ref at the moment of the step. The hold ends on release, or when the window loses focus.
 */
export function useStepRepeat(
  spin: RefObject<(key: StepKey) => void>,
  spent: RefObject<(key: StepKey) => boolean>,
): Pick<StepRepeat<StepKey>, 'start' | 'stop'> {
  const delayMs = useLatest(useKitSetting('numberField.repeatDelayMs') ?? REPEAT_DELAY_MS);
  const everyMs = useLatest(useKitSetting('numberField.repeatEveryMs') ?? REPEAT_EVERY_MS);
  const [hold] = useState(() => {
    const repeat = createStepRepeat<StepKey>((k) => spin.current(k), (k) => spent.current(k), {
      get delayMs() { return delayMs.current; },
      get everyMs() { return everyMs.current; },
    });
    // A release made in another window never reaches the button, so leaving the window ends the hold.
    const stop = (): void => {
      window.removeEventListener('blur', stop);
      repeat.stop();
    };
    const start = (k: StepKey): void => {
      stop();
      window.addEventListener('blur', stop);
      repeat.start(k);
    };
    return { start, stop };
  });
  useEffect(() => hold.stop, [hold]);
  return hold;
}
