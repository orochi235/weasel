/** The range an edit publishes: where its caret or selection is, and the styling the overlay carries across it. */
import { useCallback, useMemo, useRef } from 'react';
import { useStableByContent } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { styleAtRange, type InheritedStyle, type RangeRuns, type RangeStyle, type StyledRun } from '@weasel-js/text';
import { domToRuns } from '../domText/domRuns';
import { readSelectionOffsets, sameSelection } from '../domText/overlaySelection';
import { runStyleAt } from '../textEntry/runSplice';
import { useSessionState, type PublishingSession } from './sessionState';
import type { TextEditSelection } from '../textEditTypes';

/** The styling at a collapsed caret, read as a range: `runStyleAt`'s, which the next typed character takes. */
export function styleAtCaret(runs: readonly StyledRun[], at: number): RangeStyle {
  return runs.some((r) => r.text.length > 0) ? styleAtRange([{ ...runStyleAt(runs, at), text: ' ' }], 0, 1) : {};
}

/** What an edit publishes of its range: the runs under a selection, whose styling is read against what they inherit
 *  as of each render, or the styling at a caret, which inherits nothing. */
type PublishedRange =
  | { readonly selection: TextEditSelection; readonly rangeRuns: RangeRuns }
  | { readonly selection: TextEditSelection | null; readonly rangeRuns?: undefined; readonly caretStyle: RangeStyle | null };

const NO_RANGE: PublishedRange = { selection: null, caretStyle: null };

/**
 * The published range and its styling, for an overlay `overlayRef` holds, and the style armed at the caret, which
 * any range but the caret it was armed at abandons. `inherited` is what the edited node's runs inherit in this render.
 */
export function usePublishedRange(
  overlayRef: { readonly current: HTMLElement | null },
  pendingAtRef: { readonly current: number | null },
  dropPending: () => void,
  { style, paint }: InheritedStyle,
  publishing: PublishingSession,
) {
  const [published, setPublished] = useSessionState(publishing, NO_RANGE);
  /** The published range, mirrored in a ref: the fallback when the DOM
   *  selection has moved into editing chrome. */
  const selectionRef = useRef<TextEditSelection | null>(null);

  /** Publish `range` and the styling the overlay currently carries across it. */
  const publishRange = useCallback((overlay: HTMLElement, range: TextEditSelection) => {
    const collapsed = range.start === range.end;
    // A pending style belongs to the caret position it was armed at. Any
    // other range means the caret moved, which abandons it.
    if (pendingAtRef.current !== null
      && !(collapsed && range.start === pendingAtRef.current)) {
      dropPending();
    }
    selectionRef.current = range;
    const runs = domToRuns(overlay);
    const read = collapsed
      ? { caretStyle: styleAtCaret(runs, range.start) }
      : { rangeRuns: { runs, start: range.start, end: range.end } };
    setPublished((prev) => ({
      selection: prev.selection !== null && sameSelection(prev.selection, range) ? prev.selection : range,
      ...read,
    }));
  }, [dropPending, pendingAtRef, setPublished]);

  const syncSelection = useCallback(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const next = readSelectionOffsets(overlay);
    // A selection outside the overlay means focus moved into a control, which
    // is when the range matters most: leave it published rather than clear it.
    if (next === null) return;
    publishRange(overlay, next);
  }, [publishRange, overlayRef]);

  /** Drop the published range — the edit session it described is over. */
  const clearSelection = useCallback(() => {
    selectionRef.current = null;
    setPublished(() => NO_RANGE);
    dropPending();
  }, [dropPending, setPublished]);

  const { selection, rangeRuns } = published;
  const read = useMemo(
    () => (published.rangeRuns === undefined
      ? published.caretStyle
      : styleAtRange(published.rangeRuns.runs, published.rangeRuns.start, published.rangeRuns.end, { style, paint })),
    [published, style, paint],
  );
  // A host may answer an equal style anew each render; its effects on `rangeStyle` must not run for that.
  const rangeStyle = useStableByContent(read, deepEqual);

  return { selection, rangeRuns, rangeStyle, selectionRef, publishRange, syncSelection, clearSelection };
}
