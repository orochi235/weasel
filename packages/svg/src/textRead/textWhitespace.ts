/** SVG's whitespace handling for `<text>` content. */

import type { StyledRun } from '@weasel-js/text';
import { keepsParent, ownProp, ownValue } from '../cascade/cascade';
import { instanceParentOf } from '../cascade/useInstances';
import { leftOutOfText } from '../read/hiddenElement';
import { replaceFrom } from '../text/appendAll';
import { nested } from '../read/nestingLimit';

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/**
 * Does this element keep its white space: `xml:space="preserve"`, or the CSS `white-space` a browser reads it as? Both
 * inherit, through a `<use>` to the copy it draws, so an ancestor can set either; of one element's two, CSS wins, and
 * its `initial` collapses.
 *
 * weasel's own `<text>` output carries it, because the runs model stores real
 * line breaks and SVG's default whitespace handling would collapse them away.
 */
export function preservesSpace(el: Element, onWarn?: (message: string) => void): boolean {
  for (let e: Element | null = el; e; e = instanceParentOf(e)) {
    const raw = ownProp(e, 'white-space');
    if (raw !== null && raw.trim().toLowerCase() === 'initial') return false;
    if (raw !== null && keepsParent(raw)) continue;
    const css = ownValue(e, 'white-space', e === el ? onWarn : undefined);
    if (css !== undefined) return css === 'preserve';
    const v = e.getAttributeNS(XML_NS, 'space') ?? e.getAttribute('xml:space');
    if (v === 'preserve') return true;
    if (v === 'default') return false;
  }
  return false;
}

/** Whether `node` is text: a text node or a CDATA section, which XML reads as the same characters. */
export const isCharacterData = (node: Node): boolean => node.nodeType === 3 || node.nodeType === 4;

/** How many places `text` takes in a glyph positioning list. */
export const glyphCount = (text: string): number => Array.from(text).length;

/** What each text node of a `<text>` holds once SVG has handled its white space. */
export type KeptText = ReadonlyMap<Node, string> & { readonly preserved: ReadonlySet<Element> };

/**
 * The characters of `text`'s content SVG keeps, by text node, as browsers draw it: newlines and tabs read as spaces,
 * runs of spaces collapsed to one, and leading and trailing space stripped across the element as a whole. SVG 1.1
 * drops a newline instead; Chrome, Firefox and Safari read it as a space, and the drawn document is what an import
 * reproduces. A node under `xml:space="preserve"` keeps every character. Each one kept is a glyph, which a
 * positioning list counts.
 */
export function keptText(text: Element, onWarn?: (message: string) => void): KeptText {
  const preserved = new Set<Element>();
  const out = Object.assign(new Map<Node, string>(), { preserved });
  /** The last node that kept anything, and whether its space folds. */
  let last: Node | undefined;
  let folds = false;
  let afterSpace = true;
  const walk = (el: Element): void => void nested(undefined, () => {
    const preserve = preservesSpace(el, el === text ? undefined : onWarn);
    if (preserve) preserved.add(el);
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 1) {
        if (!leftOutOfText(child as Element)) walk(child as Element);
        continue;
      }
      if (!isCharacterData(child)) continue;
      let kept = child.textContent ?? '';
      if (!preserve) {
        kept = kept.replace(/[ \n\t\r]+/g, ' ');
        if (afterSpace && kept.startsWith(' ')) kept = kept.slice(1);
      }
      out.set(child, kept);
      if (kept === '') continue;
      last = child;
      folds = !preserve;
      afterSpace = folds && kept.endsWith(' ');
    }
  });
  walk(text);
  if (last && folds) out.set(last, out.get(last)!.replace(/ $/, ''));
  return out;
}

const PRESERVED = Symbol('preserved');
type Marked = StyledRun & { [PRESERVED]?: true };

/** `run` marked as read under `xml:space="preserve"`, which {@link trimLineEnd} leaves as it is. */
export const preservedRun = (run: StyledRun): StyledRun => ({ ...run, [PRESERVED]: true }) as Marked;

/** Drop, in place, the space a line of a text ends in, which draws nothing, and the runs left with no text. A run
 *  marked by {@link preservedRun} keeps its own, and its mark is removed. */
export function trimLineEnd(runs: StyledRun[]): void {
  const kept = runs.map((run) => (run as Marked)[PRESERVED] === true);
  for (const run of runs) delete (run as Marked)[PRESERVED];
  let last = runs.length - 1;
  while (last >= 0 && runs[last]!.text === '') last--;
  if (last >= 0 && !kept[last]) runs[last]!.text = runs[last]!.text.replace(/ $/, '');
  const held = runs.filter((run, i) => run.text !== '' || kept[i]);
  replaceFrom(runs, 0, held);
}
