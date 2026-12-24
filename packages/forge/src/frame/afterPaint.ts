/**
 * Calls `done` once `host`'s fonts are ready and a frame has painted after, or at once then while its document is
 * hidden, which runs no frames until it is shown; returns the cancel.
 */
export function afterPaint(host: HTMLElement, done: () => void): () => void {
  let canceled = false;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const doc = host.ownerDocument;
  const view = doc.defaultView;
  const finish = () => {
    if (canceled) return;
    canceled = true;
    doc.removeEventListener('visibilitychange', onHide);
    done();
  };
  const onHide = () => {
    if (doc.visibilityState !== 'hidden') return;
    view?.cancelAnimationFrame(frame);
    finish();
  };
  const { fonts } = doc;
  if (!fonts || !view) finish();
  else {
    // A frame callback runs before that frame paints; a task it posts runs after.
    const waitFrame = () => {
      if (canceled) return;
      if (doc.visibilityState === 'hidden') return finish();
      doc.addEventListener('visibilitychange', onHide);
      frame = view.requestAnimationFrame(() => {
        timer = setTimeout(finish, 0);
      });
    };
    void fonts.ready.then(waitFrame, waitFrame);
  }
  return () => {
    canceled = true;
    view?.cancelAnimationFrame(frame);
    clearTimeout(timer);
    doc.removeEventListener('visibilitychange', onHide);
  };
}
