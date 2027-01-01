/** The two ways out of an edit: a commit that writes what it changed, and a cancel that writes nothing. */
import { useCallback, useRef } from 'react';
import type { TextStyle } from '@weasel-js/text';
import type { CarriedEdit } from './overlayCarry';
import { saversFor, writeEdit, type EditDraft } from '../textEntry/overlayDraft';
import type { TextEditEnd, UseTextEditOptions } from '../textEditTypes';

/** What ending an edit reads, takes and reports, as `useTextEdit` holds it. */
export interface EditEndHost {
  /** The id being edited and the session it was opened in, as of the last call, ahead of the render. */
  readonly liveIdRef: { readonly current: string | null };
  readonly liveSessionRef: { readonly current: number };
  readonly overlayRef: { readonly current: HTMLElement | null };
  readonly draftRef: { current: EditDraft | null };
  readonly nodeStyleRef: { readonly current: TextStyle | null };
  readonly optsRef: { readonly current: UseTextEditOptions };
  readonly takeCarry: (id: string | null, session: number, hasContainer: boolean) => CarriedEdit | null;
  readonly putCarry: (carried: CarriedEdit | null) => void;
  readonly holdNodeStyle: (style: TextStyle | null) => void;
  readonly setEditingId: (id: string | null, how?: TextEditEnd) => void;
}

/**
 * `commit` and `cancelEdit` for the edit `host` holds. Each drops the draft and any carried edit first: a blur `onEnd`
 * causes reaches `commit` while the overlay is still mounted, and the node reopened before a render would take the
 * carry up again. A commit whose write throws puts both back, so the edit stays open and can be committed again, and
 * one whose write opened another edit leaves that edit open.
 */
export function useEditEnd(host: EditEndHost): { commit: () => void; cancelEdit: () => void } {
  const {
    liveIdRef, liveSessionRef, overlayRef, draftRef, nodeStyleRef, optsRef, takeCarry, putCarry, holdNodeStyle,
    setEditingId,
  } = host;

  const cancelEdit = useCallback(() => {
    draftRef.current = null;
    takeCarry(null, 0, true);
    setEditingId(null, 'cancel');
  }, [draftRef, setEditingId, takeCarry]);

  const writing = useRef<number | null>(null);
  const commit = useCallback(() => {
    const id = liveIdRef.current;
    const session = liveSessionRef.current;
    if (writing.current === session) return;
    const draft = draftRef.current;
    const carried = takeCarry(id, session, true);
    const open = openEdit(overlayRef.current, draft, nodeStyleRef.current, carried);
    draftRef.current = null;
    if (id == null || !open) return void setEditingId(null);
    const edit = open.draft.finished(open.overlay, open.held, saversFor(optsRef.current, id));
    if (edit) {
      holdNodeStyle(null);
      const previousWrite = writing.current;
      writing.current = session;
      try {
        writeEdit(optsRef.current, id, edit);
      } catch (e) {
        if (liveSessionRef.current === session) {
          draftRef.current = draft;
          putCarry(carried);
          holdNodeStyle(open.held);
        }
        throw e;
      } finally {
        writing.current = previousWrite;
      }
    }
    if (liveSessionRef.current === session) setEditingId(null);
  }, [liveIdRef, liveSessionRef, overlayRef, draftRef, nodeStyleRef, optsRef, holdNodeStyle, setEditingId, takeCarry, putCarry]);

  return { commit, cancelEdit };
}

/** The open edit's overlay, draft and held style; or, while it has no container, the carried one's, in an overlay
 *  detached from the page that commits as one would. */
function openEdit(
  overlay: HTMLElement | null, draft: EditDraft | null, held: TextStyle | null, carried: CarriedEdit | null,
): { overlay: HTMLElement; draft: EditDraft; held: TextStyle | null } | null {
  if (overlay && draft) return { overlay, draft, held };
  if (!carried) return null;
  const detached = carried.content.ownerDocument.createElement('div');
  detached.append(carried.content.cloneNode(true));
  return { overlay: detached, draft: carried.draft, held: carried.held };
}
