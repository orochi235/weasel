import { describe, it, expect, vi } from 'vitest';
import { portPair, type FakePort } from '../testing/fakePorts';
import { DEVTOOLS_PROTOCOL as PROTOCOL } from '@weasel-js/devtools/protocol';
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

    backgrounds[1]!.postMessage({ ...sup, session: greeting.session });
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
