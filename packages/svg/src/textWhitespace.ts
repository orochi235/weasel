/** SVG's whitespace handling for `<text>` content. */

import type { StyledRun } from '@weasel-js/text';

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/**
 * Does `xml:space="preserve"` apply to this element? The attribute inherits,
 * so an ancestor can set it.
 *
 * weasel's own `<text>` output carries it, because the runs model stores real
 * line breaks and SVG's default whitespace handling would collapse them away.
 */
export function preservesSpace(el: Element): boolean {
  for (let e: Element | null = el; e; e = e.parentElement) {
    const v = e.getAttributeNS(XML_NS, 'space') ?? e.getAttribute('xml:space');
    if (v === 'preserve') return true;
    if (v === 'default') return false;
  }
  return false;
}

/**
 * The characters of a text's content SVG's default whitespace handling keeps,
 * counted in document order as `collapseRunWhitespace` keeps them: white space
 * folds to one space, and none opens the text. Space at the end is counted, as
 * only the end of the whole text drops it. Under `preserve`, every character is.
 */
export class KeptChars {
  constructor(private readonly preserve: boolean, private afterSpace = true) {}

  /** How many of `text`'s characters are kept, following the text counted before it. */
  take(text: string): number {
    if (this.preserve) return Array.from(text).length;
    let kept = 0;
    for (const ch of text) {
      const space = ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r';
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

/**
 * Apply SVG's default whitespace handling to a `<text>` element's runs, in
 * place, as browsers draw it: newlines and tabs folded to spaces, runs of
 * spaces collapsed to one, and leading / trailing space stripped across the
 * element as a whole. SVG 1.1 drops a newline instead; Chrome, Firefox and
 * Safari read it as a space, and the drawn document is what an import reproduces.
 *
 * Without this, importing any pretty-printed SVG drags the source file's
 * indentation into the document text — and, because the height estimate
 * counts newlines, reports a one-line label as four lines tall.
 */
export function collapseRunWhitespace(runs: StyledRun[]): void {
  let atStart = true;
  let lastWasSpace = false;
  for (const run of runs) {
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
  }
  for (let i = runs.length - 1; i >= 0; i--) {
    if (runs[i].text === '') continue;
    if (runs[i].text.endsWith(' ')) runs[i].text = runs[i].text.slice(0, -1);
    break;
  }
  for (let i = runs.length - 1; i >= 0; i--) {
    if (runs[i].text === '') runs.splice(i, 1);
  }
}
