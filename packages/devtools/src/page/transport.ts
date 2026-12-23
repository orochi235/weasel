/**
 * How devtools messages travel. A transport sends one side's messages and
 * hears the other side's; the session neither knows nor cares which kind it has.
 */
import { createEmitter } from '@weasel-js/registry';
import type { PageMessage, PanelMessage } from './protocol';

/** One end of a connection: it sends `Out` and hears `In`. */
export interface DevtoolsTransport<Out, In> {
  send(message: Out): void;
  /** Hear the other side. Returns this subscription's unsubscribe. A listener subscribed twice is called once per
   *  message until both subscriptions end, and one that throws stops no other. */
  onMessage(listener: (message: In) => void): () => void;
}

/** The page's end of a connection. */
export type PageTransport = DevtoolsTransport<PageMessage, PanelMessage>;
/** The panel's end of a connection. */
export type PanelTransport = DevtoolsTransport<PanelMessage, PageMessage>;

/** Marks devtools traffic among whatever else a page posts to its window. */
export const DEVTOOLS_ENVELOPE = 'weasel-devtools';

/** A devtools message as posted to a window. */
export interface DevtoolsEnvelope {
  source: typeof DEVTOOLS_ENVELOPE;
  side: 'page' | 'panel';
  message: PageMessage | PanelMessage;
}

/** Whether a posted message's `data` is devtools traffic. */
export function isDevtoolsEnvelope(data: unknown): data is DevtoolsEnvelope {
  if (typeof data !== 'object' || data === null) return false;
  const { source, side, message } = data as Partial<DevtoolsEnvelope>;
  return source === DEVTOOLS_ENVELOPE && (side === 'page' || side === 'panel')
    && typeof message === 'object' && message !== null;
}

/** Whether `e` was posted from this window rather than by another frame. Every real sender, the page and an
 *  extension's content script, posts on the page's own window; jsdom sets no `source`, so null passes. */
export function fromThisWindow(e: MessageEvent): boolean {
  return e.source === null || e.source === window;
}

function pair<A, B>(): [DevtoolsTransport<A, B>, DevtoolsTransport<B, A>] {
  const toA = createEmitter<[m: B]>();
  const toB = createEmitter<[m: A]>();
  return [
    { send: (m) => toB.emit(m), onMessage: toA.subscribe },
    { send: (m) => toA.emit(m), onMessage: toB.subscribe },
  ];
}

/** Both ends of a connection within one page: delivery is a direct, synchronous call. */
export function createInPageTransports(): { page: PageTransport; panel: PanelTransport } {
  const [page, panel] = pair<PageMessage, PanelMessage>();
  return { page, panel };
}

function windowTransport<Out extends PageMessage | PanelMessage, In>(
  side: 'page' | 'panel',
): DevtoolsTransport<Out, In> {
  const heard = createEmitter<[m: In]>();
  const onEvent = (e: MessageEvent): void => {
    if (fromThisWindow(e) && isDevtoolsEnvelope(e.data) && e.data.side !== side) heard.emit(e.data.message as In);
  };
  return {
    send(message) {
      const envelope: DevtoolsEnvelope = { source: DEVTOOLS_ENVELOPE, side, message };
      window.postMessage(envelope, '*');
    },
    onMessage(listener) {
      const off = heard.subscribe(listener);
      // Adding a listener already added does nothing.
      window.addEventListener('message', onEvent);
      return () => {
        off();
        if (heard.size === 0) window.removeEventListener('message', onEvent);
      };
    },
  };
}

/** The page's end over `window.postMessage`. It hears only panels in this same window, never another frame's. */
export function createWindowPageTransport(): PageTransport {
  return windowTransport<PageMessage, PanelMessage>('page');
}

/** The panel's end over `window.postMessage`: what a content script uses to reach the page. It reaches only this same
 *  window, so a panel for an iframe runs its transport inside that frame, as the extension's content script does. */
export function createWindowPanelTransport(): PanelTransport {
  return windowTransport<PanelMessage, PageMessage>('panel');
}
