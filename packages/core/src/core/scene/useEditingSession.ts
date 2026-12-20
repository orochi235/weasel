import { useLayoutEffect, useState } from 'react';
import { createEditingSession, isEditingSession, type EditingSession, type EditingSessionOptions } from './editingSession';
import type { Scene } from './types';

/**
 * An {@link EditingSession} over `scene`, made once per component and per
 * document: a canvas handed it selects, previews and scrolls apart from one
 * handed the scene or another session. Unlike `useScene`, it does not
 * re-render the component; the canvas it is handed subscribes itself.
 *
 * A change to `readOnly` turns the same session, which keeps its selection.
 */
export function useEditingSession<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options: EditingSessionOptions = {},
): EditingSession<TData, TLayer, TPose> {
  const document = isEditingSession(scene) ? scene.document : scene;
  const readOnly = options.readOnly ?? (isEditingSession(scene) && scene.readOnly);
  const [held, setHeld] = useState(() => createEditingSession(document, { readOnly }));
  const fresh = held.document === document ? held : createEditingSession(document, { readOnly });
  if (fresh !== held) setHeld(fresh);
  useLayoutEffect(() => { fresh.setReadOnly(readOnly); }, [fresh, readOnly]);
  return fresh;
}
