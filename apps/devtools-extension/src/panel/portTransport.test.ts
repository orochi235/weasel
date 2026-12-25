import { afterEach, describe, it, expect, vi } from 'vitest';
import { portPair, type FakePort } from '../testing/fakePorts';
import { DEVTOOLS_HANDSHAKE_TIMEOUT_MS, DEVTOOLS_PROTOCOL as PROTOCOL } from '@weasel-js/devtools/protocol';
import { connectDevtools } from '@weasel-js/devtools';
import type { PanelMessage } from '@weasel-js/devtools/protocol';
import { PORT_PANEL, REPLACED } from '../envelope';
import { RETRY_MAX_MS, RETRY_MS, createPortTransport } from './portTransport';

const yo = { type: 'yo', protocol: PROTOCOL } as const;
const sup = { type: 'sup', protocol: PROTOCOL, kitVersion: '1', roots: [] } as const;

function setup() {
  const backgrounds: FakePort[] = [];
  const names: string[] = [];
  const transport = createPortTransport(9, (name) => {
    names.push(name);
    const [local, remote] = portPair(name);
    backgrounds.push(remote);
    return local;
  });
  return { transport, backgrounds, names };
}

describe('the panel’s port transport', () => {
  it('settles a tagged client’s reads on disconnect and reports replacement', async () => {
    const { transport, backgrounds } = setup();
    const client = connectDevtools(transport);
    const greeting = backgrounds[0]!.received[1] as Extract<PanelMessage, { type: 'yo' }>;
    backgrounds[0]!.postMessage({ ...sup, session: greeting.session });
    expect(client.state().status).toBe('connected');
    const pending = client.request('root', { type: 'get-state' });
    backgrounds[0]!.disconnect();
    await expect(pending).rejects.toThrow(/connection to the page restarted/);

    const again = backgrounds[1]!.received[1] as Extract<PanelMessage, { type: 'yo' }>;
    backgrounds[1]!.postMessage({ ...sup, session: again.session });
    expect(client.state().status).toBe('connected');
    backgrounds[1]!.postMessage(REPLACED);
    expect(client.state()).toMatchObject({ status: 'error', error: /another devtools panel/ });
    client.close();
  });

  it('says which tab it inspects before anything else', () => {
    const { transport, backgrounds, names } = setup();
    transport.send(yo);
    expect(names).toEqual([PORT_PANEL]);
    expect(backgrounds[0]!.received).toEqual([{ inspect: 9 }, yo]);
  });

  it('hands each listener what the port carries, until it unsubscribes', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    const off = transport.onMessage((m) => heard.push(m));
    backgrounds[0]!.postMessage(sup);
    off();
    backgrounds[0]!.postMessage(sup);
    expect(heard).toEqual([sup]);
  });

  it('reconnects when the background goes, and says yo again', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    transport.send(yo);
    backgrounds[0]!.disconnect();
    expect(backgrounds).toHaveLength(2);
    expect(backgrounds[1]!.received).toEqual([{ inspect: 9 }, yo]);
    backgrounds[1]!.postMessage(sup);
    expect(heard).toEqual([sup]);
  });

  it('answers the requests the background went without answering, and none it answered', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    transport.send(yo);
    const ask = (requestId: number) => transport.send({ type: 'get-state', protocol: PROTOCOL, requestId, rootId: 'root-1' });
    ask(1);
    ask(2);
    backgrounds[0]!.postMessage({ type: 'result', protocol: PROTOCOL, requestId: 1, result: null });
    backgrounds[0]!.disconnect();
    ask(3);
    expect(heard.slice(1)).toEqual([
      { type: 'error', protocol: PROTOCOL, requestId: 2, message: 'weasel devtools: the connection to the page restarted' },
    ]);
    expect(backgrounds[1]!.received.at(-1)).toMatchObject({ requestId: 3 });
  });

  it('stops waiting on a request about a root the page says went, which the page never answers', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    transport.send(yo);
    const ask = (requestId: number, rootId: string) => transport.send({ type: 'get-state', protocol: PROTOCOL, requestId, rootId });
    ask(1, 'root-1');
    ask(2, 'root-2');
    ask(3, 'root-3');
    backgrounds[0]!.postMessage({ type: 'root-removed', protocol: PROTOCOL, rootId: 'root-1' });
    backgrounds[0]!.postMessage({ ...sup, roots: [{ id: 'root-3', label: 'root-3', dimension: '2d' }] });
    heard.length = 0;
    backgrounds[0]!.disconnect();
    expect(heard).toEqual([
      { type: 'error', protocol: PROTOCOL, requestId: 3, message: 'weasel devtools: the connection to the page restarted' },
    ]);
  });

  it('settles no later client’s request with a late answer to an earlier one', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    const ask = (requestId: number) => transport.send({ type: 'get-state', protocol: PROTOCOL, requestId, rootId: 'root-1' });
    transport.send(yo);
    ask(1);
    const first = (backgrounds[0]!.received.at(-1) as { requestId: number }).requestId;
    transport.send({ type: 'bye', protocol: PROTOCOL });
    // The next panel mount's client numbers from 1 again.
    transport.send(yo);
    ask(1);
    const second = (backgrounds[0]!.received.at(-1) as { requestId: number }).requestId;
    expect(second).not.toBe(first);
    backgrounds[0]!.postMessage({ type: 'result', protocol: PROTOCOL, requestId: first, result: 'stale' });
    backgrounds[0]!.postMessage({ type: 'result', protocol: PROTOCOL, requestId: second, result: 'fresh' });
    expect(heard).toEqual([{ type: 'result', protocol: PROTOCOL, requestId: 1, result: 'fresh' }]);
  });

  it('does not say yo again after it said bye', () => {
    const { transport, backgrounds } = setup();
    transport.send(yo);
    transport.send({ type: 'bye', protocol: PROTOCOL });
    backgrounds[0]!.disconnect();
    expect(backgrounds[1]!.received).toEqual([{ inspect: 9 }]);
  });

  it('refuses a request it has no port to send on, rather than leave it unanswered', () => {
    const { transport } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    transport.close();
    transport.send({ type: 'get-state', protocol: PROTOCOL, requestId: 4, rootId: 'root-1' });
    expect(heard).toEqual([{ type: 'error', protocol: PROTOCOL, requestId: 4, message: 'weasel devtools: the panel is disconnected from the page' }]);
  });

  it('answers the requests in flight when it is closed', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    transport.send(yo);
    transport.send({ type: 'get-state', protocol: PROTOCOL, requestId: 6, rootId: 'root-1' });
    transport.close();
    expect(heard).toEqual([
      { type: 'error', protocol: PROTOCOL, requestId: 6, message: 'weasel devtools: the panel closed its connection to the page' },
    ]);
    expect(backgrounds).toHaveLength(1);
  });

  it('stays closed once closed', () => {
    const { transport, backgrounds } = setup();
    transport.close();
    expect(backgrounds[0]!.closed).toBe(true);
    transport.send(yo);
    expect(backgrounds).toHaveLength(1);
  });

  it('goes for good when the background says another panel took its place, and says so', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    transport.send(yo);
    transport.send({ type: 'get-state', protocol: PROTOCOL, requestId: 2, rootId: 'root-1' });
    backgrounds[0]!.postMessage(REPLACED);
    const message = 'weasel devtools: another devtools panel connected to this tab in place of this one';
    expect(heard).toEqual([
      { type: 'error', protocol: PROTOCOL, requestId: 2, message },
      { type: 'error', protocol: PROTOCOL, requestId: null, message },
    ]);
    expect(backgrounds[0]!.closed).toBe(true);
    transport.send(yo);
    expect(backgrounds).toHaveLength(1);
  });

  it('waits longer each time before calling back a background that hangs up before saying anything', () => {
    vi.useFakeTimers();
    try {
      const backgrounds: FakePort[] = [];
      createPortTransport(9, (name) => {
        const [local, remote] = portPair(name);
        backgrounds.push(remote);
        setTimeout(() => remote.disconnect(), 0);
        return local;
      });
      const opened = (ms: number) => {
        vi.advanceTimersByTime(ms);
        return backgrounds.length;
      };
      expect(opened(10)).toBe(2);
      expect(opened(RETRY_MS)).toBe(3);
      expect(opened(RETRY_MS)).toBe(3);
      expect(opened(2 * RETRY_MS)).toBe(4);
      const capped = opened(RETRY_MAX_MS * 10);
      expect(opened(RETRY_MAX_MS * 10) - capped).toBeLessThanOrEqual(10);
    } finally {
      vi.useRealTimers();
    }
  });

  it('calls straight back a background that went after carrying something', () => {
    const { backgrounds } = setup();
    for (let i = 0; i < 4; i++) {
      backgrounds[i]!.postMessage(sup);
      backgrounds[i]!.disconnect();
    }
    expect(backgrounds).toHaveLength(5);
  });
});

