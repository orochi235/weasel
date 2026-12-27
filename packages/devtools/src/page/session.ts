/**
 * One panel's connection to the page: the handshake, every request, the
 * change notices, and the overrides the panel holds, which go when it does.
 */
import { VERSION } from '@weasel-js/core';
import { CodedRefusal, answer } from './handlers';
import { createNotices, type DevtoolsSchedule } from './notices';
import {
  DEVTOOLS_PROTOCOL, type DevtoolsResult, type PageMessage,
} from './protocol';
import { isPanelMessage } from './messageShape';
import { describeUnknown } from './serialize';
import type { DevtoolsRoot } from './root';
import { createRoster } from './roster';
import { runAll } from './teardown';
import type { LayOverride } from './overrides';
import type { PageTransport } from './transport';

export type { DevtoolsSchedule };

/** What a session needs from the hook. */
export interface SessionHost {
  roots(): readonly DevtoolsRoot[];
  root(id: string): DevtoolsRoot | undefined;
  /** Hear roots come and go. Returns the unsubscribe. */
  onRoots(listener: () => void): () => void;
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

const errorOf = (requestId: number | null, message: string, code?: string): PageMessage =>
  ({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId, message, ...(code === undefined ? {} : { code }) });

/** `onClose` runs once, when the session closes: on the panel's `bye` or a call to `close`. */
export function openSession(host: SessionHost, transport: PageTransport, onClose?: () => void): DevtoolsSession {
  // The `session` the panel's `yo` named, tagged on everything sent it so a panel sharing the channel ignores it.
  let tag: string | undefined;
  const send = (m: PageMessage): void => transport.send(tag === undefined ? m : { ...m, session: tag });

  let closed = false;
  const notices = createNotices(host.root, host.schedule, (m) => { if (roster.greeted() && !closed) send(m); });
  const roster = createRoster(host.roots, host.lay, notices, send);
  const offRoots = host.onRoots(() => roster.sync());

  const close = (reason?: string): void => {
    if (closed) return;
    closed = true;
    runAll([offRoots, () => roster.end(), () => onClose?.()]);
    if (reason !== undefined && roster.greeted()) {
      try { send(errorOf(null, reason)); } catch { /* The transport may already be disconnected. */ }
    }
  };

  // A `yo` naming the session's own tag is the same panel greeting again, and keeps what it holds; any other second
  // `yo` is a new panel instance, and whatever the one before laid over the canvas goes with it.
  const greet = (again: boolean): void => {
    const roots = again ? roster.relist() : roster.open();
    if (!roots) return;
    send({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: VERSION, roots });
    // Describing the roots runs the app's code too, and what that registered or removed is not in the `sup`.
    roster.sync();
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
        if (roster.greeted() && tag !== undefined && to !== tag) return;
        const { requestId, type } = message as { requestId?: unknown; type?: unknown };
        return refuse(Number.isSafeInteger(requestId) ? requestId as number : null, `not a devtools request: ${JSON.stringify(describeUnknown(type))}`);
      }
      const requestId = ('requestId' in message ? message.requestId : undefined) ?? null;
      if (message.protocol !== DEVTOOLS_PROTOCOL) {
        const text = `protocol mismatch: the page speaks ${DEVTOOLS_PROTOCOL}, the panel ${String(message.protocol)}`;
        // Another panel's `yo` is owed its refusal, untagged if it names no session: the tag is the live panel's.
        if (message.type === 'yo') {
          const refusal = errorOf(requestId, text);
          return transport.send(named === undefined ? refusal : { ...refusal, session: named });
        }
        // On a shared channel anything else may be another panel's, one that names no session included.
        if (roster.greeted() && tag !== undefined && named !== tag) return;
        return refuse(requestId, text);
      }
      if (message.type === 'yo') {
        const again = roster.greeted() && tag !== undefined && message.session === tag;
        tag = message.session;
        return greet(again);
      }
      if (message.type === 'bye') {
        if (message.session !== tag) return;
        return close();
      }
      if (!roster.greeted()) return refuse(requestId, 'send yo before any request');
      if (message.session !== undefined && message.session !== tag) return;
      const root = host.root(message.rootId);
      if (!root) return refuse(requestId, `no root "${message.rootId}"`);
      // Answering runs the app's code, which can close this session or greet another panel: neither is owed the answer.
      const served = roster.serving();
      let result: DevtoolsResult;
      try {
        result = answer(root, message, (change) => roster.steer(root, change));
      } catch (err) {
        if (served()) refuse(requestId, err instanceof Error ? err.message : describeUnknown(err), err instanceof CodedRefusal ? err.code : undefined);
        return;
      }
      if (served()) reply({ type: 'result', protocol: DEVTOOLS_PROTOCOL, requestId: message.requestId, result });
    },
    close,
  };
}
