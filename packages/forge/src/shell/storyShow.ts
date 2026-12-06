import { useCallback, useEffect, useState } from 'react';

/**
 * Calls `done` once `host`'s fonts are ready and a frame has painted after, or at once then while its document is
 * hidden, which runs no frames until it is shown; returns the cancel.
 */
export function afterPaint(host: HTMLElement, done: () => void): () => void {
  let canceled = false;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const doc = host.ownerDocument;
  const finish = () => {
    if (canceled) return;
    canceled = true;
    doc.removeEventListener('visibilitychange', onHide);
    done();
  };
  const onHide = () => {
    if (doc.visibilityState !== 'hidden') return;
    cancelAnimationFrame(frame);
    finish();
  };
  const { fonts } = doc;
  if (!fonts) finish();
  else {
    // A frame callback runs before that frame paints; a task it posts runs after.
    const waitFrame = () => {
      if (canceled) return;
      if (doc.visibilityState === 'hidden') return finish();
      doc.addEventListener('visibilitychange', onHide);
      frame = requestAnimationFrame(() => {
        timer = setTimeout(finish, 0);
      });
    };
    void fonts.ready.then(waitFrame, waitFrame);
  }
  return () => {
    canceled = true;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    doc.removeEventListener('visibilitychange', onHide);
  };
}

/**
 * Whether a story host renders its content: while it is near the viewport, or while a caller of `show` holds it.
 * `show` resolves once the content has painted, with the release.
 */
export function useStoryShow(
  host: HTMLElement | null,
  inView: boolean,
): { live: boolean; show: () => Promise<() => void> } {
  const [held, setHeld] = useState(0);
  const [waiters] = useState<(() => void)[]>(() => []);
  // Set while the host is unmounted, so a `show` called then answers at once rather than waiting on an effect.
  const [mount] = useState({ gone: false });
  // Bumped by every `show`, so a waiter is picked up even when a release in the same batch leaves `held` unchanged.
  const [asked, setAsked] = useState(0);
  const live = inView || held > 0;

  const show = useCallback(
    () =>
      new Promise<() => void>((resolve) => {
        if (mount.gone) {
          resolve(() => {});
          return;
        }
        let released = false;
        const release = () => {
          if (released) return;
          released = true;
          setHeld((n) => n - 1);
        };
        waiters.push(() => resolve(release));
        setHeld((n) => n + 1);
        setAsked((n) => n + 1);
      }),
    [waiters, mount],
  );

  useEffect(() => {
    if (!host || !live || waiters.length === 0) return;
    const waiting = waiters.splice(0);
    let settled = false;
    const cancel = afterPaint(host, () => {
      settled = true;
      for (const resolve of waiting) resolve();
    });
    return () => {
      cancel();
      if (!settled) waiters.unshift(...waiting);
    };
  }, [host, live, asked, waiters]);

  // A caller still waiting when the host goes finds it gone rather than hanging.
  useEffect(() => {
    mount.gone = false;
    return () => {
      mount.gone = true;
      for (const resolve of waiters.splice(0)) resolve();
    };
  }, [waiters, mount]);

  return { live, show };
}
