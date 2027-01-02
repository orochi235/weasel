/** An open edit moving to another container: what its overlay held, taken out when the old overlay comes down and
 *  handed to the one the new container opens. */
import { useCallback, useRef } from 'react';
import type { TextStyle } from '@weasel-js/text';
import type { RunStylePatch } from '@weasel-js/text';
import type { EditDraft } from '../textEntry/overlayDraft';
import type { HistorySteps, OverlayHistory } from '../textEntry/overlayHistory';
import type { ScrollState } from '../overlayBox/overlayScroll';
import { readSelectionOffsets } from '../domText/overlaySelection';
import { focusedIn } from '../ownDocument';
import type { TextEditSelection } from '../textEditTypes';

/** What an open edit carries from one container's overlay to the next. */
export interface CarriedEdit {
  readonly id: string;
  /** The session it was opened in, as `useEditingId` counts them: an edit ended and reopened is another. */
  readonly session: number;
  readonly content: DocumentFragment;
  readonly draft: EditDraft;
  readonly hadFocus: boolean;
  readonly selection: TextEditSelection | null;
  readonly held: TextStyle | null;
  readonly steps: HistorySteps;
  /** The style armed at the caret, and the offset it was armed at. */
  readonly armed: { readonly patch: RunStylePatch; readonly at: number } | null;
  /** The user's scroll of a clipped box, from where its alignment rests. */
  readonly scroll: ScrollState;
}

/** The session open now, the latest container, the published range, and the node style held, as the hook reads them. */
export interface EditCarryHost {
  readonly liveSessionRef: { readonly current: number };
  readonly optsRef: { readonly current: { readonly container: HTMLElement | null } };
  readonly selectionRef: { readonly current: TextEditSelection | null };
  readonly nodeStyleRef: { readonly current: TextStyle | null };
  readonly pendingRef: { readonly current: RunStylePatch };
  readonly pendingAtRef: { readonly current: number | null };
}

export function useEditCarry(host: EditCarryHost) {
  const { liveSessionRef, optsRef, selectionRef, nodeStyleRef, pendingRef, pendingAtRef } = host;
  const carryRef = useRef<CarriedEdit | null>(null);

  /** The edit carried for `id` in `session`, taken once it has a container to open in, or once the edit ends. One
   *  carried for any other edit is dropped. */
  const takeCarry = useCallback((id: string | null, session: number, hasContainer: boolean): CarriedEdit | null => {
    const carried = carryRef.current?.id === id && carryRef.current.session === session ? carryRef.current : null;
    carryRef.current = hasContainer ? null : carried;
    return carried;
  }, []);

  /** Put back a carry taken for a commit the host's write threw out of, so the edit can still be committed. */
  const putCarry = useCallback((carried: CarriedEdit | null) => {
    if (carried) carryRef.current = carried;
  }, []);

  /** As `overlay` comes down: when the edit it was opened in, `id` in `session`, is still open, in a container other
   *  than `container`, carry it. */
  const stashCarry = useCallback((
    id: string, session: number, container: HTMLElement, overlay: HTMLElement, draft: EditDraft,
    history: OverlayHistory, scroll: () => ScrollState, finishComposition: () => void,
  ) => {
    if (liveSessionRef.current !== session || optsRef.current.container === container) return;
    finishComposition();
    const selection = readSelectionOffsets(overlay) ?? selectionRef.current;
    const hadFocus = overlay.contains(focusedIn(overlay));
    const content = overlay.ownerDocument.createDocumentFragment();
    content.append(...overlay.childNodes);
    const at = pendingAtRef.current;
    carryRef.current = {
      id, session, content, draft, hadFocus, selection, held: nodeStyleRef.current, steps: history.steps(),
      armed: at === null ? null : { patch: pendingRef.current, at }, scroll: scroll(),
    };
  }, [liveSessionRef, optsRef, selectionRef, nodeStyleRef, pendingRef, pendingAtRef]);

  return { takeCarry, putCarry, stashCarry };
}
