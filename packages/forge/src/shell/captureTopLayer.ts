import { listenToCaptureEvents, type CaptureEvent } from './captureEvents';

/** Whether `el` is a dialog shown as a modal. */
const isModal = (el: Element): boolean =>
  el.localName === 'dialog' && el.hasAttribute('open') && typeof (el as HTMLDialogElement).showModal === 'function' && el.matches(':modal');

/** Whether `el` is in the top layer, as a modal or an open popover. */
export function inTopLayer(el: Element): boolean {
  if (isModal(el)) return true;
  return el.hasAttribute('popover') && typeof (el as HTMLElement).showPopover === 'function' && el.matches(':popover-open');
}

let opened = 0;
const openedAt = new WeakMap<EventTarget, number>();

function trackOpening(event: Event): void {
  if ((event as ToggleEvent).newState === 'open' && event.target) openedAt.set(event.target, ++opened);
}

export const topLayerEvents: readonly CaptureEvent[] = [['beforetoggle', trackOpening]];

/** Keeps the opening order of dialogs and popovers. Returns what stops tracking it. */
export function trackTopLayer(target: Window): () => void {
  return listenToCaptureEvents(target, topLayerEvents);
}

/** Whether `el` is what a press at its middle reaches, as only the topmost of several modals is. */
function isReached(el: Element): boolean {
  const { left, top, width, height } = el.getBoundingClientRect();
  const root = el.getRootNode() as Document | ShadowRoot;
  const [hit] = root.elementsFromPoint?.(left + width / 2, top + height / 2) ?? [];
  return hit !== undefined && el.contains(hit);
}

function* inRoots(el: Element): Iterable<readonly [Document | ShadowRoot, Element]> {
  const root = el.getRootNode() as Document | ShadowRoot;
  yield [root, el];
  if (root instanceof ShadowRoot) yield* inRoots(root.host);
}

function overlapOrder(a: Element, b: Element): number {
  const first = a.getBoundingClientRect();
  const second = b.getBoundingClientRect();
  const left = Math.max(first.left, second.left);
  const right = Math.min(first.right, second.right);
  const top = Math.max(first.top, second.top);
  const bottom = Math.min(first.bottom, second.bottom);
  if (left >= right || top >= bottom) return 0;
  const roots = new Map(inRoots(a));
  for (const [root, other] of inRoots(b)) {
    const one = roots.get(root);
    if (!one || one === other) continue;
    const hits = root.elementsFromPoint?.((left + right) / 2, (top + bottom) / 2) ?? [];
    const at = (el: Element, except: Element) => hits.findIndex((hit) => el.contains(hit) && !except.contains(hit));
    const [i, j] = [at(one, other), at(other, one)];
    return i < 0 || j < 0 ? 0 : j - i;
  }
  return 0;
}

/** The top layer from bottom to top, using live paint order where opening order was not heard. */
export function topLayerOrder(elements: readonly Element[]): Element[] {
  const rank = (el: Element) => openedAt.get(el) ?? (isModal(el) && isReached(el) ? Number.MAX_SAFE_INTEGER : 0);
  const at = new Map(elements.map((el) => [el, rank(el)]));
  const pending = [...elements].sort((a, b) => at.get(a)! - at.get(b)!);
  const after = new Map<Element, Element[]>();
  const before = new Map(elements.map((el) => [el, 0]));
  for (const [i, a] of pending.entries()) {
    for (const b of pending.slice(i + 1)) {
      const order = openedAt.has(a) && openedAt.has(b) ? -1 : overlapOrder(a, b);
      if (order === 0) continue;
      const [lower, higher] = order < 0 ? [a, b] : [b, a];
      const above = after.get(lower) ?? [];
      above.push(higher);
      after.set(lower, above);
      before.set(higher, before.get(higher)! + 1);
    }
  }
  const ordered: Element[] = [];
  while (pending.length) {
    const index = Math.max(0, pending.findIndex((el) => before.get(el) === 0));
    const [el] = pending.splice(index, 1);
    if (!el) break;
    ordered.push(el);
    for (const higher of after.get(el) ?? []) before.set(higher, before.get(higher)! - 1);
  }
  return ordered;
}
