/**
 * What the edit overlay holds when an edit opens, and the one character it can
 * come to hold that is not the node's text.
 *
 * A browser draws no empty last line for text that ends in a line break, so
 * when an edit leaves the caret on one it keeps a second newline there: the
 * caret holder, which reading the text back drops. Text seeded already ending
 * in a break is different. The canvas draws no last line for it either, and
 * Chromium takes the break that is there as the holder and adds none, so that
 * newline is the node's own and stays until an edit removes it.
 */

import { isHardLineBreak, runsToPlainText, type StyledRun } from '@weasel-js/text';
import { appendOverlayText, domToRuns, runsToDom, type OverlayRunBase } from './domRuns';
import { markHolder } from './overlayHolder';

const endsInBreak = (text: string): boolean =>
  text.length > 0 && isHardLineBreak(text.charCodeAt(text.length - 1));

/** How many hard breaks `text` ends in. */
function trailingBreaks(text: string): number {
  let n = 0;
  while (n < text.length && isHardLineBreak(text.charCodeAt(text.length - 1 - n))) n++;
  return n;
}

/** Which trailing newline of an overlay's text, if any, is the browser's. */
export interface CaretHolder {
  /** Call after anything that edits the overlay's text. */
  edited(overlay: HTMLElement): void;
  /** Call after the overlay's runs were rewritten with the caret at `caret`:
   *  one left after a trailing break gets a holder, which no browser adds to
   *  text it did not type. */
  wrote(overlay: HTMLElement, caret: number): void;
  /** `runs` as read from the overlay, without the holder. */
  trim(runs: StyledRun[]): StyledRun[];
  /** Call after the overlay was put back to `runs`, read through `trim`: a
   *  break they end in is theirs, as one a node is seeded with is. */
  reseed(runs: readonly StyledRun[]): void;
}

/**
 * Fill `overlay` with a node's text: its runs when it has any, one run when
 * small caps needs its lowercase in pieces only a run span holds, and bare text
 * otherwise.
 */
export function seedOverlay(
  overlay: HTMLElement,
  text: string,
  runs: readonly StyledRun[] | undefined,
  base: OverlayRunBase,
): CaretHolder {
  const styled = runs !== undefined && runs.length > 0;
  if (styled) runsToDom(runs, overlay, base);
  else if (base.fontVariantCaps === 'small-caps') runsToDom([{ text }], overlay, base);
  // Not `innerText`, which turns each newline into a `<br>` the caret
  // walkers cannot count and U+2028 into a space.
  else appendOverlayText(overlay, text);

  let ownBreak = false;
  /** The text whose trailing break is the node's own: an edit that comes back to it has the break back. */
  let ownText: string | null = null;
  /** The breaks the own text ends in: an edit that ends the text in more has a browser's holder after them. */
  let ownTrail = 0;
  const own = (shown: string): void => {
    ownBreak = endsInBreak(shown);
    ownText = ownBreak ? shown : null;
    ownTrail = trailingBreaks(shown);
    markHolder(overlay, !ownBreak);
  };
  own(styled ? runsToPlainText(runs) : text);
  return {
    edited(el) {
      const shown = runsToPlainText(domToRuns(el));
      if (shown === ownText) ownBreak = true;
      else if (ownBreak && (!endsInBreak(shown) || trailingBreaks(shown) > ownTrail)) ownBreak = false;
      markHolder(el, !ownBreak);
    },
    wrote(el, caret) {
      const shown = runsToPlainText(domToRuns(el));
      if (caret !== shown.length || !endsInBreak(shown)) return;
      // The text now ends in a holder, so coming back to the seeded text no longer gives the break back.
      ownBreak = false;
      ownText = null;
      markHolder(el, true);
      appendOverlayText(el.lastElementChild ?? el, '\n');
    },
    trim: (read) => (ownBreak ? read : trimCaretHolder(read)),
    reseed(read) {
      own(runsToPlainText(read));
    },
  };
}

/** An empty run left behind is dropped: it would answer `hasStyledRun` by existing. */
function trimCaretHolder(runs: StyledRun[]): StyledRun[] {
  const last = runs[runs.length - 1];
  if (last === undefined || !last.text.endsWith('\n')) return runs;
  const trimmed = { ...last, text: last.text.slice(0, -1) };
  const head = runs.slice(0, -1);
  return trimmed.text === '' ? head : [...head, trimmed];
}
