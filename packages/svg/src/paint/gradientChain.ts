/** Following a gradient's or a pattern's `href` to the template it inherits attributes and content from. */

import type { GradStop } from '@weasel-js/core';
import { readStops } from './gradientStops';
import type { ElementTable } from '../references/elements';
import { atHref } from '../references/fragment';

/**
 * The gradient a `href` / `xlink:href` attribute points at, or null. SVG lets
 * one gradient inherit another's stops and attributes this way, and authoring
 * tools lean on it heavily — a chain that isn't followed resolves to a
 * gradient with no stops, which paints nothing.
 */
function hrefTarget(el: Element, elements: ElementTable): Element | null {
  return atHref(el, (id) => elements.get(id)) ?? null;
}

/** What `read` says of the first of `el` and the paint servers it inherits from, in turn, that `found` holds for, or of the last; a loop of references ends
 *  the chain. Walked in a loop rather than by recursion, so a chain of any length cannot overflow the stack. */
export function firstInChain<T>(el: Element, elements: ElementTable, read: (e: Element) => T, found: (v: T) => boolean): T {
  const seen = new Set<Element>();
  let last = read(el);
  for (let at = el; ;) {
    if (found(last)) return last;
    seen.add(at);
    const next = hrefTarget(at, elements);
    if (!next || seen.has(next)) return last;
    at = next;
    last = read(at);
  }
}

/** What `read` finds on `el` or, when it finds nothing, on the paint server `el` inherits from. */
export function inheritedValue(el: Element, elements: ElementTable, read: (e: Element) => string | null): string | null {
  return firstInChain(el, elements, read, (v) => v != null);
}

/** An attribute's value on `el` or, when absent, on the paint server it inherits from. */
export function inheritedAttr(el: Element, elements: ElementTable, name: string): string | null {
  return inheritedValue(el, elements, (e) => e.getAttribute(name));
}

/** `el`'s own stops or, when it declares none, the stops it inherits. */
export function inheritedStops(el: Element, elements: ElementTable, onWarn?: (m: string) => void): GradStop[] {
  return firstInChain(el, elements, (e) => readStops(e, onWarn), (v) => v.length > 0);
}