describe('a reconnect', () => {
  afterEach(() => { vi.useRealTimers(); });
  const root = (id: string) => ({ id, label: id, dimension: '2d' as const });
  const yoOf = (port: FakePort) => port.received.find((m) => (m as { type?: string }).type === 'yo') as Extract<PanelMessage, { type: 'yo' }>;
  /** A connected client whose page showed `roots`, its first port, and its session. */
  function connected(...roots: ReturnType<typeof root>[]) {
    const s = setup();
    const client = connectDevtools(s.transport);
    const session = yoOf(s.backgrounds[0]!).session!;
    s.backgrounds[0]!.postMessage({ ...sup, roots, session });
    return { ...s, client, session };
  }

  it('greets the page under a session of its own, and maps it to and from the client’s', async () => {
    const { client, backgrounds, session } = connected(root('a'));
    backgrounds[0]!.disconnect();
    const wire = yoOf(backgrounds[1]!).session!;
    expect(wire).not.toBe(session);
    backgrounds[1]!.postMessage({ ...sup, roots: [root('a')], session: wire });
    const pending = client.request('a', { type: 'get-state' });
    const asked = backgrounds[1]!.received.at(-1) as { requestId: number; session: string };
    expect(asked.session).toBe(wire);
    backgrounds[1]!.postMessage({ type: 'result', protocol: PROTOCOL, requestId: asked.requestId, result: 'ok', session: wire });
    await expect(pending).resolves.toBe('ok');
    client.close();
    expect(backgrounds[1]!.received.at(-1)).toEqual({ type: 'bye', protocol: PROTOCOL, session: wire });
  });

  it('drops what the page says under the session it retired, which is not another panel', () => {
    const { client, backgrounds, session } = connected(root('a'));
    backgrounds[0]!.disconnect();
    const wire = yoOf(backgrounds[1]!).session!;
    backgrounds[1]!.postMessage({ ...sup, roots: [root('a')], session: wire });
    backgrounds[1]!.postMessage({ ...sup, roots: [], session });
    expect(client.state()).toMatchObject({ status: 'connected', roots: [root('a')] });
    client.close();
  });

  it('fails the client at once when the extension is gone', () => {
    const backgrounds: FakePort[] = [];
    let gone = false;
    const transport = createPortTransport(9, (name) => {
      if (gone) throw new Error('Extension context invalidated.');
      const [local, remote] = portPair(name);
      backgrounds.push(remote);
      return local;
    });
    const client = connectDevtools(transport);
    backgrounds[0]!.postMessage({ ...sup, session: yoOf(backgrounds[0]!).session });
    gone = true;
    backgrounds[0]!.disconnect();
    expect(client.state()).toMatchObject({ status: 'error', roots: [], error: /reloaded or removed/ });
  });

  it('fails the client when the page says nothing within the handshake limit, counted from the drop', () => {
    vi.useFakeTimers();
    const { client, backgrounds } = connected(root('a'));
    backgrounds[0]!.disconnect();
    vi.advanceTimersByTime(DEVTOOLS_HANDSHAKE_TIMEOUT_MS - 1);
    expect(client.state()).toMatchObject({ status: 'connected', roots: [root('a')] });
    vi.advanceTimersByTime(1);
    expect(client.state()).toMatchObject({ status: 'error', roots: [], error: /did not answer/ });
  });

  it.each([
    ['the top frame', 'a', 'frame5/b'],
    ['the subframe', 'frame5/b', 'a'],
  ])('holds the roots until every frame that had some answers, when %s answers first', (_name, first, second) => {
    const { client, transport, backgrounds, session } = connected(root('a'), root('frame5/b'));
    backgrounds[0]!.disconnect();
    const wire = yoOf(backgrounds[1]!).session!;
    const told: unknown[] = [];
    transport.onMessage((m) => told.push(m));
    backgrounds[1]!.postMessage({ ...sup, roots: [root(first)], session: wire });
    expect(told).toEqual([]);
    expect(client.state().roots.map((r) => r.id)).toEqual(['a', 'frame5/b']);
    backgrounds[1]!.postMessage({ type: 'root-added', protocol: PROTOCOL, root: root(second), session: wire });
    expect(told).toEqual([{ ...sup, roots: [root(first), root(second)], session }]);
    expect(client.state().roots.map((r) => r.id).sort()).toEqual(['a', 'frame5/b']);
    client.close();
  });

  it('tells the roots that came back once the limit passes, when a frame never answers', () => {
    vi.useFakeTimers();
    const { client, backgrounds } = connected(root('a'), root('frame5/b'));
    backgrounds[0]!.disconnect();
    const wire = yoOf(backgrounds[1]!).session!;
    backgrounds[1]!.postMessage({ ...sup, roots: [root('a')], session: wire });
    expect(client.state().roots.map((r) => r.id)).toEqual(['a', 'frame5/b']);
    vi.advanceTimersByTime(DEVTOOLS_HANDSHAKE_TIMEOUT_MS);
    expect(client.state()).toMatchObject({ status: 'connected', roots: [root('a')] });
    client.close();
  });

  it('holds nothing for a new yo from the client', () => {
    const { transport, backgrounds } = setup();
    const heard: unknown[] = [];
    transport.onMessage((m) => heard.push(m));
    transport.send(yo);
    backgrounds[0]!.postMessage({ ...sup, roots: [root('a'), root('frame5/b')] });
    backgrounds[0]!.disconnect();
    transport.send(yo);
    backgrounds[1]!.postMessage({ ...sup, roots: [root('a')] });
    expect(heard.at(-1)).toEqual({ ...sup, roots: [root('a')] });
  });
});
