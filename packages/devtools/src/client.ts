/**
 * The panel's side of the devtools protocol, free of any framework: the
 * handshake, request ids and their replies, the roots the page reports, and
 * its change notices. The views, the extension and tests all drive this.
 */
import {
  DEVTOOLS_PROTOCOL, isPageMessage, type DevtoolsArea, type DevtoolsHistorySlice, type DevtoolsNodeDetail, type DevtoolsNodeSummary,
  type DevtoolsRegistry, type DevtoolsRequest, type DevtoolsRootInfo, type DevtoolsRootState, type DevtoolsTraceSlice,
  type PageMessage, type PanelTransport, type SerializedValue,
} from './protocol';
import { after, createEmitter, deepEqual } from '@weasel-js/registry';

/** A request as a caller writes it: the client adds the protocol, the request id, the root, and the session. */
export type DevtoolsRequestBody = DevtoolsRequest extends infer R
  ? R extends unknown ? Omit<R, 'protocol' | 'requestId' | 'rootId' | 'session'> : never
  : never;

/** What each request resolves to. */
export interface DevtoolsResultMap {
  'get-children': DevtoolsNodeSummary[];
  'get-node': DevtoolsNodeDetail;
  'get-state': DevtoolsRootState;
  'get-trace': DevtoolsTraceSlice;
  'get-frame': SerializedValue;
  'get-registry': DevtoolsRegistry;
  'get-history': DevtoolsHistorySlice;
  select: null;
  highlight: null;
  'set-tool': null;
  'set-overlays': null;
}

/** Where a connection stands. `error` holds a message the page sent about no request, such as a protocol mismatch,
 *  or says another panel's connection replaced this one, or that no page answered the handshake in time; requests
 *  reject in it. The first two are final until the client is closed and opened again; a `sup` that comes late after
 *  the third still connects it. */
export interface DevtoolsClientState {
  status: 'connecting' | 'connected' | 'error' | 'closed';
  kitVersion: string | null;
  roots: readonly DevtoolsRootInfo[];
  error: string | null;
}

/** What a request the page refused rejects with. */
export class DevtoolsRequestError extends Error {
  override readonly name = 'DevtoolsRequestError';

