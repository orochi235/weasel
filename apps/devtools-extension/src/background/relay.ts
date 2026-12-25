/**
 * The background's job: pair each devtools panel with the content scripts of
 * the tab it inspects, and carry messages between them. The panel connects
 * first: a content script connects only once told a panel is open, and one
 * whose panel closed before its port arrived is refused, so a tab nobody
 * inspects holds no bridge. Either may go at any time.
 */
import {
  DEVTOOLS_PROTOCOL, isPageMessage, isPanelMessage, type DevtoolsRootInfo, type PageMessage, type PanelMessage,
} from '@weasel-js/devtools/protocol';
import type { PortLike } from '../browserApi';
import { PORT_PAGE, PORT_PANEL, REPLACED, isPanelHello } from '../envelope';
import { scopePageMessage, unscopeRootId } from './frames';

interface Frame {
  port: PortLike;
  /** The frame's roots as the panel knows them, by scoped id. */
  roots: Map<string, DevtoolsRootInfo>;
  /** The requests passed to the frame that it has not answered, to the scoped id of the root each asks about. */
  asked: Map<number, string>;
  /** Every session this relay greeted the frame with. Traffic tagged with one of them but not the live one is a
   *  retired panel's, arriving late; only a session the relay never issued is another panel taking the page. */
  issued: Set<string>;
}

interface Tab {
  panel: PortLike | null;
  frames: Map<number, Frame>;
  /** The panel's last `yo`, replayed to each frame that connects after it. */
  yo: Extract<PanelMessage, { type: 'yo' }> | null;
  /** Whether the panel has had a `sup` since its last `yo`; later frames' roots arrive as `root-added`. */
  greeted: boolean;
}

export interface RelayOptions {
  /** Ask the tab's unconnected content scripts to connect: a panel opened on it, or said `yo`. */
  wake(tabId: number): void;
}

export interface Relay {
  /** Take a port `runtime.onConnect` handed the background. */
  connect(port: PortLike): void;
  /** Whether a panel inspects `tabId`: a content script loading there connects at once. */
  panelOpen(tabId: number): boolean;
}

