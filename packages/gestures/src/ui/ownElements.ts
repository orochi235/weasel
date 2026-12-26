import { composedParentOf, isElement, isHtmlElementNamed } from './domNode';

/** The nearest element strictly above `el`, as laid out, that matches `boundary`: the instance `el` belongs to. An
 *  element that is itself an instance's root belongs to the instance around it. The walk leaves a shadow root by its
 *  host. */
export function instanceRootOf(el: Element, boundary: string): Element | null {
  let at = composedParentOf(el);
  while (at && !at.matches(boundary)) at = composedParentOf(at);
  return at;
}

/** Whether no instance stands between `el` and `root`, which need not match `boundary` itself. */
function isOwn(root: Element, el: Element, boundary: string): boolean {
  let at = composedParentOf(el);
  while (at && at !== root && !at.matches(boundary)) at = composedParentOf(at);
  return at === root;
}

const isSlot = (el: Element): el is HTMLSlotElement => isHtmlElementNamed(el, 'slot');

/** Adds to `into` what lies under `el`, in order, with what a slot is assigned in the place of its fallback content. */
function collectSlotted(el: Element, into: Element[]): Element[] {
  const assigned = isSlot(el) ? el.assignedElements() : [];
  for (const child of assigned.length > 0 ? assigned : el.children) {
    into.push(child);
    collectSlotted(child, into);
  }
  return into;
}

/** The elements under `root` matching `selector`, those slotted into it included. */
function matchesUnder<E extends Element>(root: Element, selector: string): E[] {
  const held = Array.from(root.querySelectorAll<E>(selector));
  if (!isSlot(root) && !root.querySelector('slot')) return held;
  // A selector reads `:scope` as `root` in the query and as the element itself in `matches`.
  const inTree = new Set<Element>(held);
  return collectSlotted(root, []).filter((el): el is E => (root.contains(el) ? inTree.has(el) : el.matches(selector)));
}

/** The elements under `root` matching `selector` that belong to `root` and not to an instance nested in it, in the
 *  order they are laid out: what is slotted into `root` stands where its slot does. `boundary` is a selector every
 *  instance's root matches. Does not look into the shadow roots of elements under `root`. */
export function ownMatches<E extends Element = HTMLElement>(root: Element, selector: string, boundary: string): E[] {
  return matchesUnder<E>(root, selector).filter((el) => isOwn(root, el, boundary));
}

/** `root`'s own element matching `selector` that `target` lies in or is. A target in a nested instance answers with
 *  the element of `root` holding that instance, never `root` itself. Null outside `root`, as for an event bubbling from
 *  a React portal. */
export function ownClosest<E extends Element = HTMLElement>(
  root: Element, target: EventTarget | null, selector: string, boundary: string,
): E | null {
  if (!isElement(target)) return null;
  let found: Element | null = null;
  let at: Element | null = target;
  for (; at && at !== root; at = composedParentOf(at)) {
    // What was found below a nested instance's root is that instance's; its root is this one's.
    if (at.matches(boundary)) found = null;
    if (found === null && at.matches(selector)) found = at;
  }
  return at === root ? (found as E | null) : null;
}
