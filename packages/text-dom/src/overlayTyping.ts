/**
 * Text entering the edit overlay. The browser inserts a typed character
 * itself, which keeps the keystroke on its undo stack and lets input that
 * names its own range (a text replacement, the double-space period) land
 * there. The hook inserts by hand only where the browser would pick the wrong
 * run: under an armed style, at a caret between two run spans, and over a
 * selection, which takes the style of its first character as a paste over it does.
 *
 * A paste or a drop is never the browser's to insert: it would land as
 * whatever markup the clipboard held. It is read into runs and written
 * through them.
 */

import { runsToPlainText, supersededKey, type RunStylePatch, type StyledRun } from '@weasel-js/text';
import { domPositionToCharOffset, domToRuns, normalizeSmallCaps, type OverlayRunBase } from './domRuns';
import { BREAK_ATTR, inBreakStandIn } from './overlayBreaks';
import { selectionIn } from './ownDocument';
import { readSelectionOffsets, selectOffsets, writeRunsPreservingSelection } from './overlaySelection';
import { withArmed } from './armedStyle';
import { clipboardRuns } from './pasteRuns';
import { replaceRunRange, runStyleAt } from './runSplice';
import type { TextEditSelection } from './textEditTypes';
import { changeKind, historyInput, type OverlayHistory } from './overlayHistory';

/** Put small-caps letters back in the pieces their case belongs in after
 *  an edit, keeping the caret. Never mid-composition: rewriting the DOM
 *  under an IME ends the composition. */
function resplitSmallCaps(overlay: HTMLElement, base: OverlayRunBase, e?: Event): void {
  if ((e as InputEvent | undefined)?.isComposing === true) return;
  const at = readSelectionOffsets(overlay);
  if (normalizeSmallCaps(overlay, base) && at) selectOffsets(overlay, at);
}

/** Whether `ie` names a range of its own to replace, apart from a collapsed caret. */
function namesItsRange(ie: InputEvent, caret: Range): boolean {
  const target = ie.getTargetRanges?.()[0];
  return target !== undefined && caret.collapsed && !target.collapsed;
}

/** The characters `ie` replaces: the range it names, else the selection. */
function replacedOffsets(overlay: HTMLElement, ie: InputEvent, host: TypingHost): TextEditSelection | null {
  const target = ie.getTargetRanges?.()[0];
  if (target && overlay.contains(target.startContainer) && overlay.contains(target.endContainer)) {
    const a = domPositionToCharOffset(overlay, target.startContainer, target.startOffset);
    const b = domPositionToCharOffset(overlay, target.endContainer, target.endOffset);
    return { start: Math.min(a, b), end: Math.max(a, b) };
  }
  return readSelectionOffsets(overlay) ?? host.lastRange();
}

/**
 * `pasted` styled for where it lands: the run it joins and any armed style
 * underneath, its own emphasis on top.
 */
function styledForRange(
  pasted: readonly StyledRun[], runs: readonly StyledRun[], at: TextEditSelection, pending: RunStylePatch,
): StyledRun[] {
  // Over a selection, the first character replaced; at a caret, the one before it.
  const base = withArmed(runStyleAt(runs, at.start === at.end ? at.start : at.start + 1), pending);
  return pasted.map((run) => {
    const styled: Record<string, unknown> = { ...base, ...run };
    const superseded = supersededKey(run);
    if (superseded !== undefined) delete styled[superseded];
    return styled as unknown as StyledRun;
  });
}

/** Whether `range` sits in a break stand-in or takes in any of one, whose line feed the browser would keep. */
function touchesStandIn(overlay: HTMLElement, range: Range): boolean {
  if (inBreakStandIn(overlay, range.startContainer) || inBreakStandIn(overlay, range.endContainer)) return true;
  return !range.collapsed && Array.from(overlay.querySelectorAll(`[${BREAK_ATTR}]`)).some((el) => range.intersectsNode(el));
}

const NONE: RunStylePatch = Object.freeze({});

/** The style armed for input over `at`: only a caret holds one, and only the caret it was armed at. */
function armedFor(host: TypingHost, at: TextEditSelection | null): RunStylePatch {
  return at && at.start === at.end ? host.pending(at.start) : NONE;
}

const PASTES: ReadonlySet<string> = new Set(['insertFromPaste', 'insertFromDrop']);
const LINE_BREAKS: ReadonlySet<string> = new Set(['insertLineBreak', 'insertParagraph']);

/** What the typing handlers read from, and report to, the edit that owns the overlay. */
export interface TypingHost {
  /** The style armed for the next character at the caret `at`; no keys when none is armed there. */
  pending: (at: number) => RunStylePatch;
  /** The node style run spans are split by. */
  base: () => OverlayRunBase;
  /** The last range published inside the overlay, for when the DOM selection has left it. */
  lastRange: () => TextEditSelection | null;
  /** The runs were rewritten, any armed style spent, and the selection now covers `range`. */
  onWritten: (range: TextEditSelection) => void;
  /** The overlay's text changed, by the browser's hand or this module's. */
  onEdited: () => void;
  /** The edit's undo, which every input is recorded in and the history inputs step. */
  history: Omit<OverlayHistory, 'steps'>;
}

