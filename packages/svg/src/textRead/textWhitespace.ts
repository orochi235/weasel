/** SVG's whitespace handling for `<text>` content. */

import type { StyledRun } from '@weasel-js/text';
import { keepsParent, ownProp, ownValue } from '../cascade/cascade';
import { instanceParentOf } from '../cascade/useInstances';

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/**
 * Does this element keep its white space: `xml:space="preserve"`, or the CSS `white-space` a browser reads it as? Both
 * inherit, through a `<use>` to the copy it draws, so an ancestor can set either; of one element's two, CSS wins, and
 * its `initial` collapses.
 *
 * weasel's own `<text>` output carries it, because the runs model stores real
 * line breaks and SVG's default whitespace handling would collapse them away.
 */
export function preservesSpace(el: Element): boolean {
  for (let e: Element | null = el; e; e = instanceParentOf(e)) {
    const raw = ownProp(e, 'white-space');
    if (raw !== null && raw.trim().toLowerCase() === 'initial') return false;
    if (raw !== null && keepsParent(raw)) continue;
    const css = ownValue(e, 'white-space');
    if (css !== undefined) return css === 'preserve';
    const v = e.getAttributeNS(XML_NS, 'space') ?? e.getAttribute('xml:space');
    if (v === 'preserve') return true;
    if (v === 'default') return false;
  }
  return false;
}

/** Whether `ch` is white space SVG's default handling folds: a no-break or other Unicode space is a glyph like any other. */
const isCollapsible = (ch: string): boolean => ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r';

/** Whether `text` holds a character other than the white space SVG folds. */
export const holdsGlyphs = (text: string): boolean => /[^ \n\t\r]/.test(text);

/** Whether `text` has white space SVG's default handling would drop or fold. */
export const hasFoldedSpace = (text: string): boolean => /^[ \n\t\r]|[ \n\t\r]$|[ \n\t\r]{2}|[\n\t\r]/.test(text);

/**
 * The characters of a text's content SVG's default whitespace handling keeps,
 * counted in document order as `collapseRunWhitespace` keeps them: white space
 * folds to one space, and none opens the text. Space at the end is counted, as
 * only the end of the whole text drops it. Under `preserve`, every character is.
 */
export class KeptChars {
  constructor(private readonly preserve: boolean, private afterSpace = true) {}

  /** How many of `text`'s characters are kept, following the text counted before it; `preserve` is the
   *  `xml:space` of the element it sits in, where that is not the one this counter was made for. */
  take(text: string, preserve = this.preserve): number {
    if (preserve) {
      const n = Array.from(text).length;
      if (n > 0) this.afterSpace = false;
      return n;
    }
    let kept = 0;
    for (const ch of text) {
      const space = isCollapsible(ch);
      if (space && this.afterSpace) continue;
      kept++;
      this.afterSpace = space;
    }
    return kept;
  }

  /** A counter that goes on from here without moving this one. */
  copy(): KeptChars {
    return new KeptChars(this.preserve, this.afterSpace);
  }
}

const PRESERVED = Symbol('preserved');
type Marked = StyledRun & { [PRESERVED]?: true };

/** `run` marked as read under `xml:space="preserve"`, which {@link collapseRunWhitespace} leaves as it is. */
export const preservedRun = (run: StyledRun): StyledRun => ({ ...run, [PRESERVED]: true }) as Marked;

/**
 * `runs`, a text's in order, with one whose characters SVG's white space handling drops all of left with no text, so
 * its tspan positions nothing: white space after white space, or opening or ending the text.
 */
export function droppedEmptied(runs: readonly StyledRun[]): StyledRun[] {
  const kept = new KeptChars(false);
  const preserved = (run: StyledRun): boolean => (run as Marked)[PRESERVED] === true;
  const out = runs.map((run) => (kept.take(run.text, preserved(run)) === 0 ? { ...run, text: '' } : run));
  let last = out.length - 1;
  while (last >= 0 && out[last]!.text === '') last--;
  if (last >= 0 && !preserved(out[last]!) && !holdsGlyphs(out[last]!.text)) out[last] = { ...out[last]!, text: '' };
  return out;
}

/**
 * Apply SVG's default whitespace handling to a `<text>` element's runs, in
 * place, as browsers draw it: newlines and tabs folded to spaces, runs of
 * spaces collapsed to one, and leading / trailing space stripped across the
 * element as a whole. SVG 1.1 drops a newline instead; Chrome, Firefox and
 * Safari read it as a space, and the drawn document is what an import reproduces.
 * A run marked by {@link preservedRun} keeps every character, and its mark is removed.
 *
 * Without this, importing any pretty-printed SVG drags the source file's
 * indentation into the document text — and, because the height estimate
 * counts newlines, reports a one-line label as four lines tall.
 */
export function collapseRunWhitespace(runs: StyledRun[]): void {
  const kept = runs.map((run) => (run as Marked)[PRESERVED] === true);
  for (const run of runs) delete (run as Marked)[PRESERVED];
  let atStart = true;
  let lastWasSpace = false;
  runs.forEach((run, i) => {
    if (kept[i]) {
      // A space after preserved text is not collapsible into it.
      if (run.text !== '') atStart = lastWasSpace = false;
      return;
    }
    let out = '';
    for (const ch of run.text.replace(/[\n\t\r]/g, ' ')) {
      if (ch === ' ') {
        if (atStart || lastWasSpace) continue;
        out += ' ';
        lastWasSpace = true;
        continue;
      }
      out += ch;
      lastWasSpace = false;
      atStart = false;
    }
    run.text = out;
  });
  for (let i = runs.length - 1; i >= 0; i--) {
    if (runs[i].text === '') continue;
    if (!kept[i] && runs[i].text.endsWith(' ')) runs[i].text = runs[i].text.slice(0, -1);
    break;
  }
  for (let i = runs.length - 1; i >= 0; i--) {
    if (runs[i].text === '' && !kept[i]) runs.splice(i, 1);
  }
}
