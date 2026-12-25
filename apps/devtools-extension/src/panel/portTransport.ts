/**
 * The panel's end of the connection, over a port to the background. An MV3
 * background is stopped when idle, which drops the port; the transport then
 * opens another and says `yo` again, which is a new handshake with a new page
 * session under the same client. A transport another panel replaced goes for
 * good.
 *
 * A reconnect greets the page under a wire session of its own, mapped to and
 * from the client's, so a late message naming an earlier one, such as an old
 * bridge's `bye`, closes nothing and is not read as another panel. It holds the
 * client to the handshake limit the client sets for an opening, from the moment
 * the port drops, and tells the client the roots once every frame that had
 * some has answered, so the panel never sees a partial list as the whole.
 */
import {
  DEVTOOLS_HANDSHAKE_TIMEOUT_MS, DEVTOOLS_PROTOCOL, isPageMessage, type DevtoolsRootInfo, type DevtoolsTransport,
  type PageMessage, type PanelMessage,
} from '@weasel-js/devtools/protocol';
import { after, createEmitter } from '@weasel-js/registry';
import type { PortLike } from '../browserApi';
import { PORT_PANEL, isReplaced, type PanelHello } from '../envelope';
import { unscopeRootId } from '../background/frames';

/** The wait before the second of several ports in a row that dropped carrying nothing; it doubles with each, up to the max. */
export const RETRY_MS = 250;
export const RETRY_MAX_MS = 30_000;

export interface PortTransport extends DevtoolsTransport<PanelMessage, PageMessage> {
  /** Disconnect for good. */
  close(): void;
}

type Yo = Extract<PanelMessage, { type: 'yo' }>;

/** A reconnect's handshake: the frames whose answers it waits for, and what the page has said so far. */
interface Reconnect {
  frames: Set<number>;
  sup: { protocol: number; kitVersion: string } | null;
  roots: Map<string, DevtoolsRootInfo>;
}

const GONE = 'weasel devtools: the extension was reloaded or removed under this panel';
const NO_ANSWER = 'weasel devtools: the page did not answer after the connection to it restarted';

