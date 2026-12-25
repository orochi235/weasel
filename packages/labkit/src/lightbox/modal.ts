import { claimAttribute } from '@weasel-js/react';
import { type Claim, createPart } from '@weasel-js/registry';

/**
 * Elements whose double-click already means something: a press there edits,
 * selects text, or works a control. `data-lk-lightbox-ignore` is the opt-out
 * for anything else.
 */
const OWN_DOUBLE_CLICK = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="combobox"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="radio"]',
  '[role="separator"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="switch"]',
  '[role="tab"]',
  '[role="textbox"]',
  '[data-lk-lightbox-ignore]',
].join(',');

const ELEMENT_NODE = 1;

/** Whether a double-click that reached `root` should open its lightbox:
 *  nothing handled it first, it landed on `root`'s own content in the DOM
 *  rather than reaching it through a portal, and not on a control there. */
export function opensLightbox(
  event: { target: EventTarget | null; defaultPrevented: boolean },
  root: Element,
): boolean {
  if (event.defaultPrevented) return false;
  // Read as a node from any realm: `instanceof Element` answers false for one in a frame.
  const target = event.target as Partial<Node> | null;
  if (typeof target?.nodeType !== 'number' || !root.contains(target as Node)) return false;
  if (target.nodeType !== ELEMENT_NODE) return true;
  const owner = (target as Element).closest(OWN_DOUBLE_CLICK);
  return owner === null || !root.contains(owner);
}

/** How many open lightboxes hold each lifted element: the last to let go takes it out of the top layer. */
const holdersOf = createPart((_el: HTMLElement) => ({ count: 0 }));

/**
 * Lifts `stack` into the top layer in order, so the first ends up lowest, and
 * returns the undo. The first member it lifts carries the dimming. Every member
 * but `self` is marked a layer, which the stylesheet stretches over the window.
 * A member no longer in the document is skipped. One already lifted, by another
 * open lightbox sharing it, is left where it is below `self` and raised again
 * above it, and stays lifted until the last lightbox holding it lets go. The
 * attributes it sets are claims, so a layer's own `popover` comes back after.
 * A member that fails to lift undoes the rest before the error propagates.
 * Does nothing where the browser has no popover support.
 */
export function liftStack(stack: readonly HTMLElement[], self: HTMLElement): () => void {
  if (typeof self.showPopover !== 'function') return () => {};
  const held: { el: HTMLElement; claims: Claim<string>[] }[] = [];
  const raised: HTMLElement[] = [];
  const undo = (): void => {
    for (const { el, claims } of held.reverse()) {
      const holders = holdersOf(el);
      holders.count -= 1;
      // Hide before releasing: changing `popover` on an open popover closes it.
      if (holders.count === 0 && el.matches(':popover-open')) el.hidePopover();
      for (const claim of claims) claim.release();
    }
    held.length = 0;
    for (const el of raised) raise(el);
  };
  try {
    let above = false;
    let dimmed = false;
    for (const el of stack) {
      if (el === self) above = true;
      if (!el.isConnected) continue;
      const open = el.matches(':popover-open');
      const claims = [claimAttribute(el, 'popover', 'manual')];
      if (el !== self) claims.push(claimAttribute(el, 'data-lk-lightbox-layer', ''));
      if (!open && !dimmed) {
        claims.push(claimAttribute(el, 'data-lk-lightbox-scrim', ''));
        dimmed = true;
      }
      held.push({ el, claims });
      holdersOf(el).count += 1;
      if (!open) el.showPopover();
      else if (above && el !== self) {
        raise(el);
        raised.push(el);
      }
    }
  } catch (err) {
    undo();
    throw err;
  }
  return undo;
}

/** Moves an open popover to the top of the top layer, keeping focus where it was inside it. */
export function raise(el: HTMLElement): void {
  if (!el.isConnected || !el.matches(':popover-open')) return;
  const focused = el.ownerDocument.activeElement as HTMLElement | null;
  el.hidePopover();
  el.showPopover();
  if (focused && el.contains(focused) && focused !== el.ownerDocument.activeElement)
    focused.focus({ preventScroll: true });
}
