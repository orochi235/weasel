/**
 * One panel's connection to the page: the handshake, every request, the
 * change notices, and the overrides the panel holds, which go when it does.
 */
import { VERSION } from '@weasel-js/core';
import { CodedRefusal, answer } from './handlers';
import { createNotices, type DevtoolsSchedule } from './notices';
import {
  DEVTOOLS_PROTOCOL, type DevtoolsOverlays, type DevtoolsResult, type PageMessage,
} from './protocol';
import { isPanelMessage } from './messageShape';
import { describeThrown } from './serialize';
import type { DevtoolsRoot } from './root';
import { runAll } from './teardown';
import type { LayOverride } from './overrides';
import type { PageTransport } from './transport';

export type { DevtoolsSchedule };

/** What a session needs from the hook. */
export interface SessionHost {
  roots(): readonly DevtoolsRoot[];
  root(id: string): DevtoolsRoot | undefined;
  /** Hear roots come and go. Returns the unsubscribe. */
  onRoots(listener: (event: { added: DevtoolsRoot } | { removed: string }) => void): () => void;
  schedule: DevtoolsSchedule;
  /** Lay a session's override over a root beside the other sessions', or take it away with null. */
  lay: LayOverride;
}

export interface DevtoolsSession {
  /** Answer `message`, which may be anything posted to the page: one that is not a panel's message is refused. */
  receive(message: unknown): void;
  /** End the session. With `reason`, a panel it greeted first hears it as an error about no request. A canvas that
   *  throws while the session lets go of it is reported to `console.error`, and the rest are still let go. */
  close(reason?: string): void;
}

/** What one panel lays over one canvas. */
export interface Override {
  overlays: DevtoolsOverlays;
  highlight: readonly string[];
}

let nextSeq = 1;

/** `overlays` less the flags it leaves undefined, which keep what was there. */
function definedFlags(overlays: DevtoolsOverlays): DevtoolsOverlays {
  return Object.fromEntries(Object.entries(overlays).filter(([, on]) => on !== undefined));
}

const errorOf = (requestId: number | null, message: string, code?: string): PageMessage =>
  ({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId, message, ...(code === undefined ? {} : { code }) });

/** `onClose` runs once, when the session closes: on the panel's `bye` or a call to `close`. */
export function openSession(host: SessionHost, transport: PageTransport, onClose?: () => void): DevtoolsSession {
  // The `session` the panel's `yo` named, tagged on everything sent it so a panel sharing the channel ignores it.
  let tag: string | undefined;
  const send = (m: PageMessage): void => transport.send(tag === undefined ? m : { ...m, session: tag });

  let greeted = false;
  let closed = false;
  const notices = createNotices(host.root, host.schedule, (m) => { if (!closed) send(m); });
  // Each override keeps its root: a removed root is gone from the host by the time the session hears of it.
  const overrides = new Map<string, { root: DevtoolsRoot; override: Override }>();
  const me = { seq: 0 };

  const dropOverride = (rootId: string): void => {
    const held = overrides.get(rootId);
    if (!held) return;
    overrides.delete(rootId);
    host.lay(held.root, me, null);
  };

  const steer = (root: DevtoolsRoot, change: Partial<Override>): void => {
    const prev = overrides.get(root.id)?.override ?? { overlays: {}, highlight: [] };
    const next: Override = {
      overlays: change.overlays ? { ...prev.overlays, ...definedFlags(change.overlays) } : prev.overlays,
      highlight: change.highlight ?? prev.highlight,
    };
    if (Object.keys(next.overlays).length === 0 && next.highlight.length === 0) return dropOverride(root.id);
    overrides.set(root.id, { root, override: next });
    host.lay(root, me, next);
  };

  /** Stop following `rootIds` and take away what the session laid over them. */
  const release = (rootIds: readonly string[] = [...new Set([...notices.ids(), ...overrides.keys()])]): void =>
    runAll(rootIds.flatMap((id) => [() => notices.unfollow(id), () => dropOverride(id)]));

  const offRoots = host.onRoots((event) => {
    if (!greeted) return;
    if ('added' in event) {
      notices.follow(event.added);
      send({ type: 'root-added', protocol: DEVTOOLS_PROTOCOL, root: event.added.info() });
    } else {
      release([event.removed]);
      send({ type: 'root-removed', protocol: DEVTOOLS_PROTOCOL, rootId: event.removed });
    }
  });


  const close = (reason?: string): void => {
    if (closed) return;
    closed = true;
    runAll([offRoots, release, () => onClose?.()]);
    if (reason !== undefined && greeted) {
      try { send(errorOf(null, reason)); } catch { /* The transport may already be disconnected. */ }
    }
  };

  // A `yo` naming the session's own tag is the same panel greeting again, and keeps what it holds; any other second
  // `yo` is a new panel instance, and whatever the one before laid over the canvas goes with it.
  const greet = (again: boolean): void => {
    if (!again) {
      const greeting = me.seq = nextSeq++;
      release();
      // Letting go runs the app's code, which can greet a later panel or close the session.
      if (closed || me.seq !== greeting) return;
      for (const root of host.roots()) notices.follow(root);
    }
    greeted = true;
    send({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: VERSION, roots: host.roots().map((r) => r.info()) });
  };

  return {
    receive(message) {
      if (closed || typeof message !== 'object' || message === null) return;
      // An answer goes to the session its message names, whichever one the page serves by the time it is sent.
      const { session: from } = message as { session?: unknown };
      const named = typeof from === 'string' ? from : undefined;
      const to = named ?? tag;
      const reply = (m: PageMessage): void => transport.send(to === undefined ? m : { ...m, session: to });
      const refuse = (requestId: number | null, text: string, code?: string): void => reply(errorOf(requestId, text, code));
      if (!isPanelMessage(message)) {
        if (greeted && tag !== undefined && to !== tag) return;
        const { requestId, type } = message as { requestId?: unknown; type?: unknown };
        return refuse(Number.isSafeInteger(requestId) ? requestId as number : null, `not a devtools request: ${JSON.stringify(String(type))}`);
      }
      const requestId = ('requestId' in message ? message.requestId : undefined) ?? null;
      if (message.protocol !== DEVTOOLS_PROTOCOL) {
        // On a shared channel this may be another panel's, one that names no session included.
        if (greeted && tag !== undefined && named !== tag) return;
        return refuse(requestId, `protocol mismatch: the page speaks ${DEVTOOLS_PROTOCOL}, the panel ${String(message.protocol)}`);
      }
      if (message.type === 'yo') {
        const again = greeted && tag !== undefined && message.session === tag;
        tag = message.session;
        return greet(again);
      }
      if (message.type === 'bye') {
        if (message.session !== tag) return;
        return close();
      }
      if (!greeted) return refuse(requestId, 'send yo before any request');
      if (message.session !== undefined && message.session !== tag) return;
      const root = host.root(message.rootId);
      if (!root) return refuse(requestId, `no root "${message.rootId}"`);
      // Answering runs the app's code, which can close this session or greet another panel: neither is owed the answer.
      const greeting = me.seq;
      const served = (): boolean => !closed && me.seq === greeting;
      let result: DevtoolsResult;
      try {
        result = answer(root, message, (change) => steer(root, change));
      } catch (err) {
        if (served()) refuse(requestId, err instanceof Error ? err.message : describeThrown(err), err instanceof CodedRefusal ? err.code : undefined);
        return;
      }
      if (served()) reply({ type: 'result', protocol: DEVTOOLS_PROTOCOL, requestId: message.requestId, result });
    },
    close,
  };
}