  /** `code` is the page's, such as `NO_NODE`; undefined where the page gave none. */
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

/** One open connection to a page's devtools hook, from the panel's side. */
export interface DevtoolsClient {
  state(): DevtoolsClientState;
  /** Hear every change to {@link DevtoolsClient.state}. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Hear a root's `changed` notices, with the areas each names. Returns the unsubscribe. */
  onChanged(listener: (rootId: string, areas: DevtoolsArea[]) => void): () => void;
  /** Send `body` about `rootId`. Rejects with a {@link DevtoolsRequestError} holding the page's message, and its
   *  code if it gave one, when it refuses. */
  request<B extends DevtoolsRequestBody>(rootId: string, body: B): Promise<DevtoolsResultMap[B['type']]>;
  /** Say `yo` and start listening. Called again after {@link DevtoolsClient.close}, it reconnects. A `yo` whose send
   *  throws leaves the client in `error`, holding the transport's message, and a later call tries again. A page that
   *  says no `sup` within 5 seconds leaves it in `error` too, rejecting what is pending, until a late `sup` from the
   *  page connects it after all. */
  open(): void;
  /** Say `bye` and stop listening. Pending requests reject. It closes even when sending the `bye` throws. */
  close(): void;
}

interface Pending {
  rootId: string;
  resolve(result: unknown): void;
  reject(err: Error): void;
}

/** Take every pending request out of `pending`, to settle once the state that ended them is published: a subscriber
 *  that reopens on hearing it issues requests this end must leave alone. */
function takeAll(pending: Map<number, Pending>, match = (_rootId: string): boolean => true): Pending[] {
  const taken: Pending[] = [];
  for (const [id, request] of pending) {
    if (!match(request.rootId)) continue;
    pending.delete(id);
    taken.push(request);
  }
  return taken;
}

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** How long an opened connection waits for the page's `sup` before ending with {@link NO_HOOK}. */
const HANDSHAKE_TIMEOUT_MS = 5000;
const NO_HOOK = 'no devtools hook on the page answered';

/** Reject what is pending about a root that went: the page never answers one, and the relay drops one in flight to a
 *  frame that went. */
function rejectGone(requests: Pending[]): void {
  for (const p of requests) {
    p.reject(new Error(`the root ${p.rootId} is gone`));
  }
}

/** `roots` with `root` in it. A root already listed is re-announced when its label or dimension changes; it keeps its place. */
function withRoot(roots: DevtoolsClientState['roots'], root: DevtoolsClientState['roots'][number]): DevtoolsClientState['roots'] {
  return roots.some((r) => r.id === root.id) ? roots.map((r) => (r.id === root.id ? root : r)) : [...roots, root];
}

interface PageMessageHandlers {
  state: DevtoolsClientState;
  set(patch: Partial<DevtoolsClientState>): void;
  pending: Map<number, Pending>;
  settleHandshake(): void;
  end(reason: string): void;
  onChanged(rootId: string, areas: DevtoolsArea[]): void;
}

/** Apply a validated message belonging to the current session. */
function handlePageMessage(m: PageMessage, handlers: PageMessageHandlers): void {
  const { state, set, pending, settleHandshake, end, onChanged } = handlers;
  switch (m.type) {
    case 'sup': {
      settleHandshake();
      const lost = takeAll(pending, (id) => !m.roots.some((r) => r.id === id));
      set({ status: 'connected', kitVersion: m.kitVersion, roots: m.roots, error: null });
      rejectGone(lost);
      return;
    }
    case 'root-added':
      set({ roots: withRoot(state.roots, m.root) });
      return;
    case 'root-removed': {
      const lost = takeAll(pending, (id) => id === m.rootId);
      set({ roots: state.roots.filter((r) => r.id !== m.rootId) });
      rejectGone(lost);
      return;
    }
    case 'changed': {
      const areas = Object.keys(m.areas) as DevtoolsArea[];
      onChanged(m.rootId, areas);
      return;
    }
    case 'result':
      pending.get(m.requestId)?.resolve(m.result);
      pending.delete(m.requestId);
      return;
    case 'error':
      if (m.requestId === null) return end(m.message);
      pending.get(m.requestId)?.reject(new DevtoolsRequestError(m.message, m.code));
      pending.delete(m.requestId);
      return;
  }
}

/** A connection over `transport`, sending nothing until it is opened. It is connected once the page says `sup`. */
export function createDevtoolsClient(transport: PanelTransport): DevtoolsClient {
  let state: DevtoolsClientState = { status: 'closed', kitVersion: null, roots: [], error: null };
  const listeners = createEmitter();
  const changeListeners = createEmitter<[rootId: string, areas: DevtoolsArea[]]>();
  const pending = new Map<number, Pending>();
  let nextId = 1;
  // Names this connection to the page, fresh on each open, so traffic for another panel or an earlier open is ignored.
  let session = '';
  // Whether the page has tagged anything with `session`. Once it has, its untagged traffic is another panel's;
  // a page that predates tagging sends nothing tagged, and all of it is this connection's.
  let tagged = false;

  const set = (patch: Partial<DevtoolsClientState>): void => {
    const next = { ...state, ...patch };
    if (deepEqual(next, state)) return;
    state = next;
    listeners.emit();
  };

  let stopHandshake: (() => void) | null = null;
  const settleHandshake = (): void => {
    stopHandshake?.();
    stopHandshake = null;
  };

  // The page will not answer this connection again: it refused it, or serves another panel in its place.
  let ended = false;
  // No page answered the handshake in time. Not final: a page whose main thread was busy may still say `sup`, and
  // nothing else it says means anything until then.
  let timedOut = false;
  const end = (message: string, final = true): void => {
    ended = final;
    timedOut = !final;
    settleHandshake();
    const lost = takeAll(pending);
    set({ status: 'error', kitVersion: null, roots: [], error: message });
    for (const p of lost) p.reject(new Error(message));
  };
  const replaced = (): void => end('another devtools panel connected to this page in place of this one');

  const receive = (m: unknown): void => {
    if (!off || ended || !isPageMessage(m)) return;
    if (timedOut && m.type !== 'sup') return;
    if (m.session === session) tagged = true;
    else if (m.session !== undefined || tagged) {
      // Another panel's traffic on a channel this one shares. Its `sup` after ours means the page serves it instead.
      if (m.type === 'sup' && state.status === 'connected') replaced();
      return;
    }
    timedOut = false;
    handlePageMessage(m, {
      state, set, pending, settleHandshake, end, onChanged: changeListeners.emit,
    });
  };

  let off: (() => void) | null = null;

  return {
    state: () => state,
    subscribe: listeners.subscribe,
    onChanged: changeListeners.subscribe,
    request(rootId, body) {
      if (state.status === 'closed') return Promise.reject(new Error('the devtools connection is closed'));
      // An error about no request ends the connection: the page will not answer, or answers another panel.
      if (state.status === 'error') return Promise.reject(new Error(state.error ?? 'the devtools connection failed'));
      const requestId = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(requestId, { rootId, resolve: resolve as (r: unknown) => void, reject });
        try {
          transport.send({ ...body, protocol: DEVTOOLS_PROTOCOL, requestId, rootId, session } as DevtoolsRequest);
        } catch (err) {
          pending.delete(requestId);
          reject(err);
        }
      });
    },
    open() {
      if (off) return;
      ended = false;
      timedOut = false;
      tagged = false;
      session = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      off = transport.onMessage(receive);
      const before = state;
      // A page with no hook never answers the yo; requests made meanwhile wait on the handshake, so it must end.
      stopHandshake = after(HANDSHAKE_TIMEOUT_MS, () => end(NO_HOOK, false));
      try {
        transport.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL, session });
      } catch (err) {
        // Nothing is listening for this connection, so stop hearing the transport and leave a retry possible.
        off();
        off = null;
        end(messageOf(err));
        return;
      }
      // Announced only once the yo is out, so a request made on hearing it follows the yo. A transport that
      // delivers at once has already answered it.
      if (state === before) set({ status: 'connecting', error: null });
    },
    close() {
      if (off) {
        try {
          transport.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL, session });
        } catch {
          // The other end is already gone, which is what a bye would have told it.
        }
        off();
        off = null;
      }
      settleHandshake();
      const lost = takeAll(pending);
      set({ status: 'closed', kitVersion: null, roots: [], error: null });
      for (const p of lost) p.reject(new Error('the devtools connection is closed'));
    },
  };
}

/** {@link createDevtoolsClient}, opened: it says `yo` at once. */
export function connectDevtools(transport: PanelTransport): DevtoolsClient {
  const client = createDevtoolsClient(transport);
  client.open();
  return client;
}
