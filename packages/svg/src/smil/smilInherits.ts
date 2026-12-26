/**
 * The animations of a paint an element inherits, laid under its own animations of it. SMIL animates an element's
 * computed value, and one that sets no paint of its own computes its parent's, animated or not; so where the element
 * animates the paint too, what its parent's animations show lies beneath its own in its sandwich, shown before its
 * own begin and after they let go.
 */
import { setsOwn } from '../cascade/cascade';
import type { InheritedPropertyName } from '../properties/properties';
import type { Interval } from './smilTime';
import { tagOf } from '../read/svgTag';

/** One animation element's intervals on one attribute of its target. `depth`, for one laid under an element that
 *  inherits what it animates, is how many parents up its own target is. */
export interface SmilEntry { el: Element; target: Element; all: Interval[]; moves: string; depth?: number }

/** The paints an element takes from its parent where it sets none. */
const PAINTS: ReadonlySet<string> = new Set(['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset']);

const attributeOf = (e: SmilEntry): string | null => {
  const tag = tagOf(e.el);
  return tag === 'animate' || tag === 'set' || tag === 'animatecolor' ? e.el.getAttribute('attributeName') : null;
};

/**
 * For each element in `entries` animating a paint it does not set, every animation of that paint on the parents it
 * inherits it from, up to the first that sets it, as an entry on the element; each with how far up it is.
 */
export function inheritedEntries(entries: readonly SmilEntry[]): SmilEntry[] {
  const byTarget = new Map<Element, SmilEntry[]>();
  for (const e of entries) {
    const list = byTarget.get(e.target);
    if (list) list.push(e);
    else byTarget.set(e.target, [e]);
  }
  const out: SmilEntry[] = [];
  const done = new Set<string>();
  for (const e of entries) {
    const attribute = attributeOf(e);
    if (attribute === null || !PAINTS.has(attribute) || done.has(e.moves)) continue;
    done.add(e.moves);
    const prop = attribute as InheritedPropertyName;
    if (setsOwn(e.target, prop)) continue;
    let depth = 0;
    for (let at = e.target.parentElement; at; at = at.parentElement) {
      depth += 1;
      for (const above of byTarget.get(at) ?? []) {
        if (attributeOf(above) === attribute) out.push({ el: above.el, target: e.target, all: above.all, moves: e.moves, depth });
      }
      if (setsOwn(at, prop)) break;
    }
  }
  return out;
}
