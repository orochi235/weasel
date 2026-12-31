import { watchOpenTree } from '@weasel-js/labkit/loupe';

export type CaptureEvent = readonly [type: string, listener: EventListener];

export function listenToCaptureEvents(target: Window, events: readonly CaptureEvent[]): () => void {
  const attach = (root: Window | ShadowRoot) => {
    for (const [type, listener] of events) root.addEventListener(type, listener, true);
    return () => {
      for (const [type, listener] of events) root.removeEventListener(type, listener, true);
    };
  };
  const off = attach(target);
  const stop = watchOpenTree(target.document, undefined, attach);
  return () => {
    stop();
    off();
  };
}
