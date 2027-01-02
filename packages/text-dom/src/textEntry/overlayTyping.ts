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
 * through them, from the `paste` or `drop` event's transfer where the
 * `beforeinput` that follows carries none.
 *
 * A composition, and any input the browser will not let go of, lands in the DOM
 * first and is put through the runs once it has.
 */

import { runsToPlainText, type RunStylePatch, type StyledRun } from '@weasel-js/text';
import { normalizeSmallCaps, type OverlayRunBase } from '../domText/domRuns';
import { readSelectionOffsets, selectOffsets, writeRunsPreservingSelection } from '../domText/overlaySelection';
import { clipboardRuns } from '../paste/pasteRuns';
import { replaceRunRange } from './runSplice';
import type { TextEditSelection } from '../textEditTypes';
import { changeKind, historyInput, type OverlayHistory } from './overlayHistory';
import { landingAt, ownRuns, replacedOffsets, routedLanding, styledFor, type Landing, type LandingHost } from './overlayLanding';

/** Put small-caps letters back in the pieces their case belongs in after
 *  an edit, keeping the caret. Never mid-composition: rewriting the DOM
 *  under an IME ends the composition. */
function resplitSmallCaps(overlay: HTMLElement, base: OverlayRunBase, e?: Event): void {
  if ((e as InputEvent | undefined)?.isComposing === true) return;
  const at = readSelectionOffsets(overlay);
  if (normalizeSmallCaps(overlay, base) && at) selectOffsets(overlay, at);
}

const PASTES: ReadonlySet<string> = new Set(['insertFromPaste', 'insertFromDrop']);
const LINE_BREAKS: ReadonlySet<string> = new Set(['insertLineBreak', 'insertParagraph']);

/** What a paste or a drop carries, read out while its event is under way: a transfer goes blank once it ends. */
type Transfer = Pick<DataTransfer, 'getData'>;

/** `data`'s markup and text as they stand now. */
function heldTransfer(data: DataTransfer): Transfer {
  const held = new Map(['text/html', 'text/plain'].map((type) => [type, data.getData(type)]));
  return { getData: (type) => held.get(type) ?? '' };
}

/** What the browser puts in for `ie`, as far as it says, reading `transfer` where it carries none of its own. */
function insertedText(ie: InputEvent, transfer: Transfer | null): string {
  if (LINE_BREAKS.has(ie.inputType)) return '\n';
  if (ie.inputType?.startsWith('delete')) return '';
  return ie.data ?? (ie.dataTransfer ?? transfer)?.getData('text/plain') ?? '';
}

/** What the typing handlers read from, and report to, the edit that owns the overlay. */
export interface TypingHost extends LandingHost {
  /** Whether the text holds no styling, so a paste lands as its text and the browser's own formatting is refused. */
  plain?: () => boolean;
  /** The node style run spans are split by. */
  base: () => OverlayRunBase;
  /** The runs were rewritten, any armed style spent, and the selection now covers `range`. */
  onWritten: (range: TextEditSelection) => void;
  /** The overlay's text changed, by the browser's hand or this module's. */
  onEdited: () => void;
  /** The edit's undo, which every input is recorded in and the history inputs step. */
  history: Omit<OverlayHistory, 'steps'>;
}

/** Text the browser is putting in from `start` on, to go through the runs once it is there: in `style`, and as `runs`
 *  rather than as the browser left it, where given. */
interface Landed {
  readonly start: number;
  readonly style: RunStylePatch;
  readonly runs?: readonly StyledRun[];
}

/** Writing text into the overlay through its runs, reporting each change through `notify`. */
function runWriter(overlay: HTMLElement, host: TypingHost, edited: () => void, notify: () => void) {
  /** Put `insert` where `landing` says. */
  const put = ({ at: over, style }: Landing, insert: readonly StyledRun[]): void => {
    const { runs, at } = ownRuns(overlay, host.holder, over);
    const after = at.start + runsToPlainText(insert).length;
    const caret = { start: after, end: after };
    writeRunsPreservingSelection(overlay, replaceRunRange(runs, at.start, at.end, styledFor(style, insert)), caret, host.base());
    host.onWritten(caret);
    notify();
  };
  /** Put what the browser inserted, from `start` to the caret it left, through the runs. */
  const restyle = ({ start, style, runs: insert }: Landed): void => {
    host.holder.edited(overlay);
    const end = readSelectionOffsets(overlay)?.end ?? start;
    const { runs, at } = ownRuns(overlay, host.holder, { start, end });
    if (at.end <= at.start) { edited(); return; }
    put({ at, style }, insert ?? [{ text: runsToPlainText(runs).slice(at.start, at.end) }]);
  };
  return { put, restyle };
}