/** A transport to the page in tab `tabId`, over ports `connect` opens. */
export function createPortTransport(tabId: number, connect: (name: string) => PortLike): PortTransport {
  const listeners = createEmitter<[m: PageMessage]>();
  let yo: Yo | null = null;
  /** The session the current port's handshake names: the client's on a first connection, a fresh one on a reconnect. */
  let wire: string | undefined;
  /** Every wire session this transport stopped using. */
  const retired = new Set<string>();
  let reconnects = 0;
  /** The roots the client was last told, by scoped id. */
  const shown = new Set<string>();
  let held: Reconnect | null = null;
  let cancelDeadline: (() => void) | null = null;
  let closed = false;
  /** Whether opening a port threw: the extension went, and nothing will answer again. */
  let gone = false;
  let port: PortLike | null = null;
  /**
   * The requests sent on the current port that it has not answered, by the id this transport gave
   * each, to the id its client did; a port that drops never will answer. A client numbers its
   * requests from 1, and each panel mount brings a new client, so the transport numbers them for
   * its own lifetime: a late answer to an earlier client's request then settles nothing. Each keeps
   * the root it asks about, since the page never answers a request about a root that went.
   */
  const asked = new Map<number, { requestId: number; rootId: string }>();
  let nextId = 1;

  /** Hand the client `message` as its own session's. */
  const emit = (message: PageMessage): void => {
    const session = yo?.session;
    const out: PageMessage = { ...message };
    if (session === undefined) delete out.session;
    else out.session = session;
    if (out.type === 'sup') {
      shown.clear();
      for (const r of out.roots) shown.add(r.id);
    } else if (out.type === 'root-added') shown.add(out.root.id);
    else if (out.type === 'root-removed') shown.delete(out.rootId);
    listeners.emit(out);
  };
  const answer = (requestId: number, message = 'weasel devtools: the connection to the page restarted'): void =>
    emit({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId, message });
  const answerAll = (message?: string): void => {
    const lost = [...asked.values()];
    asked.clear();
    for (const { requestId } of lost) answer(requestId, message);
  };
  const forget = (gone: (rootId: string) => boolean): void => {
    for (const [id, { rootId }] of asked) if (gone(rootId)) asked.delete(id);
  };
  const fail = (message: string): void => {
    stopHolding();
    emit({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId: null, message });
  };

  const stopHolding = (): void => {
    held = null;
    cancelDeadline?.();
    cancelDeadline = null;
  };
  /** Tell the client the reconnect's roots in one `sup`. */
  const release = (h: Reconnect & { sup: NonNullable<Reconnect['sup']> }): void => {
    stopHolding();
    const roots = [...h.roots.values()];
    forget((rootId) => !roots.some((r) => r.id === rootId));
    emit({ type: 'sup', ...h.sup, roots });
  };
  const releaseIfAnswered = (h: Reconnect): void => {
    if (!h.sup) return;
    const answered = new Set([...h.roots.keys()].map((id) => unscopeRootId(id).frameId));
    if ([...h.frames].every((f) => answered.has(f))) release({ ...h, sup: h.sup });
  };
  /** Take what the page says while a reconnect waits on its frames. Returns whether it took it. */
  const hold = (h: Reconnect, message: PageMessage): boolean => {
    if (message.type === 'sup') {
      h.sup = { protocol: message.protocol, kitVersion: message.kitVersion };
      h.roots = new Map(message.roots.map((r) => [r.id, r]));
    } else if (message.type === 'root-added') {
      h.roots.set(message.root.id, message.root);
    } else if (message.type === 'root-removed') {
      h.roots.delete(message.rootId);
    } else return false;
    releaseIfAnswered(h);
    return true;
  };

  // Ports in a row that dropped before carrying anything: a background that hangs up at once is not one to call straight back.
  let quiet = 0;
  let retry: (() => void) | null = null;
  const reopen = (): void => {
    retry = null;
    const opened = open();
    if (!opened) {
      // Nothing to reconnect to: the client hears it now rather than at the deadline.
      if (yo) fail(GONE);
      return;
    }
    if (!yo) return;
    if (wire !== undefined) retired.add(wire);
    wire = yo.session === undefined ? undefined : `${yo.session}~${++reconnects}`;
    opened.postMessage(wire === undefined ? yo : { ...yo, session: wire });
  };

  const replaced = (p: PortLike): void => {
    const message = 'weasel devtools: another devtools panel connected to this tab in place of this one';
    closed = true;
    port = null;
    p.disconnect();
    answerAll(message);
    fail(message);
  };

  const fromPort = (message: PageMessage): void => {
    if (message.session !== undefined && message.session !== wire) {
      // An earlier handshake's, arriving late: nobody's now.
      if (retired.has(message.session)) return;
      // Another panel's: passed on as it is, for the client to read.
      listeners.emit(message);
      return;
    }
    if ((message.type === 'result' || message.type === 'error') && message.requestId !== null) {
      const request = asked.get(message.requestId);
      if (!request) return;
      asked.delete(message.requestId);
      emit({ ...message, requestId: request.requestId });
      return;
    }
    if (message.type === 'error') stopHolding();
    if (held && hold(held, message)) return;
    if (message.type === 'root-removed') forget((rootId) => rootId === message.rootId);
    if (message.type === 'sup') forget((rootId) => !message.roots.some((r) => r.id === rootId));
    emit(message);
  };

  const open = (): PortLike | null => {
    if (closed) return null;
    try {
      port = connect(PORT_PANEL);
    } catch {
      // The extension was reloaded or removed under this panel; nothing to reconnect to.
      closed = true;
      gone = true;
      return null;
    }
    const p = port;
    let heard = false;
    p.onMessage.addListener((message) => {
      if (port !== p) return;
      heard = true;
      if (isReplaced(message)) return replaced(p);
      if (isPageMessage(message)) fromPort(message);
    });
    p.onDisconnect.addListener(() => {
      if (port !== p) return;
      port = null;
      answerAll();
      if (closed) return;
      if (yo && !held) {
        // The roots the client holds stay until the page answers again, or the client's own limit passes.
        held = { frames: new Set([...shown].map((id) => unscopeRootId(id).frameId)), sup: null, roots: new Map() };
        const h = held;
        cancelDeadline = after(DEVTOOLS_HANDSHAKE_TIMEOUT_MS, () => {
          if (held !== h) return;
          if (h.sup) release({ ...h, sup: h.sup });
          else fail(NO_ANSWER);
        });
      }
      quiet = heard ? 0 : quiet + 1;
      if (quiet <= 1) reopen();
      else retry = after(Math.min(RETRY_MAX_MS, RETRY_MS * 2 ** (quiet - 2)), reopen);
    });
    p.postMessage({ inspect: tabId } satisfies PanelHello);
    return p;
  };
  open();

  /** `message` as the page should hear it: under the current handshake's session. */
  const onWire = (message: PanelMessage): PanelMessage =>
    message.session !== undefined && message.session === yo?.session && wire !== message.session
      ? { ...message, session: wire } as PanelMessage
      : message;

  return {
    send(message) {
      // A new session: no answer to a request from before it is its client's, and it is not held.
      if (message.type === 'yo') {
        if (wire !== undefined && wire !== message.session) retired.add(wire);
        yo = message;
        wire = message.session;
        asked.clear();
        stopHolding();
      } else if (message.type === 'bye') {
        stopHolding();
      }
      const p = port ?? (retry ? null : open());
      const out = onWire(message);
      if (message.type === 'bye') yo = null;
      if (!p) {
        if ('requestId' in message) answer(message.requestId, 'weasel devtools: the panel is disconnected from the page');
        else if (message.type === 'yo' && gone) fail(GONE);
        return;
      }
      if (!('requestId' in message)) return p.postMessage(out);
      const id = nextId++;
      asked.set(id, { requestId: message.requestId, rootId: message.rootId });
      p.postMessage({ ...out, requestId: id });
    },
    onMessage: listeners.subscribe,
    close() {
      closed = true;
      stopHolding();
      retry?.();
      retry = null;
      const p = port;
      port = null;
      p?.disconnect();
      // A port's own disconnect fires no onDisconnect on it, so what it carried is answered here.
      answerAll('weasel devtools: the panel closed its connection to the page');
    },
  };
}
