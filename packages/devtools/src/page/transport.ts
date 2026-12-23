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

/** The page's end of a connection. What it hears may be anything: check it with `isPanelMessage` before reading it. */
export type PageTransport = DevtoolsTransport<PageMessage, unknown>;
/** The panel's end of a connection. What it hears may be anything: check it with `isPageMessage` before reading it. */
export type PanelTransport = DevtoolsTransport<PanelMessage, unknown>;

/** Marks devtools traffic among whatever else a page posts to its window. */
export const DEVTOOLS_ENVELOPE = 'weasel-devtools';

/** A devtools message as posted to a window, by the side that sends it. */
export type DevtoolsEnvelope = { source: typeof DEVTOOLS_ENVELOPE } & (
  | { side: 'page'; message: PageMessage }
  | { side: 'panel'; message: PanelMessage }
);

/** An envelope as heard on a window, where any script can post one: its message is still to be checked. */
export interface ReceivedDevtoolsEnvelope {
  source: typeof DEVTOOLS_ENVELOPE;
  side: DevtoolsEnvelope['side'];
  message: unknown;
}

/** Whether a posted message's `data` is devtools traffic. Its `message` is only known to be an object. */
export function isDevtoolsEnvelope(data: unknown): data is ReceivedDevtoolsEnvelope {
  if (typeof data !== 'object' || data === null) return false;
  const { source, side, message } = data as Partial<ReceivedDevtoolsEnvelope>;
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
export function createInPageTransports(): {
  page: DevtoolsTransport<PageMessage, PanelMessage>;
  panel: DevtoolsTransport<PanelMessage, PageMessage>;
} {
  const [page, panel] = pair<PageMessage, PanelMessage>();
  return { page, panel };
}

function windowTransport<Out>(
  side: DevtoolsEnvelope['side'],
  envelope: (message: Out) => DevtoolsEnvelope,
): DevtoolsTransport<Out, unknown> {
  const heard = createEmitter<[m: unknown]>();
  const onEvent = (e: MessageEvent): void => {
    if (fromThisWindow(e) && isDevtoolsEnvelope(e.data) && e.data.side !== side) heard.emit(e.data.message);
  };
  return {
    send: (message) => window.postMessage(envelope(message), '*'),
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
  return windowTransport('page', (message) => ({ source: DEVTOOLS_ENVELOPE, side: 'page', message }));
}

/** The panel's end over `window.postMessage`: what a content script uses to reach the page. It reaches only this same
 *  window, so a panel for an iframe runs its transport inside that frame, as the extension's content script does. */
export function createWindowPanelTransport(): PanelTransport {
  return windowTransport('panel', (message) => ({ source: DEVTOOLS_ENVELOPE, side: 'panel', message }));
}
