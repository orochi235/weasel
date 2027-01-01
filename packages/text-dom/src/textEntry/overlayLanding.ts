/** Where text entering the edit overlay lands, the style it takes there, and whether the browser would give it that. */
import { runsToPlainText, snapToCodePoints, supersededKeys, type RunStylePatch, type StyledRun } from '@weasel-js/text';
import { setOwn } from '@weasel-js/registry';
import { withArmed } from './armedStyle';
import { domPositionToCharOffset, domToRuns } from '../domText/domRuns';
import { inBreakStandIn } from '../domText/overlayBreaks';
import type { CaretHolder } from './overlaySeed';
import { readSelectionOffsets } from '../domText/overlaySelection';
import { selectedIn } from '../ownDocument';
import { runStyleAt } from './runSplice';
import type { TextEditSelection } from '../textEditTypes';

/** What deciding where input lands reads of the edit. */
export interface LandingHost {
  /** The style armed for the next character at the caret `at`; no keys when none is armed there. */
  pending: (at: number) => RunStylePatch;
  /** The overlay's caret holder, which a rewrite reads the runs without and the browser's own input is settled by. */
  holder: Pick<CaretHolder, 'trim' | 'expect' | 'edited'>;
  /** The last range published inside the overlay, for when the DOM selection has left it. */
  lastRange: () => TextEditSelection | null;
}

/** The characters input replaces, within the node's own text, and the style it takes. */
export interface Landing {
  readonly at: TextEditSelection;
  readonly style: RunStylePatch;
}

/** The overlay's runs without its caret holder, and `at` kept inside their text and off the middle of a surrogate pair. */
export function ownRuns(
  overlay: HTMLElement, holder: LandingHost['holder'], at: TextEditSelection,
): { runs: StyledRun[]; at: TextEditSelection } {
  const runs = holder.trim(domToRuns(overlay));
  const length = runsToPlainText(runs).length;
  const [start, end] = snapToCodePoints(runs, Math.min(at.start, length), Math.min(at.end, length));
  return { runs, at: { start, end } };
}

/** The characters `ie` replaces: the range it names, else the selection. */
export function replacedOffsets(overlay: HTMLElement, ie: InputEvent, host: LandingHost): TextEditSelection | null {
  const target = ie.getTargetRanges?.()[0];
  if (target && overlay.contains(target.startContainer) && overlay.contains(target.endContainer)) {
    const a = domPositionToCharOffset(overlay, target.startContainer, target.startOffset);
    const b = domPositionToCharOffset(overlay, target.endContainer, target.endOffset);
    return { start: Math.min(a, b), end: Math.max(a, b) };
  }
  return readSelectionOffsets(overlay) ?? host.lastRange();
}

/** Input over `range`: it takes the style of the first character replaced, or at a caret the one before it, under any
 *  style armed there. */
export function landingAt(overlay: HTMLElement, host: LandingHost, range: TextEditSelection): Landing {
  const { at } = ownRuns(overlay, host.holder, range);
  // The runs as shown: with no other text left, the caret holder still has the style.
  const joined = runStyleAt(domToRuns(overlay), at.start, at.end);
  return { at, style: range.start === range.end ? withArmed(joined, host.pending(range.start)) : joined };
}

/**
 * Where typed text, a line break, or a composition about to begin lands when it has to go through the runs, or `null`
 * where the browser's own insertion is the same: at a caret inside the run it joins, with nothing armed. `ie` is the
 * input, where there is one yet; one that names a range of its own is the browser's too.
 */
export function routedLanding(overlay: HTMLElement, host: LandingHost, ie: InputEvent | null, lineBreak = false): Landing | null {
  const range = selectedIn(overlay)?.range;
  if (range && !range.collapsed) {
    const selected = readSelectionOffsets(overlay);
    const over = selected?.start === selected?.end ? selected : ie ? replacedOffsets(overlay, ie, host) : selected;
    return over ? landingAt(overlay, host, over) : null;
  }
  const target = ie?.getTargetRanges?.()[0];
  if (range && target && !target.collapsed) return null;
  const at = readSelectionOffsets(overlay) ?? host.lastRange();
  if (!at || at.start !== at.end) return null;
  const astray = range !== undefined && (strays(range, at)
    // A line feed typed in a stand-in could not be told from the one standing in.
    || (lineBreak && inBreakStandIn(overlay, range.startContainer)));
  return astray || Object.keys(host.pending(at.start)).length > 0 ? landingAt(overlay, host, at) : null;
}

/** Whether the browser, typing at `caret`, would pick a span other than the run `runStyleAt` names at `at`: it types
 *  into the text node holding the caret, which is that run unless the caret opens the node after earlier text. */
function strays(caret: Range, at: TextEditSelection): boolean {
  return caret.startContainer.nodeType !== 3 || (caret.startOffset === 0 && at.start > 0);
}

/** `runs` in the style of where they land, their own emphasis on top. A key a
 *  run holds as `undefined` is absent: it sets nothing, so it neither hides
 *  the landing style's value nor supersedes its pair. */
export function styledFor(style: RunStylePatch, runs: readonly StyledRun[]): StyledRun[] {
  return runs.map((run) => {
    const own: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(run)) if (value !== undefined) setOwn(own, key, value);
    const styled: Record<string, unknown> = { ...style, ...own };
    for (const key of supersededKeys(own as RunStylePatch)) delete styled[key];
    return styled as unknown as StyledRun;
  });
}
