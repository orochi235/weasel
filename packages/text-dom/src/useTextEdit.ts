/**
 * In-place text editing via a contenteditable overlay positioned over the
 * text node's screen-space pose. Enter / blur commit; Shift+Enter inserts a
 * newline. The host hides the node it's editing so the overlay isn't drawn
 * twice: text-tools paints a stand-in without its text (core's
 * `registerPaintStandIn`); a plain text layer takes `isHidden`.
 */

import { useCallback, useEffect, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import {
  effectiveRangeStyle, resolveTextStyle,
  type InheritedStyle, type RangeRuns, type RangeStyle, type ResolvedTextStyle, type RunStylePatch, type TextStyle,
} from '@weasel-js/text';
import { armedOver, usePendingStyle } from './textEntry/armedStyle';
import { openEditOverlay, type EditedFrame, type EditedNode } from './editing/editOverlay';
import { useEditingId } from './editing/editSession';
import { useHeldNodeStyle } from './editing/heldNodeStyle';
import { isPlainText, openingRuns, saversFor, type EditDraft } from './textEntry/overlayDraft';
import { useEditEnd } from './editing/editEnd';
import { createOverlayEdits, type OverlayContent } from './textEntry/overlayEdits';
import { useEditCarry, type CarriedEdit } from './editing/overlayCarry';
import { useOverlayFollow } from './overlayBox/overlayFollow';
import type { OverlayHistory } from './textEntry/overlayHistory';
import { listenToOverlay } from './editing/overlayListeners';
import { isCaretAt } from './domText/overlaySelection';
import { usePublishedRange } from './editing/publishedRange';
import { useSelectionStyling } from './editing/selectionStyling';
import { useStartEdit, type StartEditHost } from './editing/startEdit';
import { TEXT_EDIT_FONT_HOLD } from './textEditTypes';
import type { TextEditContent, UseTextEditOptions, UseTextEditReturn } from './textEditTypes';

/** In-place text editing via a contenteditable overlay positioned over the text node's screen-space pose. */
export function useTextEdit(
  opts: UseTextEditOptions,
): UseTextEditReturn {
  const optsRef = useLatest(opts);

  const [editingId, setEditingId, liveIdRef, session, liveSessionRef] = useEditingId(optsRef);
  // The session the overlay belongs to, which what it publishes is kept under.
  const publishingRef = useRef(session);
  const publishing = { session, publishingRef };
  // `applyStyleToSelection` needs the node being edited to reach its
  // `TextStyle`, and is called from event handlers rather than from render.
  const editingIdRef = useLatest(editingId);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const { nodeStyle, nodeStyleRef, baseRef, holdNodeStyle, styleOf, restyleNode, placeRef } = useHeldNodeStyle(optsRef, publishing);
  const follow = useOverlayFollow();
  const moveCaretRef = useRef<StartEditHost['moveCaretRef']['current']>(null);
  const draftRef = useRef<EditDraft | null>(null);
  const { pendingStyle, pendingRef, pendingAtRef, armPending, dropPending, pendingAt } = usePendingStyle(publishing);
  const historyRef = useRef<OverlayHistory | null>(null);
  /** The mounted overlay's content, and the session it was mounted for. */
  const contentRef = useRef<{ readonly session: number; readonly content: OverlayContent } | null>(null);
  const inherited: InheritedStyle = editingId === null
    ? {} : { style: nodeStyle ?? opts.getStyle(editingId), paint: opts.getPaint?.(editingId) };
  const { selection, rangeStyle, rangeRuns, selectionRef, publishRange, syncSelection, clearSelection } =
    usePublishedRange(overlayRef, pendingAtRef, dropPending, inherited, publishing);

  const { takeCarry, putCarry, stashCarry } = useEditCarry({
    liveSessionRef, optsRef, selectionRef, nodeStyleRef, pendingRef, pendingAtRef,
  });

  const { commit, cancelEdit } = useEditEnd({
    liveIdRef, liveSessionRef, overlayRef, draftRef, nodeStyleRef, optsRef, takeCarry, putCarry, holdNodeStyle, setEditingId,
  });

  const { startEdit, takeCaret } = useStartEdit({ liveIdRef, liveSessionRef, moveCaretRef, draftRef, commit, setEditingId });

  const isEditing = useCallback((id: string) => editingId === id, [editingId]);

  const openOverlay = useCallback(() => (
    publishingRef.current === liveSessionRef.current ? overlayRef.current : null
  ), [liveSessionRef]);

  const sendDraft = useCallback((overlay: HTMLElement) => {
    if (overlay !== openOverlay()) return;
    const id = editingIdRef.current;
    if (id !== null && contentRef.current) optsRef.current.onContent?.(id, contentRef.current.content.read);
    if (overlay !== openOverlay()) return;
    const draft = id !== null && draftRef.current?.changed(overlay, nodeStyleRef.current, saversFor(optsRef.current, id));
    if (id !== null && draft) optsRef.current.onInput?.(id, draft);
  }, [editingIdRef, optsRef, nodeStyleRef, openOverlay]);

  const writeContent = useCallback((next: TextEditContent): boolean => {
    const open = contentRef.current;
    if (open?.session !== liveSessionRef.current) return false;
    open.content.write(next);
    return true;
  }, [liveSessionRef]);

  const { applyStyleToSelection, toggleStyle, focusRef } = useSelectionStyling({
    openOverlay, editingIdRef, optsRef, draftRef, historyRef, styleOf, restyleNode, baseRef, sendDraft,
    pendingAt, armPending, selectionRef, publishRange,
  });

  useEffect(() => {
    const { container, getStyle, getPaint } = optsRef.current;
    const carried = takeCarry(editingId, session, container != null);
    publishingRef.current = session;
    // A carried edit keeps what it published, while it waits for a container too.
    if (!carried) clearSelection();
    holdNodeStyle(editingId == null ? null : carried?.held ?? null);
    if (editingId == null || !container) return;

    const style = (baseRef.current = resolveTextStyle(carried?.held ?? getStyle(editingId), getPaint?.(editingId)));
    const { caret, focused, asked } = takeCaret(carried);
    const node = editedNode(optsRef.current, editingId, style, carried && { ...carried, hadFocus: focused });
    const frame = editedFrame(optsRef, editingId, baseRef, styleOf);
    const holdFor = optsRef.current.fontHold ?? TEXT_EDIT_FONT_HOLD;
    const opened = openEditOverlay(container, node, frame, holdFor, caret);
    const { overlay, boxes, draft, place } = opened;
    draftRef.current = draft;
    overlayRef.current = overlay;
    focusRef.current = boxes.scroller.focus;
    placeRef.current = place;
    moveCaretRef.current = { session, move: (to) => { opened.moveCaret(to); syncSelection(); } };
    // Publish now rather than on the `selectionchange` task — a control mounted
    // alongside the editor would otherwise render one frame with no selection.
    if (focused) syncSelection();
    else if (carried?.selection) publishRange(overlay, carried.selection);

    const { history, typing, content } = createOverlayEdits(overlay, {
      holder: draft.holder,
      plain: () => isPlainText(optsRef.current, editingId),
      pending: pendingAt,
      base: () => baseRef.current,
      lastRange: () => selectionRef.current,
      nodeStyle: () => nodeStyleRef.current,
      restyle: (held) => restyleNode(overlay, editingId, held),
      follow: () => {
        place();
        boxes.scroller.reveal();
      },
      dropPending, publishRange, sendDraft, steps: carried?.steps,
    });
    historyRef.current = history;
    contentRef.current = { session, content };
    if (carried?.armed && isCaretAt(selectionRef.current, carried.armed.at)) armPending(carried.armed.patch, carried.armed.at);
    if (carried) boxes.scroller.seed(carried.scroll);
    if (asked) boxes.scroller.revealExplicit();

    // The overlay's own ways out end only the edit it was opened for: a blur can reach it after another has opened.
    const own = (end: () => void) => () => { if (liveSessionRef.current === session) end(); };
    const stopListening = listenToOverlay(overlay, boxes.scroll, {
      optsRef, commit: own(commit), cancel: own(cancelEdit), history, toggleStyle, typing, syncSelection,
    });

    const stopFollowing = follow(place);
    optsRef.current.onContent?.(editingId, content.read);

    return () => {
      stashCarry(editingId, session, container, overlay, draft, history, boxes.scroller.state(), typing.finishComposition);
      stopFollowing();
      stopListening();
      placeRef.current = () => {};
      focusRef.current = moveCaretRef.current = null;
      opened.remove();
      overlayRef.current = null;
      historyRef.current = contentRef.current = null;
    };
  }, [editingId, session, opts.container, optsRef, takeCarry, takeCaret, stashCarry, commit, cancelEdit, syncSelection, clearSelection,
      follow, toggleStyle, dropPending, armPending, publishRange, holdNodeStyle, sendDraft, restyleNode, pendingAt,
      selectionRef, baseRef, nodeStyleRef, placeRef, focusRef, styleOf, liveSessionRef]);

  return {
    editingId, startEdit, cancelEdit, commitEdit: commit, writeContent, isEditing, nodeStyle,
    selection, rangeStyle, pendingStyle, applyStyleToSelection, toggleStyle,
    effectiveStyle: editingId === null ? null : shownStyle(inherited, rangeStyle, pendingStyle, rangeRuns),
  };
}

/** What an overlay opens on: the node `id` in `style`, or the edit of it carried from another container. */
function editedNode(
  opts: Pick<UseTextEditOptions, 'getText' | 'getRuns' | 'isPlain'>, id: string, style: ResolvedTextStyle, carried: CarriedEdit | null,
): EditedNode {
  return { text: opts.getText(id), runs: openingRuns(opts, id), style, carried: carried ?? undefined };
}

/** Where the node `id` is on screen now, and the style the edit holds it in, read through the latest options. */
function editedFrame(
  optsRef: { readonly current: Pick<UseTextEditOptions, 'getScreenPose' | 'getClipRect'> },
  id: string,
  baseRef: { readonly current: ResolvedTextStyle },
  styleOf: (id: string) => TextStyle | undefined,
): EditedFrame {
  return {
    pose: () => optsRef.current.getScreenPose(id),
    clip: () => optsRef.current.getClipRect?.(id) ?? null,
    style: () => baseRef.current,
    tracking: () => styleOf(id)?.letterSpacing,
  };
}

function shownStyle(
  { style, paint }: InheritedStyle,
  rangeStyle: RangeStyle | null,
  pendingStyle: RunStylePatch,
  rangeRuns: RangeRuns | undefined,
): RangeStyle {
  // The runs describe the range only while nothing is armed over it: armed styling is not in them.
  const armed = Object.keys(pendingStyle).length > 0;
  return effectiveRangeStyle(
    armedOver(rangeStyle ?? {}, pendingStyle),
    style,
    paint,
    armed ? undefined : rangeRuns,
  );
}

