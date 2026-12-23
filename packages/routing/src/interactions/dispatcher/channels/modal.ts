import { isElement } from '@weasel-js/gestures';
import { containsComposed, flatParentOf } from '../../elementAt';
/** Whether a key or a paste landed in a modal dialog that the canvas sits behind. */

const DIALOG = '[role="dialog"], [role="alertdialog"]';

// By `localName`: an XHTML document's `tagName` is lowercase.
const isNativeDialog = (el: Element): boolean => el.localName === 'dialog';

const isDialog = (el: Element): boolean => isNativeDialog(el) || el.matches(DIALOG);

/** True for a native `<dialog>` opened with `showModal()`. */
function isModalDialog(el: Element): boolean {
  if (!isNativeDialog(el)) return false;
  try {
    return el.matches(':modal');
  } catch {
    // An engine without `:modal` has no modal `<dialog>` to find.
    return false;
  }
}

const HIDDEN = '[inert], [aria-hidden="true"]';
// Never hidden by a modal, so neither shows that one is open.
const INERT_TAGS = new Set(['script', 'style', 'template', 'link', 'meta', 'noscript']);

/** True when `el` sits in an element hidden from interaction beside one holding `dialog`, as a modal hides the page around it. */
function hiddenBy(dialog: Element, el: Element): boolean {
  // Out through each shadow root to its host: a modal hides the host, not what its shadow root holds.
  for (let a: Element | null = el; a; a = flatParentOf(a)) {
    const parent = flatParentOf(a);
    if (a.matches(HIDDEN) && parent !== null && containsComposed(parent, dialog)) return true;
  }
  return false;
}

/** True when everything in the document outside `dialog` is hidden from interaction, and there is something outside it. */
function hiddenOutside(dialog: Element): boolean {
  let outside = 0;
  for (let el: Element | null = dialog; el && el !== el.ownerDocument.body; el = flatParentOf(el)) {
    const slot = el.assignedSlot;
    const siblings = slot ? slot.assignedElements({ flatten: true }) : el.parentNode?.children ?? [];
    for (const sib of siblings) {
      if (sib === el || INERT_TAGS.has(sib.localName) || sib.matches('[aria-live]')) continue;
      if (!sib.matches(HIDDEN)) return false;
      outside++;
    }
  }
  return outside > 0;
}

/**
 * True when `target` sits inside an open modal dialog that `canvas` is not inside: a native
 * `<dialog>` opened modally, or a dialog, native or ARIA, with `aria-modal="true"` or that
 * has made the page around it inert or `aria-hidden`, as React Aria's modals do in place of
 * `aria-modal`: the canvas, through an element beside one holding the dialog, or with no canvas,
 * everything outside the dialog. A canvas inside the dialog keeps its keys.
 */
export function inModalOver(target: EventTarget | null, canvas: HTMLElement | null): boolean {
  if (!isElement(target)) return false;
  // Out through each shadow root to its host: a field inside one names its host as the event's target.
  for (let el: Element | null = target; el; el = flatParentOf(el)) {
    if (!isDialog(el)) continue;
    if (canvas && containsComposed(el, canvas)) return false;
    if (isModalDialog(el) || el.getAttribute('aria-modal') === 'true') return true;
    if (canvas ? hiddenBy(el, canvas) : hiddenOutside(el)) return true;
  }
  return false;
}