/** The overlay's `beforeinput`, `input`, `paste`, `drop` and composition listeners. */
export function typingHandlers(overlay: HTMLElement, host: TypingHost): {
  onBeforeInput: (ie: InputEvent) => void;
  onInput: (e: Event) => void;
  onPaste: (e: ClipboardEvent) => void;
  onDrop: (e: DragEvent) => void;
  onCompositionStart: () => void;
  onCompositionEnd: () => void;
  finishComposition: () => void;
} {
  /** What the history must settle before the edit is told of the next change: nothing reaches the host, which may
   *  carry the history off, until the history is current. */
  let settle: (() => void) | null = null;
  let carrying = false;
  const notify = (): void => {
    const s = settle;
    settle = null;
    s?.();
    if (carrying) host.history.after();
    else host.onEdited();
  };
  const edited = (e?: Event): void => {
    // Before the split, which reads whether the text ends in a holder.
    host.holder.edited(overlay);
    resplitSmallCaps(overlay, host.base(), e);
    notify();
  };
  const { put, restyle } = runWriter(overlay, host, edited, notify);

  /** What to do once the browser has made an input it would not let be canceled. */
  let onLanded: (() => void) | null = null;
  /** The transfer of the last `paste` or `drop`, for the `beforeinput` of that kind it goes on to make. */
  let transfer: { inputType: string; data: Transfer } | null = null;
  /** The transfer the `paste` or `drop` before `ie` held, where `ie` is the input it makes. A script's plain
   *  `beforeinput` names no input type, and so is none. */
  const heldFor = (ie: InputEvent): Transfer | null =>
    transfer !== null && transfer.inputType === ie.inputType ? transfer.data : null;
  /** The transfer `ie` carries, or the one its `paste` or `drop` did, spent by reading it. */
  const transferOf = (ie: InputEvent): Transfer | null => {
    const held = heldFor(ie);
    if (held) transfer = null;
    return ie.dataTransfer ?? held;
  };
  /** Make `ie`'s change with `now` in the browser's place, or with `landed` after it where it cannot be canceled:
   *  a rewrite ahead of the browser's own insertion would be inserted into. */
  const take = (ie: InputEvent, now: () => void, landed: () => void): void => {
    ie.preventDefault();
    if (ie.defaultPrevented) now();
    else onLanded = landed;
  };

  /** Take over `ie` where the browser would make another change than the edit's. */
  const intercept = (ie: InputEvent): void => {
    const step = historyInput(ie.inputType);
    if (step) {
      const go = (): void => host.history[step]();
      if (!ie.cancelable) host.history.before('history');
      // The browser's own undo is a change like any other where there is no step to take instead.
      take(ie, go, () => { go(); edited(); });
      return;
    }
    if (ie.inputType?.startsWith('format') && host.plain?.() === true) {
      ie.preventDefault();
      return;
    }
    host.history.before(changeKind(ie.inputType));
    if (PASTES.has(ie.inputType)) {
      // An engine that hands neither the input nor its paste or drop any data inserts for itself.
      const data = transferOf(ie);
      const over = data && replacedOffsets(overlay, ie, host);
      if (!data || !over) return;
      const styled = clipboardRuns(data);
      const runs = host.plain?.() === true && styled.length > 0 ? [{ text: runsToPlainText(styled) }] : styled;
      const landing = landingAt(overlay, host, over);
      take(ie, () => { if (runs.length > 0) put(landing, runs); }, () => restyle({ start: landing.at.start, style: landing.style, runs }));
      return;
    }
    const lineBreak = LINE_BREAKS.has(ie.inputType);
    const text = lineBreak ? '\n' : ie.inputType === 'insertText' ? ie.data : null;
    // Text a composition commits is restyled as the composition ends.
    if (!text || ie.isComposing) return;
    const landing = routedLanding(overlay, host, ie, lineBreak);
    if (landing) take(ie, () => put(landing, [{ text }]), () => restyle({ start: landing.at.start, style: landing.style }));
  };

  const onBeforeInput = (ie: InputEvent): void => {
    onLanded = null;
    // What a paste or a drop the browser goes on to make itself puts in, read before `intercept` spends it.
    const held = heldFor(ie);
    intercept(ie);
    if (ie.defaultPrevented) return;
    const at = replacedOffsets(overlay, ie, host);
    if (at) host.holder.expect(overlay, { ...at, insert: insertedText(ie, held) });
  };

  const onPaste = (e: ClipboardEvent): void => {
    transfer = e.clipboardData ? { inputType: 'insertFromPaste', data: heldTransfer(e.clipboardData) } : null;
  };
  const onDrop = (e: DragEvent): void => {
    transfer = e.dataTransfer ? { inputType: 'insertFromDrop', data: heldTransfer(e.dataTransfer) } : null;
  };

  const onInput = (e: Event): void => {
    const landed = onLanded;
    onLanded = null;
    if (landed) landed();
    else edited(e);
  };

  /** Where a composition opened that goes through the runs once it commits, and the style it takes there: by then the
   *  characters it replaced are gone, and the caret moving as it was typed has abandoned what was armed. */
  let composing: Landed | null | undefined;

  const onCompositionStart = (): void => {
    host.history.startCompose();
    const landing = routedLanding(overlay, host, null);
    composing = landing && { start: landing.at.start, style: landing.style };
  };

  // Chrome sends the composition's last `input` while it is still composing,
  // so this is the first point the DOM may be rewritten.
  // The composition's history is settled once the DOM is final and before the edit hears of it, so a canceled
  // composition's provisional step never goes out with the draft.
  const onCompositionEnd = (): void => {
    const landed = composing;
    if (landed === undefined) return;
    composing = undefined;
    settle = () => host.history.endCompose();
    if (landed) restyle(landed);
    else edited();
  };

  return {
    onBeforeInput, onInput, onPaste, onDrop, onCompositionStart, onCompositionEnd,
    finishComposition() {
      carrying = true;
      onCompositionEnd();
    },
  };
}
