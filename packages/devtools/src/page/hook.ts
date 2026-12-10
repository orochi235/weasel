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
import { createWindowPageTransport, isDevtoolsEnvelope, postedBy, type PageTransport } from './transport';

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
  const live = new Map<string, DevtoolsRoot>();
  const rootEvents = createEmitter<[{ added: DevtoolsRoot } | { removed: string }]>();
  const host: SessionHost = {
    roots: () => [...live.values()],
    root: (id) => live.get(id),
    onRoots: (listener) => rootEvents.subscribe(listener),
    schedule: opts.schedule ?? nextFrame,
    lay: createOverrides(),
  };
  return {
    protocol: DEVTOOLS_PROTOCOL,
    kitVersion: VERSION,
    roots: () => [...live.values()].map((r) => r.info()),
    root: (id) => live.get(id),
    register(root) {
      // A root taking another's id replaces it, so a session drops what it held on the old one.
      if (live.has(root.id) && live.get(root.id) !== root) rootEvents.emit({ removed: root.id });
      live.set(root.id, root);
      rootEvents.emit({ added: root });
      return () => {
        if (live.get(root.id) !== root) return;
        live.delete(root.id);
        rootEvents.emit({ removed: root.id });
      };
    },
    connect(transport, opening) {
      let off: (() => void) | null = null;
      const session = openSession(host, transport, () => { off?.(); off = null; });
      off = transport.onMessage((m) => session.receive(m));
      if (opening) session.receive(opening);
      return (reason) => session.close(reason);
    },
  };
}

/** Serve the one window-transport panel there can be: a `yo` posted to the window opens it, replacing any before,
 *  which hears that it was replaced unless the `yo` names its session. A `yo` in another protocol is refused and
 *  replaces nothing. Another frame's `yo` is ignored. */
function serveWindow(hook: WeaselDevtoolsHook): void {
  const transport = createWindowPageTransport();
  let close: ((reason?: string) => void) | null = null;
  let session: string | undefined;
  window.addEventListener('message', (e) => {
    if (!postedBy(e, window) || !isDevtoolsEnvelope(e.data) || e.data.side !== 'panel' || !isPanelMessage(e.data.message) || e.data.message.type !== 'yo') return;
    if (e.data.message.protocol !== DEVTOOLS_PROTOCOL) {
      hook.connect(transport, e.data.message)();
      return;
    }
    // The same session saying `yo` again (an extension relay repeats it to a woken frame) is not a new panel.
    const again = session !== undefined && e.data.message.session === session;
    close?.(again ? undefined : 'another devtools panel connected to this page in place of this one');
    session = e.data.message.session;
    close = hook.connect(transport, e.data.message);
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
