import type { KeyboardEvent } from 'react';
import { CONTROL_SELECTOR, focusedControlOwnsKey, isEditableTarget } from '@weasel-js/gestures';
import { arrowDir } from '@weasel-js/ui-input';
import { inlineDirection } from './useRovingTabIndex';

/** Takes the controls in a row's control cell out of the tab order: the row is the list's one tab stop. */
export function untabControls(cell: ParentNode): void {
  for (const c of cell.querySelectorAll(CONTROL_SELECTOR)) c.setAttribute('tabindex', '-1');
}

/** Left, Right and Escape in a grid row's control cell: from the row's own cell, the arrow toward the controls
 *  enters them; from a control, the arrows step across them, and back out to the row's cell past the first.
 *  In a list whose rows run across (`across: 'vertical'`, a horizontal list) Down and Up do this instead.
 *  A control that edits its own value with the arrows (a text field, a slider, a select) keeps them; Escape still leaves it.
 *  An arrow held with Alt, Ctrl, Meta, or Shift is left to the browser, as `useRovingTabIndex` leaves it.
 *  Returns whether focus moved into the controls or along them. */
export function walkControls(
  e: KeyboardEvent<HTMLElement>, controlCell: HTMLElement, target: HTMLElement, onTarget: boolean,
  across: 'horizontal' | 'vertical' = 'horizontal',
): boolean {
  const controls = Array.from(controlCell.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))
    .filter((c) => !c.matches(':disabled'));
  const by = arrowDir(e.key, { orientation: across, dir: inlineDirection(e.currentTarget) });
  if (by !== 0 && (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)) return false;
  if (onTarget) {
    if (by !== 1 || !controls[0]) return false;
    e.preventDefault();
    controls[0].focus();
    return true;
  }
  if (by !== 0 && (isEditableTarget(e.target) || focusedControlOwnsKey(e.nativeEvent))) return false;
  e.preventDefault();
  const at = controls.findIndex((c) => c.contains(e.target as Node));
  if (by === 1) controls[at + 1]?.focus();
  else if (by === -1 && at > 0) controls[at - 1]?.focus();
  else target.focus();
  return true;
}
