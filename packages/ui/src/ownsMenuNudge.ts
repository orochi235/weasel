import { isElement, pressedElementOf } from '@weasel-js/gestures';

/** Whether a focused control uses the reorder arrow to operate its own menu. */
export function ownsMenuNudge(event: KeyboardEvent, direction: -1 | 1): boolean {
  const target = pressedElementOf(event);
  return isElement(target) && (target.matches('select')
    || (direction === 1 && target.getAttribute('role') === 'combobox'));
}
