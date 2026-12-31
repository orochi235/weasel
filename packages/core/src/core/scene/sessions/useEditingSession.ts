import { useInsertionEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  createEditingSession, isEditingSession, tellReadOnlyTurned, turnReadOnlyQuietly, type EditingSession,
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

  const turned = useRef(false);
  // Before every layout effect, a child's included; subscribers hear of it in the layout effect below.
  useInsertionEffect(() => { turned.current = turnReadOnlyQuietly(loose, readOnly); }, [loose, readOnly]);
  useLayoutEffect(() => {
    if (!turned.current) return;
    turned.current = false;
    tellReadOnlyTurned(loose);
  }, [loose, readOnly]);

  const follows = options.readOnly === undefined ? source : null;
  useLayoutEffect(() => {
    if (follows === null) return;
    // From what render read, so a host's own setReadOnly stands until the source turns.
    let last = readOnly;
    const sync = () => {
      if (follows.readOnly === last) return;
      last = follows.readOnly;
      fresh.setReadOnly(last);
    };
    sync();
    return follows.subscribe(sync);
  }, [fresh, follows, readOnly]);
  return fresh;
}
