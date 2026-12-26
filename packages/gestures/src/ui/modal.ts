import { isElement } from './domNode';
import { containsComposed, flatParentOf, flatParentSeenFrom } from './composedTree';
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
// Never hidden by a modal, so none shows whether one is open.
const INERT_TAGS = new Set(['script', 'style', 'template', 'link', 'meta', 'noscript']);

/** The nearest element `el` is laid out in that is not a slot, which draws nothing itself. */
function drawnParentOf(el: Element, parentOf: (n: Node) => Element | null): Element | null {
  let parent = parentOf(el);
  while (parent?.localName === 'slot') parent = parentOf(parent);
  return parent;
}

/**
 * True when `canvas` sits in an element hidden from interaction beside one holding `dialog`, as a modal hides the page
 * around it. `aria-hidden` on the canvas itself may be its author's, for good, so it counts only with the rest of the page hidden too.
 */
function hiddenBy(dialog: Element, canvas: Element): boolean {
  let ownAria = false;
  const parentOf = flatParentSeenFrom(dialog);
  // Out through each shadow root to its host: a modal hides the host, not what its shadow root holds.
  for (let a: Element | null = canvas; a; a = parentOf(a)) {
    if (!a.matches(HIDDEN) || containsComposed(a, dialog)) continue;
    const parent = drawnParentOf(a, parentOf);
    if (parent === null || !containsComposed(parent, dialog)) continue;
    if (a !== canvas || a.matches('[inert]')) return true;
    ownAria = true;
  }
  return ownAria && hiddenOutside(dialog);
}

/** What a slot lays out: what is assigned to it, else its fallback content. A slot forwarded to it is listed as itself. */
const laidOutIn = (slot: HTMLSlotElement): Iterable<Element> =>
  slot.assignedNodes().length > 0 ? slot.assignedElements() : slot.children;

/** Whether every one of `els` is hidden from interaction; `null` when none of them says either way, as one that is not drawn does not. */
function allHidden(els: Iterable<Element>): boolean | null {
  let all: boolean | null = null;
  for (const el of els) {
    const hidden = isHidden(el);
    if (hidden === false) return false;
    all ??= hidden;
  }
  return all;
}

/** Whether `el` is left out of the page's drawing: a closed native dialog, a `hidden` element, a closed popover. */
const isUndrawn = (el: Element): boolean =>
  el.matches('dialog:not([open])') || el.ownerDocument.defaultView?.getComputedStyle(el).display === 'none';

function isHidden(el: Element): boolean | null {
  if (INERT_TAGS.has(el.localName) || el.matches('[aria-live]') || isUndrawn(el)) return null;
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
 *
 * A dialog in a closed shadow root around a slot `target` is assigned to is found only where `canvas` is inside that
 * root too. From outside, nothing on the page can see it, so a component with a closed root puts `role="dialog"` and
 * `aria-modal` on its host.
 */
export function inModalOver(target: EventTarget | null, canvas: HTMLElement | null): boolean {
  if (!isElement(target)) return false;
  // Out through each shadow root to its host: a field inside one names its host as the event's target.
  const parentOf = flatParentSeenFrom(canvas);
  for (let el: Element | null = target; el; el = parentOf(el)) {
    if (!isDialog(el)) continue;
    if (canvas && containsComposed(el, canvas)) return false;
    if (isModalDialog(el) || el.getAttribute('aria-modal') === 'true') return true;
    if (canvas ? hiddenBy(el, canvas) : hiddenOutside(el)) return true;
  }
  return false;
}
