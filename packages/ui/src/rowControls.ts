import { useLayoutEffect, type KeyboardEvent, type RefObject } from 'react';
import { CONTROL_SELECTOR, focusedControlOwnsKey, isEditableTarget } from '@weasel-js/gestures';
import { arrowDir } from '@weasel-js/ui-input';
import { isRendered } from './isRendered';
import { inlineDirection } from './useRovingTabIndex';

/** What can make an element a control, or give one a tab stop. */
const CONTROL_ATTRS = ['tabindex', 'role', 'href', 'contenteditable'];

/**
 * While `on`, keeps the controls in `root`'s control cells, those `cells` selects, out of the tab order: the row is the
 * list's one tab stop. It watches the document, since a control can mount, or take its tab stop back, in a render of
 * its own that the list has no part in.
 */
export function useUntabbedControls(on: boolean, root: RefObject<HTMLElement | null>, cells: string): void {
  useLayoutEffect(() => {
    const el = root.current;
    if (!on || !el) return undefined;
    const untab = () => {
      for (const cell of el.querySelectorAll(cells)) {
        for (const c of cell.querySelectorAll(CONTROL_SELECTOR)) {
          // Setting the same value again would be a change to watch, without end.
          if (c.getAttribute('tabindex') !== '-1') c.setAttribute('tabindex', '-1');
        }
      }
    };
    untab();
    const watch = new MutationObserver(untab);
    watch.observe(el, { childList: true, subtree: true, attributeFilter: CONTROL_ATTRS });
    return () => { watch.disconnect(); };
  });
}

/** Left, Right and Escape in a grid row's control cell: from the row's own cell, the arrow toward the controls
 *  enters them; from a control, the arrows step across them, and back out to the row's cell past the first.
 *  In a list whose rows run across (`across: 'vertical'`, a horizontal list) Down and Up do this instead.
 *  A control that edits its own value with the arrows (a text field, a slider, a select) keeps them; Escape still leaves it.
 *  An arrow held with Alt, Ctrl, Meta, or Shift is left to the browser, as `useRovingTabIndex` leaves it.
 *  A control that is disabled, inert, or not drawn is passed over.
 *  Returns whether focus moved into the controls or along them. */
export function walkControls(
  e: KeyboardEvent<HTMLElement>, controlCell: HTMLElement, target: HTMLElement, onTarget: boolean,
  across: 'horizontal' | 'vertical' = 'horizontal',
): boolean {
  const controls = Array.from(controlCell.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))
    .filter((c) => !c.matches(':disabled') && c.closest('[hidden], [inert]') === null && isRendered(c));
  const by = arrowDir(e.key, { orientation: across, dir: inlineDirection(e.currentTarget) });
  if (by !== 0 && (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)) return false;
  if (onTarget) {
    if (by !== 1 || !controls[0]) return false;
    e.preventDefault();
    controls[0].focus();
    return true;
  }
  if (by !== 0 && (isEditableTarget(e.target) || focusedControlOwnsKey(e.nativeEvent, controlCell))) return false;
  e.preventDefault();
  const at = controls.findIndex((c) => c.contains(e.target as Node));
  if (by === 1) controls[at + 1]?.focus();
  else if (by === -1 && at > 0) controls[at - 1]?.focus();
  else target.focus();
  return true;
}
