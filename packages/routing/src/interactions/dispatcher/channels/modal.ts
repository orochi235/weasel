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

/** The nearest element `el` is laid out in that is not a slot, which draws nothing itself. */
function drawnParentOf(el: Element): Element | null {
  let parent = flatParentOf(el);
  while (parent?.localName === 'slot') parent = flatParentOf(parent);
  return parent;
}

/**
 * True when `canvas` sits in an element hidden from interaction beside one holding `dialog`, as a modal hides the page
 * around it. `aria-hidden` on the canvas itself may be its author's, for good, so it counts only with the rest of the page hidden too.
 */
function hiddenBy(dialog: Element, canvas: Element): boolean {
  let ownAria = false;
  // Out through each shadow root to its host: a modal hides the host, not what its shadow root holds.
  for (let a: Element | null = canvas; a; a = flatParentOf(a)) {
    if (!a.matches(HIDDEN)) continue;
    const parent = drawnParentOf(a);
    if (parent === null || !containsComposed(parent, dialog)) continue;
    if (a !== canvas || a.matches('[inert]')) return true;
    ownAria = true;
  }
  return ownAria && hiddenOutside(dialog);
}

/** What a slot lays out: what is assigned to it, else its fallback content. A slot forwarded to it is listed as itself. */
const laidOutIn = (slot: HTMLSlotElement): Iterable<Element> =>
  slot.assignedNodes().length > 0 ? slot.assignedElements() : slot.children;

/** Whether every one of `els` is hidden from interaction; `null` when none of them says either way. */
function allHidden(els: Iterable<Element>): boolean | null {
  let all: boolean | null = null;
  for (const el of els) {
    const hidden = isHidden(el);
    if (hidden === false) return false;
    all ??= hidden;
  }
  return all;
}

function isHidden(el: Element): boolean | null {
  if (INERT_TAGS.has(el.localName) || el.matches('[aria-live]')) return null;
  if (el.matches(HIDDEN)) return true;
  return el.localName === 'slot' ? allHidden(laidOutIn(el as HTMLSlotElement)) : false;
}

/** True when everything in the document outside `dialog` is hidden from interaction, and there is something outside it. */
function hiddenOutside(dialog: Element): boolean {
  let outside = false;
  for (let el: Element | null = dialog; el && el !== el.ownerDocument.body; el = flatParentOf(el)) {
    const beside = el.assignedSlot ? laidOutIn(el.assignedSlot) : el.parentNode?.children ?? [];
    const hidden = allHidden([...beside].filter((sib) => sib !== el));
    if (hidden === false) return false;
    outside ||= hidden === true;
  }
  return outside;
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
