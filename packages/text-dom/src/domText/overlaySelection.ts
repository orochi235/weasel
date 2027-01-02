/** The DOM selection inside the edit overlay, as character offsets and back, and handing focus back to the overlay. */

import { isEditableTarget } from '@weasel-js/gestures';
import type { StyledRun } from '@weasel-js/text';
import { domPositionToCharOffset, writeRuns, type OverlayRunBase } from './domRuns';
import { charRangeToDomPositions } from './domOffsets';
import { sourceText } from './overlayLines';
import { endsInHolder } from './overlayHolder';
import { docOf, focusedIn, selectedIn, selectionIn, withHosts } from '../ownDocument';
import type { TextEditSelection } from '../textEditTypes';

/** The length of the edit's text, excluding the browser's trailing caret holder. */
export function editTextLength(overlay: HTMLElement): number {
  const text = sourceText(overlay);
  return endsInHolder(overlay, text) ? text.length - 1 : text.length;
}

/**
 * Character offsets of the current DOM selection within `overlay`, or `null`
 * when there is no selection or it lies outside the overlay.
 */
export function readSelectionOffsets(overlay: HTMLElement): TextEditSelection | null {
  const sel = selectedIn(overlay);
  if (!sel) return null;
  const { range } = sel;
  // `Range` boundary points are already in document order; which of them the focus sits on gives the direction.
  const a = domPositionToCharOffset(overlay, range.startContainer, range.startOffset);
  const b = domPositionToCharOffset(overlay, range.endContainer, range.endOffset);
  const limit = editTextLength(overlay);
  const start = Math.min(a, b, limit);
  const end = Math.min(Math.max(a, b), limit);
  const backward = start < end && sel.focusNode === range.startContainer && sel.focusOffset === range.startOffset;
  return backward ? { start, end, backward } : { start, end };
}

/** Put the DOM selection on the characters `[start, end)` of `overlay`, its focus at `start` when `backward`. */
export function selectOffsets(overlay: HTMLElement, { start, end, backward }: TextEditSelection): void {
  const limit = editTextLength(overlay);
  selectShown(overlay, { start: Math.min(start, limit), end: Math.min(end, limit), backward });
}

/** `selectOffsets` over everything the overlay shows, a caret holder included. */
export function selectShown(overlay: HTMLElement, { start, end, backward }: TextEditSelection): void {
  const [a, b] = charRangeToDomPositions(overlay, start, end);
  const sel = selectionIn(overlay);
  if (!sel) return;
  if (backward && start < end) {
    sel.setBaseAndExtent(b.node, b.offset, a.node, a.offset);
    return;
  }
  const range = docOf(overlay).createRange();
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  sel.removeAllRanges();
  sel.addRange(range);
}

/**
 * Replace the overlay's contents with `runs`, which hold no caret holder, and put the selection back on
 * `range`, which rewriting the DOM destroys.
 *
 * The selection is **not** restored while focus sits in a text-entry control.
 * Browsers route editing commands by selection rather than by focus, so with
 * the range restored, the Enter that commits a number field also runs
 * `insertParagraph` over it — replacing the text that was just styled with a
 * line break. (Observed in Chrome.) Focus on a *button*, a checkbox or a slider still restores: those turn
 * keystrokes into clicks and steps, not into editing commands. A control in a dialog keeps focus through the
 * restore.
 */
export function writeRunsPreservingSelection(
  overlay: HTMLElement,
  runs: readonly StyledRun[],
  range: TextEditSelection,
  base: OverlayRunBase,
): void {
  const active = focusedIn(overlay);
  const inTextEntry = active !== overlay && !overlay.contains(active) && isEditableTarget(active);
  writeRuns(runs, overlay, base);
  if (inTextEntry) return;
  // Every character shown is the text's own here, and the holder record still describes what was replaced.
  selectShown(overlay, range);
  // Chromium can focus the overlay as the range is added; a control in a dialog keeps it, as `restoreOverlayFocus` leaves it.
  if (active !== overlay && inDialog(active) && focusedIn(overlay) !== active) {
    (active as HTMLElement).focus({ preventScroll: true });
  }
}

/**
 * Return focus to the overlay after a styling arrived from editor chrome: a
 * control that took focus to be clicked still holds it when the patch lands,
 * so the next keystroke would go to that button.
 *
 * Two things are left holding focus deliberately: a text entry in the chrome
 * (the user is still typing a font size) and anything inside an open dialog,
 * which is where a color picker's live `onChange` fires from. `focus` is the
 * overlay scroller's, which keeps a clipped box's scroll through the focus.
 */
export function restoreOverlayFocus(
  overlay: HTMLElement, range: TextEditSelection, focus: (() => void) | null = null,
): void {
  const active = focusedIn(overlay);
  if (active === overlay || overlay.contains(active)) return;
  if (isEditableTarget(active) || inDialog(active)) return;
  if (focus) focus();
  else overlay.focus({ preventScroll: true });
  selectOffsets(overlay, range);
}

/** A dialog by role or by element: a modeless `<dialog>` has the role without spelling it. */
const DIALOGS = '[role="dialog"], [role="alertdialog"], dialog';

/** Whether `el` sits in a dialog, across any shadow root between them, where editor chrome like a color picker keeps focus while it styles the text. */
function inDialog(el: Element | null): boolean {
  for (const at of withHosts(el)) if (at.closest(DIALOGS)) return true;
  return false;
}

/** Whether `range` is a caret at `at`. */
export const isCaretAt = (range: TextEditSelection | null, at: number): boolean => range?.start === at && range.end === at;

/** Whether two published ranges are the same, either being none. */
export function sameSelection(a: TextEditSelection | null, b: TextEditSelection | null): boolean {
  if (a === null || b === null) return a === b;
  return a.start === b.start && a.end === b.end && !a.backward === !b.backward;
}
