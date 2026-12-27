/** Which elements the drawing can reach, and so which CSS animations can show. */
import { drawnChildren } from '../cascade/conditional';
import { isPassedOver, undisplayed } from '../read/hiddenElement';
import { tagOf } from '../read/svgTag';
import { hrefElement } from '../references/fragment';

/** What holds elements a `<use>` alone draws: a `<use>` in one draws nothing until something else reaches it. */
const UNDRAWN = new Set(['defs', 'symbol']);
/** What a `url()` draws from. Any that names one may be drawn, so a `<use>` in one counts wherever it sits. */
const REFERENCED = new Set(['clippath', 'mask', 'pattern', 'marker']);

/**
 * `root` and those under it the drawing can reach: not one that is `display: none`, that the walk passes over, or that its
 * `<switch>` does not choose, nor anything inside one, unless a `<use>` that draws names it, wherever it sits. The drawing asks the root no conditions. What a
 * `<defs>` or a `<symbol>` holds is reached. `shows` says whether the clip animates an element's `display`, which keeps it.
 */
export function reachedFrom(root: Element, shows: (el: Element) => boolean): ReadonlySet<Element> {
  /** Each element reached, and whether where it was reached from draws it. */
  const reached = new Map<Element, boolean>();
  const pending: { el: Element; draws: boolean; named: boolean }[] = [{ el: root, draws: true, named: false }];
  const targets: Element[] = [];
  // In document order, the order an element's own warnings come in, and then what each `<use>` names.
  for (;;) {
    const target = pending.length === 0 ? targets.shift() : undefined;
    const at = target ? { el: target, draws: true, named: true } : pending.pop();
    if (!at) break;
    const { el, named } = at;
    const tag = tagOf(el);
    const draws = REFERENCED.has(tag) || (at.draws && (!UNDRAWN.has(tag) || (named && tag === 'symbol')));
    const before = reached.get(el);
    if (before === true || before === draws || (before === undefined && ((el !== root && isPassedOver(el)) || (undisplayed(el) && !shows(el))))) continue;
    reached.set(el, draws);
    for (const child of Array.from(drawnChildren(el, () => {})).reverse()) pending.push({ el: child, draws, named: false });
    const used = tag === 'use' && draws ? hrefElement(el) : undefined;
    if (used) targets.push(used);
  }
  return new Set(reached.keys());
}
