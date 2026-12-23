/** The scene an open edit belongs to: the one it opened on, whatever scene its host has been handed since. */
import { useEffect, useMemo, useRef } from 'react';
import type { UseTextEditReturn } from '@weasel-js/text-dom';

/** The scene of the open edit, or the host's while none is open. */
export interface EditScene<S> {
  readonly current: S;
  /** The scene of the open edit, null with none open. */
  readonly open: S | null;
  /** An edit has opened, on the host's scene. */
  begin(): void;
  /** The open edit is ending: answers its scene, and follows the host's again. */
  end(): S;
}

/** What an edit's callbacks read their scene through, `sceneRef` being the host's. */
export function useEditScene<S extends object>(sceneRef: { readonly current: S }): EditScene<S> {
  const open = useRef<S | null>(null);
  return useMemo(() => ({
    get current() { return open.current ?? sceneRef.current; },
    get open() { return open.current; },
    begin() { open.current = sceneRef.current; },
    end() {
      const scene = open.current ?? sceneRef.current;
      open.current = null;
      return scene;
    },
  }), [sceneRef]);
}

/** Cancel `edit` when `scene` is not the one it opened on: a replacement scene's node of the same id is another node. */
export function useCancelOnSceneSwap<S extends object>(
  scene: S, edited: EditScene<S>, { editingId, cancelEdit }: Pick<UseTextEditReturn, 'cancelEdit' | 'editingId'>,
): void {
  useEffect(() => {
    if (edited.open !== null && edited.open !== scene) cancelEdit();
  }, [scene, edited, editingId, cancelEdit]);
}
