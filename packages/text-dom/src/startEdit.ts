/** The way into an edit: closing the one open on another node, and setting the caret the new one opens at. */
import { useCallback } from 'react';
import type { EditDraft } from './overlayDraft';
import type { StartEditOptions } from './textEditTypes';

/** What opening an edit reads and sets, as `useTextEdit` holds it. */
export interface StartEditHost {
  /** The id being edited and the session it was opened in, as of the last call, ahead of the render. */
  readonly liveIdRef: { readonly current: string | null };
  readonly liveSessionRef: { readonly current: number };
  readonly initialCaretRef: { current: number | 'all' | 'end' };
  /** Moves the caret of the mounted overlay, and the session it was mounted for. Null with none mounted. */
  readonly moveCaretRef: { readonly current: { session: number; move(caret: number | 'all' | 'end'): void } | null };
  readonly draftRef: { current: EditDraft | null };
  readonly commit: () => void;
  readonly setEditingId: (id: string | null) => void;
}

/** `startEdit` for the edits `host` holds. */
export function useStartEdit(host: StartEditHost): (id: string, opts?: StartEditOptions) => void {
  const { liveIdRef, liveSessionRef, initialCaretRef, moveCaretRef, draftRef, commit, setEditingId } = host;
  return useCallback((id, opts) => {
    if (liveIdRef.current === id) {
      if (opts?.caret === undefined) return;
      const open = moveCaretRef.current;
      if (open?.session === liveSessionRef.current) open.move(opts.caret);
      else initialCaretRef.current = opts.caret;
      return;
    }
    if (liveIdRef.current !== null) {
      const closing = liveSessionRef.current;
      commit();
      // An edit the commit's callbacks opened stays open. The id alone would not tell it from the edit being closed,
      // which is still open when its own `onChange` is what called this.
      if (liveIdRef.current !== null && liveSessionRef.current !== closing) return;
    }
    initialCaretRef.current = opts?.caret ?? 'all';
    draftRef.current = null;
    setEditingId(id);
  }, [liveIdRef, liveSessionRef, initialCaretRef, moveCaretRef, draftRef, commit, setEditingId]);
}
