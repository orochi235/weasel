/**
 * The devtools hook: the page-wide registry of roots a panel connects to,
 * published as `window.__weaselDevtools__`.
 */
import { createEmitter } from '@weasel-js/registry';
import { VERSION } from '@weasel-js/core';
import { DEVTOOLS_PROTOCOL, type DevtoolsRootInfo, type PanelMessage } from './protocol';
import { isPanelMessage } from './messageShape';
import type { DevtoolsRoot } from './root';
import type { DevtoolsSchedule } from './notices';
import { openSession, type SessionHost } from './session';
import { createOverrides } from './overrides';
import { createWindowPageTransport, fromThisWindow, isDevtoolsEnvelope, type PageTransport } from './transport';

/** What `window.__weaselDevtools__` holds: the page's canvases, and the way a panel connects to them. */
export interface WeaselDevtoolsHook {
  readonly protocol: number;
  readonly kitVersion: string;
  roots(): DevtoolsRootInfo[];
  /** The root registered under `id`, for in-page readers such as the test hook. */
  root(id: string): DevtoolsRoot | undefined;
  /** Add a canvas's root, replacing any registered under its id. Returns its removal. */
  register(root: DevtoolsRoot): () => void;
  /** Serve a panel over `transport` until the panel says `bye` or the returned close is called.
   *  `opening` is a message that arrived before the transport was listened to — the `yo` that
   *  prompted the connection. The close's `reason`, if given, is sent to a panel already greeted. */
  connect(transport: PageTransport, opening?: PanelMessage): (reason?: string) => void;
}

declare global {
  interface Window {
    __weaselDevtools__?: WeaselDevtoolsHook;
  }
}

/** Waits for the next frame: the one-shot callback coalesces notices, it never loops. */
const nextFrame: DevtoolsSchedule = (flush) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => flush());
  else setTimeout(flush, 16);
};

/** A hook not published anywhere: what {@link installDevtoolsHook} publishes, and what tests build. */
export function createDevtoolsHook(opts: { schedule?: DevtoolsSchedule } = {}): WeaselDevtoolsHook {
  // Each registration is its own entry, so only the latest registration's removal takes a root out.
  const live = new Map<string, { root: DevtoolsRoot }>();
  const rootEvents = createEmitter<[{ added: DevtoolsRoot } | { removed: string }]>();
  const host: SessionHost = {
    roots: () => [...live.values()].map((e) => e.root),
    root: (id) => live.get(id)?.root,
    onRoots: (listener) => rootEvents.subscribe(listener),
    schedule: opts.schedule ?? nextFrame,
    lay: createOverrides(),
  };
  return {
    protocol: DEVTOOLS_PROTOCOL,
    kitVersion: VERSION,
    roots: () => [...live.values()].map((e) => e.root.info()),
    root: (id) => live.get(id)?.root,
    register(root) {
      const entry = { root };
      const prev = live.get(root.id);
      // The same root registered again is already listed: only its removal changes hands.
      if (prev?.root === root) {
        live.set(root.id, entry);
      } else {
        // A root taking another's id replaces it: the old one leaves before sessions hear so, and they drop what they
        // held on it.
        if (prev) {
          live.delete(root.id);
          rootEvents.emit({ removed: root.id });
        }
        live.set(root.id, entry);
        rootEvents.emit({ added: root });
      }
      return () => {
        if (live.get(root.id) !== entry) return;
        live.delete(root.id);
        rootEvents.emit({ removed: root.id });
      };
    },
    connect(transport, opening) {
      let closed = false;
      let off: (() => void) | null = null;
      const session = openSession(host, transport, () => { closed = true; off?.(); off = null; });
      // The session owns every listener from here: a close or a throw while connecting releases them all.
      try {
        const unsubscribe = transport.onMessage((m) => session.receive(m));
        if (closed) unsubscribe();
        else off = unsubscribe;
        if (opening && !closed) session.receive(opening);
      } catch (err) {
        session.close();
        throw err;
      }
      return (reason) => session.close(reason);
    },
  };
}

/** Serve the one window-transport panel there can be, as the window's only listener for panels: a `yo` posted to
 *  the window opens it, replacing any before, which hears that it was replaced. A `yo` naming the live session's own
 *  tag is the same panel greeting again (an extension relay repeats it to a woken frame), which keeps its session. A
 *  `yo` in another protocol is refused once and replaces nothing. Another frame's messages are ignored. */
function serveWindow(hook: WeaselDevtoolsHook): void {
  const out = createWindowPageTransport();
  let live: { session: string | undefined; deliver(m: unknown): void; close(reason?: string): void } | null = null;
  const open = (opening: PanelMessage): void => {
    let listener: ((m: PanelMessage) => void) | null = null;
    const conn = {
      session: opening.session,
      deliver: (m: unknown) => listener?.(m as PanelMessage),
      close: (_reason?: string) => {},
    };
    // The session stops listening when it closes, on a `bye` as on a replacement; a later `yo` then opens anew.
    const transport: PageTransport = {
      send: out.send,
      onMessage: (l) => {
        listener = l;
        return () => {
          listener = null;
          if (live === conn) live = null;
        };
      },
    };
    live = conn;
    conn.close = hook.connect(transport, opening);
  };
  window.addEventListener('message', (e) => {
    if (!fromThisWindow(e) || !isDevtoolsEnvelope(e.data) || e.data.side !== 'panel') return;
    const m: unknown = e.data.message;
    if (!isPanelMessage(m) || m.type !== 'yo') {
      live?.deliver(m);
      return;
    }
    if (m.protocol !== DEVTOOLS_PROTOCOL) {
      hook.connect({ send: out.send, onMessage: () => () => {} }, m)();
      return;
    }
    if (live && live.session !== undefined && m.session === live.session) {
      live.deliver(m);
      return;
    }
    live?.close('another devtools panel connected to this page in place of this one');
    open(m);
  });
}

/** Publish the hook on `window.__weaselDevtools__`, once; later calls return the same hook. */
export function installDevtoolsHook(): WeaselDevtoolsHook | null {
  if (typeof window === 'undefined') return null;
  if (window.__weaselDevtools__) return window.__weaselDevtools__;
  const hook = createDevtoolsHook();
  window.__weaselDevtools__ = hook;
  serveWindow(hook);
  return hook;
}
