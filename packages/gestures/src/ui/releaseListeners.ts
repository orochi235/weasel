/** What a tracker of held pointers hears on a document and its window. `down` is optional: a press elsewhere on the
 *  document matters only to a tracker following one pointer. */
export interface ReleaseHandlers {
  up: EventListener;
  move: EventListener;
  blur: EventListener;
  down?: EventListener;
}

/** Listen for `handlers` on `doc` in the capture phase, and for `blur` on its window, until the returned function is
 *  called. Capture, so nothing that stops propagation can hide a release. */
export function listenOn(doc: Document, handlers: ReleaseHandlers): () => void {
  const win = doc.defaultView;
  const { down } = handlers;
  doc.addEventListener('pointerup', handlers.up, true);
  doc.addEventListener('pointercancel', handlers.up, true);
  doc.addEventListener('pointermove', handlers.move, true);
  if (down) doc.addEventListener('pointerdown', down, true);
  win?.addEventListener('blur', handlers.blur);
  return () => {
    doc.removeEventListener('pointerup', handlers.up, true);
    doc.removeEventListener('pointercancel', handlers.up, true);
    doc.removeEventListener('pointermove', handlers.move, true);
    if (down) doc.removeEventListener('pointerdown', down, true);
    win?.removeEventListener('blur', handlers.blur);
  };
}
