/**
 * How an open edit changes its overlay: typing, and stepping its undo history. Either way the change ends the same:
 * the caret holder is told, the overlay follows its new line count, the change is a step, and the draft goes out.
 */
import { runsToPlainText, type TextStyle } from '@weasel-js/text';
import { domToRuns, type OverlayRunBase } from '../domText/domRuns';
import { overlayHistory, type HistorySteps, type OverlayHistory, type OverlayState } from './overlayHistory';
import type { CaretHolder } from './overlaySeed';
import { readSelectionOffsets, writeRunsPreservingSelection } from '../domText/overlaySelection';
import { typingHandlers, type TypingHost } from './overlayTyping';
import type { TextEditSelection } from '../textEditTypes';

/** What an overlay's edits read and report to. */
export interface OverlayEditsHost extends Pick<TypingHost, 'pending' | 'base' | 'lastRange' | 'plain'> {
  /** The overlay's caret holder. */
  readonly holder: CaretHolder;
  /** The node style the edit holds, which a history step records. */
  readonly nodeStyle: () => TextStyle | null;
  /** Hold `style` as the node's, or the node's own for `null`, and dress the overlay in it. */
  readonly restyle: (style: TextStyle | null) => OverlayRunBase;
  /** Put the overlay over the node again and keep the caret in view, after its text changed. */
  readonly follow: () => void;
  /** Drop any style armed at the caret. */
  readonly dropPending: () => void;
  readonly publishRange: (overlay: HTMLElement, range: TextEditSelection) => void;
  readonly sendDraft: (overlay: HTMLElement) => void;
  /** The steps of the edit's history in the overlay before this one, when it moved here from another. */
  readonly steps?: HistorySteps;
}

/** `overlay`'s undo history, and the typing listeners that record every input in it. */
export function createOverlayEdits(
  overlay: HTMLElement,
  host: OverlayEditsHost,
): { history: OverlayHistory; typing: ReturnType<typeof typingHandlers> } {
  const { holder } = host;
  const written = (range: TextEditSelection) => {
    holder.wrote(overlay, range.start === range.end ? range.end : null);
    host.dropPending();
    host.publishRange(overlay, range);
  };
  // Typing can change the line count; re-placing on `input` rather than on the
  // next frame keeps a center/bottom-aligned overlay from jumping a frame late.
  // The step is recorded before the draft goes out: a host that moves the edit
  // to another overlay from its draft callback carries the history as it stands.
  const edited = () => {
    host.follow();
    history.after();
    host.sendDraft(overlay);
  };
  const history = overlayHistory({
    read: (): OverlayState | null => {
      const at = readSelectionOffsets(overlay) ?? host.lastRange();
      const runs = domToRuns(overlay);
      const own = holder.trim(runs);
      return at && { runs: own, selection: at, style: host.nodeStyle(), holder: runsToPlainText(own).length < runsToPlainText(runs).length };
    },
    write: ({ runs, selection: at, style: held, holder: holds }) => {
      const base = host.restyle(held);
      holder.reseed(holds === true);
      writeRunsPreservingSelection(overlay, runs, at, base);
      written(at);
      edited();
    },
  }, host.steps);
  const typing = typingHandlers(overlay, {
    pending: host.pending,
    base: host.base,
    ...(host.plain ? { plain: host.plain } : {}),
    holder,
    lastRange: host.lastRange,
    onWritten: written,
    onEdited: edited,
    history,
  });
  return { history, typing };
}
