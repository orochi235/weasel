import { useLayoutEffect, useState, type RefObject } from 'react';
import { createStepRepeat, REPEAT_DELAY_MS, REPEAT_EVERY_MS } from '@weasel-js/ui-input';
import { onPointerEnd } from '@weasel-js/gestures';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { useEditTarget } from '../../editTarget';
import type {} from '../../kitSettings';

export type StepKey = 'ArrowUp' | 'ArrowDown';

/** A held stepper, owned by the pointer that pressed it. */
export interface StepHold {
  /** Steps `key` and holds it until the pointer of press `down` is released or canceled, or its window loses focus.
   *  Nothing while another pointer holds a stepper. */
  start(key: StepKey, down: PointerEvent, button: HTMLButtonElement): void;
  /** Ends the hold if it is `pointerId`'s. */
  leave(pointerId: number): void;
}

/**
 * A held stepper: {@link createStepRepeat} timed by `numberField.repeatDelayMs` and `repeatEveryMs`. `spin`
 * steps and `spent` says a key has nowhere left to go; each is read through its ref at the moment of the step.
 * `disabled` are the keys whose buttons are: a hold ends with its button, which may never hear the release.
 */
export function useStepRepeat(
  spin: RefObject<(key: StepKey) => void>,
  spent: RefObject<(key: StepKey) => boolean>,
  disabled: Readonly<Record<StepKey, boolean>>,
): StepHold {
  const delayMs = useLatest(useKitSetting('numberField.repeatDelayMs') ?? REPEAT_DELAY_MS);
  const everyMs = useLatest(useKitSetting('numberField.repeatEveryMs') ?? REPEAT_EVERY_MS);
  const [hold] = useState(() => {
    let held: { key: StepKey; pointerId: number; button: HTMLButtonElement; touch: boolean; unlisten: () => void } | null = null;
    let cancelTouchDelay: (() => void) | undefined;
    const end = (): void => {
      cancelTouchDelay?.();
      cancelTouchDelay = undefined;
      held?.unlisten();
      held = null;
      repeat.stop();
    };
    const repeat = createStepRepeat<StepKey>((k) => spin.current(k), (k) => {
      const over = held === null || held.button.matches(':disabled') || spent.current(k);
      if (over) end();
      return over;
    }, {
      get delayMs() { return held?.touch ? everyMs.current : delayMs.current; },
      get everyMs() { return everyMs.current; },
    });
    return {
      end,
      endIf: (off: Readonly<Record<StepKey, boolean>>): void => {
        if (held !== null && off[held.key]) end();
      },
      start: (key: StepKey, down: PointerEvent, button: HTMLButtonElement): void => {
        const { pointerId } = down;
        if (held !== null && held.pointerId !== pointerId) return;
        end();
        if (button.matches(':disabled') || spent.current(key)) return;
        const touch = down.pointerType === 'touch';
        held = { key, pointerId, button, touch, unlisten: onPointerEnd(down, (event) => {
          const tap = cancelTouchDelay !== undefined && event?.type === 'pointerup'
            && event.composedPath().includes(button) && !button.matches(':disabled') && !spent.current(key);
          end();
          if (tap) spin.current(key);
        }) };
        if (!touch) {
          repeat.start(key);
          return;
        }
        cancelTouchDelay = after(delayMs.current, () => {
          cancelTouchDelay = undefined;
          if (button.matches(':disabled') || spent.current(key)) end();
          else repeat.start(key);
        });
      },
      leave: (pointerId: number): void => {
        if (held?.pointerId === pointerId) end();
      },
    };
  });
  const { ArrowUp, ArrowDown } = disabled;
  useLayoutEffect(() => hold.endIf({ ArrowUp, ArrowDown }), [hold, ArrowUp, ArrowDown]);
  useLayoutEffect(() => hold.end, [hold]);
  useEditTarget(hold.end);
  return hold;
}
