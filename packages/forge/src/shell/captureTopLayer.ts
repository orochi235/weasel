/** Marks the copy of a dialog shown as a modal, and of an open popover: states only the top layer holds. */
export const MODAL = 'data-fg-modal';
export const POPOVER = 'data-fg-popover-open';

/** The mark for what `el` is in the top layer as; undefined where it is not in it. */
export function topLayerMark(el: Element): string | undefined {
  if (el.localName === 'dialog' && el.hasAttribute('open') && typeof (el as HTMLDialogElement).showModal === 'function' && el.matches(':modal')) return MODAL;
  if (el.hasAttribute('popover') && typeof (el as HTMLElement).showPopover === 'function' && el.matches(':popover-open')) return POPOVER;
  return undefined;
}

let opened = 0;
const openedAt = new WeakMap<EventTarget, number>();

/** Keeps the order dialogs and popovers open in, which nothing else tells; one inside a shadow root is not heard. Returns what stops it. */
export function trackTopLayer(target: Window): () => void {
  const onToggle = (event: Event) => {
    if ((event as ToggleEvent).newState === 'open' && event.target) openedAt.set(event.target, ++opened);
  };
  target.addEventListener('beforetoggle', onToggle, true);
  return () => target.removeEventListener('beforetoggle', onToggle, true);
}

/** Whether `el` is what a press at its middle reaches, as only the topmost of several modals is. */
function isReached(el: Element): boolean {
  const { left, top, width, height } = el.getBoundingClientRect();
  const root = el.getRootNode() as Document | ShadowRoot;
  const [hit] = root.elementsFromPoint?.(left + width / 2, top + height / 2) ?? [];
  return hit !== undefined && el.contains(hit);
}

/**
 * `elements`, of the top layer and in tree order, from the bottom up: in the order they were heard opening, over the
 * ones that were not, among which only the topmost modal can be told.
 */
export function topLayerOrder(elements: readonly Element[]): Element[] {
  const last = (el: Element) => topLayerMark(el) === MODAL && isReached(el);
  const at = new Map(elements.map((el) => [el, openedAt.get(el) ?? (last(el) ? Number.MAX_SAFE_INTEGER : 0)]));
  return [...elements].sort((a, b) => at.get(a)! - at.get(b)!);
}