export function createRelay({ wake }: RelayOptions): Relay {
  const tabs = new Map<number, Tab>();
  const tab = (id: number): Tab => {
    let t = tabs.get(id);
    if (!t) tabs.set(id, t = { panel: null, frames: new Map(), yo: null, greeted: false });
    return t;
  };
  const prune = (id: number): void => {
    const t = tabs.get(id);
    if (t && !t.panel && t.frames.size === 0) tabs.delete(id);
  };

  function notify(t: Tab, message: PageMessage): void {
    const session = t.yo?.session;
    t.panel?.postMessage(session === undefined ? message : { ...message, session });
  }

  /** Greet `frame` with the panel's `yo`, remembering its session. */
  function greet(t: Tab, frame: Frame): void {
    if (!t.yo) return;
    if (t.yo.session !== undefined) frame.issued.add(t.yo.session);
    frame.port.postMessage(t.yo);
  }

  function fromPage(t: Tab, frameId: number, frame: Frame, raw: PageMessage): void {
    // No panel greeting is in effect, so whatever the page says belongs to a retired one; with no live session to
    // compare against, an old session's late `sup` would otherwise reach the next panel.
    if (!t.yo) return;
    const message = scopePageMessage(frameId, raw);
    if (message.session !== undefined && message.session !== t.yo.session) {
      // A session this relay greeted the frame with before, its traffic arriving late: nobody's now.
      if (frame.issued.has(message.session)) return;
      // Another panel's session on the frame's page: drop its traffic, but pass its `sup` on, which tells this panel
      // the page now serves that one in its place.
      if (message.type === 'sup') t.panel?.postMessage(message);
      return;
    }
    if (message.type === 'sup') {
      const before = frame.roots;
      frame.roots = new Map(message.roots.map((r) => [r.id, r]));
      forget(frame);
      if (!t.greeted) {
        t.greeted = true;
        const roots = [...t.frames.values()].flatMap((f) => [...f.roots.values()]);
        t.panel?.postMessage({ ...message, roots });
        return;
      }
      for (const id of before.keys()) {
        if (!frame.roots.has(id)) notify(t, { type: 'root-removed', protocol: message.protocol, rootId: id });
      }
      for (const root of frame.roots.values()) {
        if (!before.has(root.id)) notify(t, { type: 'root-added', protocol: message.protocol, root });
      }
      return;
    }
    if ((message.type === 'result' || message.type === 'error') && message.requestId !== null) frame.asked.delete(message.requestId);
    if (message.type === 'root-added') frame.roots.set(message.root.id, message.root);
    if (message.type === 'root-removed') {
      frame.roots.delete(message.rootId);
      forget(frame);
    }
    t.panel?.postMessage(message);
  }

  /** The page never answers a request about a root that went, so it stops waiting on those. */
  function forget(frame: Frame): void {
    for (const [requestId, rootId] of frame.asked) if (!frame.roots.has(rootId)) frame.asked.delete(requestId);
  }

  function fromPanel(t: Tab, tabId: number, message: PanelMessage): void {
    if (message.type === 'yo') {
      t.yo = message;
      t.greeted = false;
      for (const f of t.frames.values()) {
        f.roots.clear();
        greet(t, f);
      }
      wake(tabId);
      return;
    }
    if (message.type === 'bye') t.yo = null;
    if (!('rootId' in message)) {
      for (const f of t.frames.values()) f.port.postMessage(message);
      return;
    }
    const { frameId, rootId } = unscopeRootId(message.rootId);
    const frame = t.frames.get(frameId);
    if (frame) {
      frame.asked.set(message.requestId, message.rootId);
      frame.port.postMessage({ ...message, rootId });
    } else notify(t, {
      type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId: message.requestId,
      message: `weasel devtools: no frame ${frameId} in this tab`,
    });
  }

  /** Tell the panel what went with a frame: an error for each request it never answered, then its roots. */
  function drop(t: Tab, frameId: number, frame: Frame): void {
    for (const requestId of frame.asked.keys()) {
      notify(t, {
        type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId,
        message: `weasel devtools: frame ${frameId} went before it answered`,
      });
    }
    frame.asked.clear();
    for (const rootId of frame.roots.keys()) {
      notify(t, { type: 'root-removed', protocol: DEVTOOLS_PROTOCOL, rootId });
    }
    frame.roots.clear();
  }

  function connectPage(port: PortLike): void {
    const tabId = port.sender?.tab?.id;
    if (tabId === undefined) return port.disconnect();
    const frameId = port.sender?.frameId ?? 0;
    // Told a panel was open, then the panel closed before this port arrived. The script connects again if asked.
    const t = tabs.get(tabId);
    if (!t?.panel) return port.disconnect();
    const replaced = t.frames.get(frameId);
    // A port's own disconnect fires no onDisconnect on it, so what it held is dropped here.
    if (replaced) {
      replaced.port.disconnect();
      drop(t, frameId, replaced);
    }
    // The same document may still answer a session the replaced script carried.
    const frame: Frame = { port, roots: new Map(), asked: new Map(), issued: new Set(replaced?.issued) };
    t.frames.set(frameId, frame);
    port.onMessage.addListener((m) => { if (isPageMessage(m)) fromPage(t, frameId, frame, m); });
    port.onDisconnect.addListener(() => {
      if (t.frames.get(frameId) !== frame) return;
      t.frames.delete(frameId);
      drop(t, frameId, frame);
      prune(tabId);
    });
    greet(t, frame);
  }

  /**
   * End the panel's greeting on every frame, as a panel that went or was replaced: the page hears the same `bye`,
   * naming its session, and the tab keeps its frames' ports with a clean handshake for the next panel to greet.
   */
  function retire(t: Tab): void {
    if (t.yo) {
      const bye: PanelMessage = {
        type: 'bye', protocol: t.yo.protocol, ...(t.yo.session !== undefined ? { session: t.yo.session } : {}),
      };
      for (const f of t.frames.values()) f.port.postMessage(bye);
    }
    t.yo = null;
    t.greeted = false;
    for (const f of t.frames.values()) {
      f.roots.clear();
      f.asked.clear();
    }
  }

  function connectPanel(port: PortLike): void {
    let t: Tab | null = null;
    let tabId = -1;
    port.onMessage.addListener((m) => {
      if (t) return t.panel === port && isPanelMessage(m) ? fromPanel(t, tabId, m) : undefined;
      if (!isPanelHello(m)) return port.disconnect();
      tabId = m.inspect;
      t = tab(tabId);
      // Told rather than dropped: a panel whose port drops reconnects, and would take the tab back.
      t.panel?.postMessage(REPLACED);
      // The old panel's session goes with it, and the requests in flight were its, numbered by its transport; this
      // one's may reuse their ids. Its disconnect, which follows, is no longer the tab's panel going.
      retire(t);
      t.panel = port;
      wake(tabId);
    });
    port.onDisconnect.addListener(() => {
      if (!t || t.panel !== port) return;
      retire(t);
      t.panel = null;
      for (const f of t.frames.values()) f.port.disconnect();
      t.frames.clear();
      prune(tabId);
    });
  }

  return {
    connect(port) {
      if (port.name === PORT_PAGE) connectPage(port);
      else if (port.name === PORT_PANEL) connectPanel(port);
    },
    panelOpen: (tabId) => Boolean(tabs.get(tabId)?.panel),
  };
}
