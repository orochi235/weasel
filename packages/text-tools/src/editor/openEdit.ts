/** What an open edit holds to: the scene it opened on, whatever its host has been handed since, and a node there that
 *  can still be edited. */
import { useEffect, useMemo, useRef } from 'react';
import { asNodeId, documentOf, effectsShowing, type Scene } from '@weasel-js/core';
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

/** End `edit` once its node can no longer be edited: canceled when the node locks, which takes no write, and committed
 *  when it stops showing, which does not make it read-only. A removed node keeps its edit, since an undo brings it back. */
export function useEndWhenUneditable<TData, TLayer extends string, TPose>(
  edited: EditScene<Scene<TData, TLayer, TPose>>,
  { editingId, cancelEdit, commitEdit }: Pick<UseTextEditReturn, 'cancelEdit' | 'commitEdit' | 'editingId'>,
): void {
  useEffect(() => {
    const scene = edited.open;
    if (editingId === null || scene === null) return undefined;
    const id = asNodeId(editingId);
    // An empty draft can hide its glyphs while the saved text still has an edit surface.
    const saved = documentOf(scene);
    const shows = (): boolean => !scene.isHidden(id) || effectsShowing(saved, id, 'items').some((fx) => !scene.isHidden(fx));
    let shown = shows();
    const check = (): void => {
      if (scene.get(id) === undefined) return;
      if (scene.isLocked(id)) return cancelEdit();
      const was = shown;
      shown = shows();
      if (was && !shown) commitEdit();
    };
    check();
    return scene.subscribe(check);
  }, [edited, editingId, cancelEdit, commitEdit]);
}
