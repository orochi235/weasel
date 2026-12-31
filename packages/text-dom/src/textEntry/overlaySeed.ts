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

import { isHardLineBreak, type StyledRun } from '@weasel-js/text';
import { appendOverlayText, sourceText, writeRuns, type OverlayRunBase } from '../domText/domRuns';
import { appendHung, hungSpans } from '../overlayBox/overlayHang';
import { createHolderRecord, recordHolder, type ExpectedInput } from '../domText/overlayHolder';

const endsInBreak = (text: string): boolean =>
  text.length > 0 && isHardLineBreak(text.charCodeAt(text.length - 1));

/** Which trailing newline of an overlay's text, if any, is the browser's. */
export interface CaretHolder {
  /** Move the holder state to a replacement overlay. */
  adopt(overlay: HTMLElement): void;
  /** Call before the browser makes an input of its own, with what it is to replace and insert. */
  expect(overlay: HTMLElement, input: ExpectedInput): void;
  /** Call after the browser edited the overlay's text. */
  edited(overlay: HTMLElement): void;
  /** Call after `writeRuns` put runs without a holder in the overlay, leaving a collapsed caret at `caret`, or `null`
   *  where the caret was not moved. The one place a rewrite adds a holder: after a trailing break the caret is left
   *  at, which no browser gives text it did not type, or one that had a holder already. */
  wrote(overlay: HTMLElement, caret: number | null): void;
  /** `runs` as read from the overlay, without the holder. */
  trim(runs: StyledRun[]): StyledRun[];
  /** Call before the overlay is put back to runs read through `trim`, saying whether the overlay they were read from
   *  held a holder, which the rewrite's `wrote` then puts back. */
  reseed(holds: boolean): void;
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
  const record = createHolderRecord();
  recordHolder(overlay, record);
  if (runs !== undefined && runs.length > 0) writeRuns(runs, overlay, base);
  else if (base.fontVariantCaps === 'small-caps') writeRuns([{ text }], overlay, base);
  else {
    overlay.replaceChildren();
    // Not `innerText`, which turns each newline into a `<br>` the caret
    // walkers cannot count and U+2028 into a space.
    appendHung(overlay, text, 0, hungSpans(text), (into, stretch, at) => {
      appendOverlayText(into, stretch, text.charCodeAt(at + stretch.length));
    });
  }
  record.set(sourceText(overlay), false);
  return {
    adopt(el) {
      recordHolder(overlay, null);
      overlay = el;
      recordHolder(overlay, record);
    },
    expect(el, input) { record.expect(sourceText(el), input); },
    edited(el) { record.settle(sourceText(el)); },
    wrote(el, caret) {
      const shown = sourceText(el);
      const holds = endsInBreak(shown) && (caret === shown.length || record.holds());
      if (holds) appendOverlayText(el.lastElementChild ?? el, '\n');
      record.set(holds ? `${shown}\n` : shown, holds);
    },
    trim: (read) => (record.endsIn(read.map((r) => r.text).join('')) ? trimCaretHolder(read) : read),
    reseed(holds) { record.set('', holds); },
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
