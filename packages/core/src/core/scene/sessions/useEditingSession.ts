import { useInsertionEffect, useLayoutEffect, useState } from 'react';
import {
  createEditingSession, followReadOnlyQuietly, isEditingSession, tellReadOnlyTurned, turnReadOnlyQuietly, type EditingSession,
  type EditingSessionOptions,
} from './editingSession';
import type { Scene } from '../types';

/**
 * An {@link EditingSession} over `scene`, made once per component and per
 * document: a canvas handed it selects, previews and scrolls apart from one
 * handed the scene or another session. Unlike `useScene`, it does not
 * re-render the component; the canvas it is handed subscribes itself.
 *
 * A change to `readOnly` turns the same session, which keeps its selection,
 * before any layout effect of that commit runs. Without `readOnly`, a session
 * handed another session follows that session's switch as it turns.
 */
export function useEditingSession<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options: EditingSessionOptions = {},
): EditingSession<TData, TLayer, TPose> {
  const source = isEditingSession(scene) ? scene : null;
  const document = source !== null ? source.document : scene;
  const readOnly = options.readOnly ?? (source !== null && source.readOnly);
  const [held, setHeld] = useState(() => createEditingSession(document, { readOnly }));
  const fresh = held.document === document ? held : createEditingSession(document, { readOnly });
  if (fresh !== held) setHeld(fresh);
  const loose = fresh as unknown as EditingSession<unknown, string, unknown>;

  const follows = options.readOnly === undefined ? source as unknown as typeof loose | null : null;
  const own = options.readOnly ?? false;
  useInsertionEffect(() => {
    if (follows !== null) return followReadOnlyQuietly(loose, follows);
    turnReadOnlyQuietly(loose, own);
    return undefined;
  }, [loose, follows, own]);
  useLayoutEffect(() => { tellReadOnlyTurned(loose); }, [loose, follows, own]);

  return fresh;
}