/** The overlay's `beforeinput`, `input` and composition listeners. */
export function typingHandlers(overlay: HTMLElement, host: TypingHost): {
  onBeforeInput: (ie: InputEvent) => void;
  onInput: (e: Event) => void;
  onCompositionStart: () => void;
  onCompositionEnd: () => void;
} {
  const edited = (e?: Event): void => {
    resplitSmallCaps(overlay, host.base(), e);
    host.onEdited();
  };

  const onPaste = (ie: InputEvent): void => {
    // An engine that hands the event no data inserts for itself.
    const at = ie.dataTransfer ? replacedOffsets(overlay, ie, host) : null;
    if (!ie.dataTransfer || !at) return;
    ie.preventDefault();
    const pasted = clipboardRuns(ie.dataTransfer);
    if (pasted.length === 0) return;
    const runs = domToRuns(overlay);
    const next = replaceRunRange(runs, at.start, at.end, styledForRange(pasted, runs, at, armedFor(host, at)));
    const after = at.start + runsToPlainText(pasted).length;
    const caret = { start: after, end: after };
    writeRunsPreservingSelection(overlay, next, caret, host.base());
    host.onWritten(caret);
    host.onEdited();
  };

  const onBeforeInput = (ie: InputEvent): void => {
    const step = historyInput(ie.inputType);
    if (step) {
      ie.preventDefault();
      host.history[step]();
      return;
    }
    host.history.before(changeKind(ie.inputType));
    if (PASTES.has(ie.inputType)) { onPaste(ie); return; }
    const sel = selectionIn(overlay);
    const caret = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    if (LINE_BREAKS.has(ie.inputType)) { onLineBreak(ie); return; }
    if (ie.inputType !== 'insertText' || !ie.data) return;
    if (caret && namesItsRange(ie, caret)) return;
    if (caret && !caret.collapsed) {
      const over = readSelectionOffsets(overlay) && replacedOffsets(overlay, ie, host);
      if (over && over.start !== over.end) { ie.preventDefault(); typeThrough(over, ie.data, NONE); }
      return;
    }

    // A browser types into the text node holding the caret, which is the run `runStyleAt` names unless the caret
    // opens that node after earlier text. Anywhere else it would pick a span of its own, so the character is written
    // through the runs: under an armed style, and at a caret between two run spans, at the start of a later run's
    // text, or in an overlay with no text yet, where it takes the run before it, as the caret's `rangeStyle` reports. Rebuilt from the runs rather than spliced into the DOM: `insertNode` inside a
    // run span nests a new span within it, and `domToRuns` reads styling down the ancestor chain.
    const at = readSelectionOffsets(overlay) ?? host.lastRange();
    if (!at || at.start !== at.end) return;
    const pending = armedFor(host, at);
    if (Object.keys(pending).length === 0 && !strays(caret, at)) return;
    ie.preventDefault();
    typeThrough(at, ie.data, pending);
  };

  /** A line break goes through the runs under an armed style, which the browser would not give it, and in a break
   *  stand-in, where a typed line feed could not be told from the one standing in. */
  const onLineBreak = (ie: InputEvent): void => {
    const sel = selectionIn(overlay);
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    const at = readSelectionOffsets(overlay);
    if (!range || !at) return;
    const pending = armedFor(host, at);
    if (Object.keys(pending).length === 0 && !touchesStandIn(overlay, range)) return;
    ie.preventDefault();
    typeThrough(at, '\n', pending);
  };

  /** Whether the browser, typing at `caret`, would pick a span other than the run `runStyleAt` names at `at`. */
  const strays = (caret: Range | null, at: TextEditSelection): boolean => {
    if (!caret?.collapsed || !overlay.contains(caret.startContainer)) return false;
    return caret.startContainer.nodeType !== 3 || (caret.startOffset === 0 && at.start > 0);
  };

  /** Put `text` over `at` by rewriting the runs, styled for where it lands. */
  const typeThrough = (at: TextEditSelection, text: string, pending: RunStylePatch): void => {
    const runs = domToRuns(overlay);
    const next = replaceRunRange(runs, at.start, at.end, styledForRange([{ text }], runs, at, pending));
    const after = at.start + text.length;
    const caret = { start: after, end: after };
    writeRunsPreservingSelection(overlay, next, caret, host.base());
    host.onWritten(caret);
    host.onEdited();
  };

  /** Where a composition opened that goes through the runs once it commits, and the style armed there: the caret
   *  moving as the input method types abandons what is armed before it commits. */
  let composing: { start: number; pending: RunStylePatch } | null = null;

  // A composition lands where typing would: under an armed style, or in the run before a caret the browser would
  // type elsewhere from.
  const onCompositionStart = (): void => {
    host.history.startCompose();
    const sel = selectionIn(overlay);
    const caret = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    const at = readSelectionOffsets(overlay) ?? host.lastRange();
    const pending = armedFor(host, at);
    const routed = at !== null && (Object.keys(pending).length > 0 || (at.start === at.end && strays(caret, at)));
    composing = routed ? { start: at.start, pending } : null;
  };

  // Chrome sends the composition's last `input` while it is still composing,
  // so this is the first point the DOM may be rewritten.
  const commitComposition = (): void => {
    const armed = composing;
    composing = null;
    const end = readSelectionOffsets(overlay)?.end;
    if (!armed || end === undefined || end <= armed.start) { edited(); return; }
    const at = { start: armed.start, end: armed.start };
    const typed = runsToPlainText(domToRuns(overlay)).slice(armed.start, end);
    const runs = replaceRunRange(domToRuns(overlay), armed.start, end, []);
    const next = replaceRunRange(runs, armed.start, armed.start, styledForRange([{ text: typed }], runs, at, armed.pending));
    writeRunsPreservingSelection(overlay, next, { start: end, end }, host.base());
    host.onWritten({ start: end, end });
    host.onEdited();
  };

  const onCompositionEnd = (): void => {
    commitComposition();
    host.history.endCompose();
  };

  return { onBeforeInput, onInput: edited, onCompositionStart, onCompositionEnd };
}
