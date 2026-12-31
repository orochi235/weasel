/** The way into an edit: closing the one open on another node, and the caret an overlay opens at. */
import { useCallback, useRef } from 'react';
import type { CarriedEdit } from './overlayCarry';
import type { EditDraft } from '../textEntry/overlayDraft';
import type { StartEditOptions, TextEditSelection } from '../textEditTypes';

type Caret = NonNullable<StartEditOptions['caret']>;

/** What opening an edit reads and sets, as `useTextEdit` holds it. */
export interface StartEditHost {
  /** The id being edited and the session it was opened in, as of the last call, ahead of the render. */
  readonly liveIdRef: { readonly current: string | null };
  readonly liveSessionRef: { readonly current: number };
  /** Moves the caret of the mounted overlay, and the session it was mounted for. Null with none mounted. */
  readonly moveCaretRef: { readonly current: { session: number; move(caret: Caret): void } | null };
  readonly draftRef: { current: EditDraft | null };
  readonly commit: () => void;
  readonly setEditingId: (id: string | null) => void;
}

/** Where an overlay opens, and whether it takes focus there. */
interface OpeningCaret {
  readonly caret: Caret | TextEditSelection;
  readonly focused: boolean;
  /** The caret was asked for of an edit already open, rather than carried or its first. */
  readonly asked: boolean;
}

/** `startEdit` for the edits `host` holds, and `takeCaret`, which answers where the overlay opening now opens. */
export function useStartEdit(host: StartEditHost) {
  const { liveIdRef, liveSessionRef, moveCaretRef, draftRef, commit, setEditingId } = host;
  const initialCaretRef = useRef<Caret>('all');
  /** The caret asked for of the open edit while it had no overlay. */
  const askedCaretRef = useRef<Caret | null>(null);

  const startEdit = useCallback((id: string, opts?: StartEditOptions): void => {
    if (liveIdRef.current === id) {
      if (opts?.caret === undefined) return;
      const open = moveCaretRef.current;
      if (open?.session === liveSessionRef.current) open.move(opts.caret);
      else askedCaretRef.current = opts.caret;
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
    askedCaretRef.current = null;
    draftRef.current = null;
    setEditingId(id);
  }, [liveIdRef, liveSessionRef, moveCaretRef, draftRef, commit, setEditingId]);

  /** An edit carried from chrome's focus leaves it there, unless a caret has been asked for since. */
  const takeCaret = useCallback((carried: CarriedEdit | null): OpeningCaret => {
    const asked = askedCaretRef.current;
    askedCaretRef.current = null;
    return {
      caret: asked ?? carried?.selection ?? initialCaretRef.current,
      focused: !carried || carried.hadFocus || asked !== null,
      asked: asked !== null,
    };
  }, []);

  return { startEdit, takeCaret };
}
