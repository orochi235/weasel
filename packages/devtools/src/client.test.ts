import { describe, it, expect, vi } from 'vitest';
import { DEVTOOLS_PROTOCOL, NO_NODE, createInPageTransports, type PageMessage, type PanelMessage, type PanelTransport } from './protocol';
import { createDevtoolsHook, createDevtoolsRoot, type DevtoolsRootSource } from './hook';
import { createScene } from '@weasel-js/core';
import type { DevtoolsHistoryRecord } from './protocol';
import { createDispatchTrace, createTraceRing } from '@weasel-js/core/routing';
import { connectDevtools, createDevtoolsClient } from './client';
import { createInPagePanelTransport } from './inPageTransport';
import { followHistory } from './history';
import { followTrace } from './trace';

function setup(sourceOverrides: Partial<DevtoolsRootSource> = {}) {
  const trace = createDispatchTrace(10, false);
  const coords = createTraceRing<never>(10, false);
  let tool: string | null = 'select';
  const source: DevtoolsRootSource = {
    label: () => 'board',
    dimension: '2d',
    scene: () => null,
    selection: () => [],
    select: () => {},
    view: () => ({ x: 0, y: 0 }),
    activeTool: () => tool,
    tools: () => ['select', 'rect'],
    setTool: (id) => { tool = id; },
    trace,
    coords,
    frame: () => null,
    overlays: () => null,
    setOverride: () => {},
    ...sourceOverrides,
  };
  const root = createDevtoolsRoot(source);
  let flush: (() => void) | null = null;
  const hook = createDevtoolsHook({ schedule: (f) => { flush = f; } });
  const unregister = hook.register(root);
  const { page, panel } = createInPageTransports();
  const close = hook.connect(page);
  const sent: PanelMessage[] = [];
  const spy: PanelTransport = {
    send: (m) => { sent.push(m); panel.send(m); },
    onMessage: (l) => panel.onMessage(l),
  };
  return {
    root, hook, trace, coords, unregister, close, sent, transport: spy,
    flush: () => { const f = flush; flush = null; f?.(); },
    get tool() { return tool; },
  };
}

describe('connectDevtools', () => {
  it('says yo, and holds the roots and kit version sup names', () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    expect(t.sent[0]).toEqual({ type: 'yo', protocol: DEVTOOLS_PROTOCOL, session: expect.any(String) });
    expect(client.state()).toMatchObject({
      status: 'connected', roots: [{ id: t.root.id, label: 'board', dimension: '2d' }],
    });
    expect(client.state().kitVersion).toEqual(expect.any(String));
  });

  it('tracks roots that come and go, telling subscribers each time', () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    const heard = vi.fn();
    client.subscribe(heard);
    t.unregister();
    expect(client.state().roots).toEqual([]);
    t.hook.register(t.root);
    expect(client.state().roots).toMatchObject([{ id: t.root.id }]);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('answers each request with its own result, numbering them', async () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    const state = await client.request(t.root.id, { type: 'get-state' });
    expect(state).toMatchObject({ activeTool: 'select', tools: ['select', 'rect'] });
    await client.request(t.root.id, { type: 'set-tool', toolId: 'rect' });
    expect(t.tool).toBe('rect');
    const ids = t.sent.filter((m) => 'requestId' in m).map((m) => (m as { requestId: number }).requestId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('rejects a request whose send throws, and holds nothing for it', async () => {
    const t = setup();
    let fail = false;
    const client = connectDevtools({ ...t.transport, send: (m) => { if (fail) throw new Error('port gone'); t.transport.send(m); } });
    fail = true;
    await expect(client.request(t.root.id, { type: 'get-state' })).rejects.toThrow('port gone');
    fail = false;
    await expect(client.request(t.root.id, { type: 'get-state' })).resolves.toMatchObject({ activeTool: 'select' });
  });

  it('rejects a request naming a node the scene does not hold with the code for it', async () => {
    const t = setup({ scene: () => createScene<unknown, string>({ systemLayers: [{ id: 'main' }] }) as never });
    const client = connectDevtools(t.transport);
    await expect(client.request(t.root.id, { type: 'get-children', nodeId: 'gone' })).rejects.toMatchObject({ code: NO_NODE });
  });

  it('rejects a request the page refuses, with its message', async () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    await expect(client.request(t.root.id, { type: 'set-tool', toolId: 'lasso' })).rejects.toThrow('no tool "lasso"');
    await expect(client.request('root-x', { type: 'get-state' })).rejects.toThrow('no root "root-x"');
  });

  it('passes on the areas a changed notice names, for the root it names', () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    const heard = vi.fn();
    client.onChanged(heard);
    t.root.notify('selection');
    t.root.notify('tool');
    t.flush();
    expect(heard).toHaveBeenCalledWith(t.root.id, ['selection', 'tool']);
  });

  it('says bye on close, rejects what is still pending, and refuses more', async () => {
    const sent: PanelMessage[] = [];
    const transport: PanelTransport = { send: (m) => sent.push(m), onMessage: () => () => {} };
    const client = connectDevtools(transport);
    expect(client.state().status).toBe('connecting');
    const pending = client.request('root-1', { type: 'get-state' });
    client.close();
    expect(sent.at(-1)).toEqual({ type: 'bye', protocol: DEVTOOLS_PROTOCOL, session: sent[0]!.type === 'yo' ? sent[0]!.session : null });
    await expect(pending).rejects.toThrow(/closed/);
    await expect(client.request('root-1', { type: 'get-state' })).rejects.toThrow(/closed/);
    expect(client.state().status).toBe('closed');
  });

  it('closes, unsubscribed and rejecting what is pending, when sending bye throws', async () => {
    let listening = 0;
    let gone = false;
    const transport: PanelTransport = {
      send: (m) => { if (gone || m.type === 'bye') throw new Error('port disconnected'); },
      onMessage: () => { listening++; return () => { listening--; }; },
    };
    const client = connectDevtools(transport);
    const pending = client.request('root-1', { type: 'get-state' });
    expect(() => client.close()).not.toThrow();
    expect(listening).toBe(0);
    expect(client.state().status).toBe('closed');
    await expect(pending).rejects.toThrow(/closed/);
    gone = false;
    client.open();
    expect(listening).toBe(1);
  });

  it('reports a yo whose send throws, and can be opened again', () => {
    let listening = 0;
    let fail = true;
    const transport: PanelTransport = {
      send: () => { if (fail) throw new Error('port disconnected'); },
      onMessage: () => { listening++; return () => { listening--; }; },
    };
    const client = createDevtoolsClient(transport);
    expect(() => client.open()).not.toThrow();
    expect(client.state()).toMatchObject({ status: 'error', error: /port disconnected/ });
    expect(listening).toBe(0);
    fail = false;
    client.open();
    expect(client.state().status).toBe('connecting');
    expect(listening).toBe(1);
  });

  it('forgets the roots and kit version of a connection it closed', () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    expect(client.state().roots).toHaveLength(1);
    client.close();
    expect(client.state()).toMatchObject({ status: 'closed', roots: [], kitVersion: null });
  });

  it('sends nothing until opened, and connects again when opened after a close', async () => {
    const t = setup();
    const inner = createInPagePanelTransport(t.hook);
    const sent: PanelMessage[] = [];
    const client = createDevtoolsClient({ send: (m) => { sent.push(m); inner.send(m); }, onMessage: inner.onMessage });
    expect(sent).toEqual([]);
    client.open();
    client.close();
    client.open();
    expect(sent.map((m) => m.type)).toEqual(['yo', 'bye', 'yo']);
    expect(client.state().status).toBe('connected');
    await expect(client.request(t.root.id, { type: 'get-state' })).resolves.toMatchObject({ activeTool: 'select' });
  });

  it('notifies nobody for a message that leaves its state as it was', () => {
    const page = new Set<(m: PageMessage) => void>();
    const transport: PanelTransport = { send: () => {}, onMessage: (l) => { page.add(l); return () => page.delete(l); } };
    const emit = (m: PageMessage): void => { for (const l of page) l(m); };
    const client = connectDevtools(transport);
    const info = (id: string) => ({ id, label: id, dimension: '2d' as const });
    emit({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [info('a'), info('b')] });
    const held = client.state();
    const heard = vi.fn();
    client.subscribe(heard);
    emit({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [info('a'), info('b')] });
    emit({ type: 'root-added', protocol: DEVTOOLS_PROTOCOL, root: info('b') });
    emit({ type: 'root-removed', protocol: DEVTOOLS_PROTOCOL, rootId: 'c' });
    expect(heard).not.toHaveBeenCalled();
    expect(client.state()).toBe(held);
  });

  it('keeps a re-announced root in its place', () => {
    const page = new Set<(m: PageMessage) => void>();
    const transport: PanelTransport = { send: () => {}, onMessage: (l) => { page.add(l); return () => page.delete(l); } };
    const emit = (m: PageMessage): void => { for (const l of page) l(m); };
    const client = connectDevtools(transport);
    const info = (id: string, dimension: '2d' | '3d' = '2d') => ({ id, label: id, dimension });
    emit({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [info('a'), info('b')] });
    emit({ type: 'root-added', protocol: DEVTOOLS_PROTOCOL, root: info('a', '3d') });
    expect(client.state().roots).toEqual([info('a', '3d'), info('b')]);
  });

  it('rejects a request still pending about a root the page removes, and keeps the rest', async () => {
    const page = new Set<(m: PageMessage) => void>();
    const sent: PanelMessage[] = [];
    const transport: PanelTransport = {
      send: (m) => { sent.push(m); },
      onMessage: (l) => { page.add(l); return () => page.delete(l); },
    };
    const emit = (m: PageMessage): void => { for (const l of page) l(m); };
    const client = connectDevtools(transport);
    const info = (id: string) => ({ id, label: id, dimension: '2d' as const });
    emit({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [info('a'), info('b')] });
    const onA = client.request('a', { type: 'get-state' });
    const onB = client.request('b', { type: 'get-state' });
    emit({ type: 'root-removed', protocol: DEVTOOLS_PROTOCOL, rootId: 'a' });
    await expect(onA).rejects.toThrow(/gone/);
    const last = sent.at(-1) as { requestId: number };
    emit({ type: 'result', protocol: DEVTOOLS_PROTOCOL, requestId: last.requestId, result: null });
    await expect(onB).resolves.toBeNull();
  });

  it('reports a page that speaks another protocol', () => {
    let deliver: (m: PageMessage) => void = () => {};
    const transport: PanelTransport = { send: () => {}, onMessage: (l) => { deliver = l; return () => {}; } };
    const client = connectDevtools(transport);
    deliver({ type: 'error', protocol: 2, requestId: null, message: 'protocol mismatch: the page speaks 2, the panel 1' });
    expect(client.state()).toMatchObject({ status: 'error', error: /protocol mismatch/ });
  });

  it('rejects the requests in flight when an error about no request ends the connection', async () => {
    let deliver: (m: PageMessage) => void = () => {};
    const transport: PanelTransport = { send: () => {}, onMessage: (l) => { deliver = l; return () => {}; } };
    const client = connectDevtools(transport);
    const inFlight = client.request('a', { type: 'get-state' });
    deliver({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId: null, message: 'unreadable request id' });
    await expect(inFlight).rejects.toThrow(/unreadable request id/);
  });
});

describe('two clients over one channel', () => {
  it('hear only their own answers, the earlier told the later replaced it, whose session its bye leaves open', async () => {
    const t = setup();
    const shared = createInPagePanelTransport(t.hook);
    const a = connectDevtools(shared);
    expect(a.state().status).toBe('connected');
    const onA = a.request(t.root.id, { type: 'get-state' });
    await expect(onA).resolves.toMatchObject({ activeTool: 'select' });
    const b = connectDevtools(shared);
    expect(b.state().status).toBe('connected');
    expect(a.state()).toMatchObject({ status: 'error', roots: [], error: /another devtools panel/ });
    await expect(a.request(t.root.id, { type: 'get-state' })).rejects.toThrow(/another devtools panel/);
    await expect(b.request(t.root.id, { type: 'get-state' })).resolves.toMatchObject({ activeTool: 'select' });
    a.close();
    await expect(b.request(t.root.id, { type: 'get-state' })).resolves.toMatchObject({ activeTool: 'select' });
  });

  it('ignores a queued request from the previous connection and answers legacy requests', async () => {
    const t = setup();
    const shared = createInPagePanelTransport(t.hook);
    const queued: PanelMessage[] = [];
    const transport = { ...shared, send: (m: PanelMessage) => { queued.push(m); } };
    const flush = () => { for (const m of queued.splice(0)) shared.send(m); };
    const a = connectDevtools(transport);
    flush();
    const b = connectDevtools(transport);
    const prior = a.request(t.root.id, { type: 'set-tool', toolId: 'rect' });
    const next = b.request(t.root.id, { type: 'get-state' });
    await Promise.resolve();
    flush();
    await expect(prior).rejects.toThrow(/another devtools panel/);
    await expect(next).resolves.toMatchObject({ activeTool: 'select' });
    const listener = vi.fn();
    const off = shared.onMessage(listener);
    shared.send({ type: 'get-state', protocol: DEVTOOLS_PROTOCOL, rootId: t.root.id, requestId: 100 });
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ type: 'result', requestId: 100 }));
    off();
    b.close();
    a.close();
    flush();
  });

  it('ignores a page message tagged for another session', () => {
    let deliver: (m: PageMessage) => void = () => {};
    const client = connectDevtools({ send: () => {}, onMessage: (l) => { deliver = l; return () => {}; } });
    deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [], session: 'someone-else' });
    expect(client.state().status).toBe('connecting');
  });
});

describe('the end of a connection', () => {
  function manual() {
    let deliver: (m: PageMessage) => void = () => {};
    const sent: PanelMessage[] = [];
    const transport: PanelTransport = { send: (m) => { sent.push(m); }, onMessage: (l) => { deliver = l; return () => {}; } };
    return { transport, sent, deliver: (m: PageMessage) => deliver(m) };
  }
  const sessionOf = (sent: PanelMessage[]): string | undefined => (sent[0] as { session?: string }).session;
  it('forgets the roots and kit version when an error about no request ends it, as a replacement does', () => {
    const t = manual();
    const client = connectDevtools(t.transport);
    const session = sessionOf(t.sent);
    t.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [{ id: 'a', label: 'a', dimension: '2d' }], session });
    t.deliver({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId: null, message: 'gone', session });
    expect(client.state()).toEqual({ status: 'error', kitVersion: null, roots: [], error: 'gone' });
  });
  it('closes with no error, from an error the page sent or a yo whose send threw', async () => {
    const t = manual();
    const client = connectDevtools(t.transport);
    t.deliver({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId: null, message: 'gone', session: sessionOf(t.sent) });
    client.close();
    expect(client.state()).toEqual({ status: 'closed', kitVersion: null, roots: [], error: null });

    const failing = createDevtoolsClient({ send: () => { throw new Error('port disconnected'); }, onMessage: () => () => {} });
    failing.open();
    failing.close();
    expect(failing.state()).toEqual({ status: 'closed', kitVersion: null, roots: [], error: null });
    await expect(failing.request('a', { type: 'get-state' })).rejects.toThrow(/closed/);
  });
  it('has said yo by the time a subscriber hears it is connecting', () => {
    const t = manual();
    const client = createDevtoolsClient(t.transport);
    const seen: string[] = [];
    client.subscribe(() => { seen.push(t.sent.map((m) => m.type).join(',')); });
    client.open();
    expect(client.state().status).toBe('connecting');
    expect(seen).toEqual(['yo']);
  });
  it('stays ended after an error the page sent, or a replacement, whatever greeting comes after', () => {
    const t = manual();
    const refused = connectDevtools(t.transport);
    const session = sessionOf(t.sent);
    t.deliver({ type: 'error', protocol: DEVTOOLS_PROTOCOL, requestId: null, message: 'protocol mismatch', session });
    t.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [], session });
    expect(refused.state()).toMatchObject({ status: 'error', error: 'protocol mismatch' });

    const u = manual();
    const replaced = connectDevtools(u.transport);
    u.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [], session: sessionOf(u.sent) });
    u.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [] });
    u.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [], session: sessionOf(u.sent) });
    expect(replaced.state()).toMatchObject({ status: 'error', error: /another devtools panel/ });
  });
  it('hears an untagged sup after its own tagged one as another panel replacing it', () => {
    const t = manual();
    const client = connectDevtools(t.transport);
    t.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [], session: sessionOf(t.sent) });
    t.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [] });
    expect(client.state()).toMatchObject({ status: 'error', error: /another devtools panel/ });
  });
  it('gives up on a page that does not answer in time, rejecting what waits on it, and connects on its late sup', async () => {
    vi.useFakeTimers();
    try {
      const t = manual();
      const client = connectDevtools(t.transport);
      const waiting = client.request('a', { type: 'get-state' });
      vi.advanceTimersByTime(5000);
      expect(client.state()).toMatchObject({ status: 'error', error: /no devtools hook/ });
      await expect(waiting).rejects.toThrow(/no devtools hook/);
      // Nothing but the greeting means anything before it.
      t.deliver({ type: 'root-added', protocol: DEVTOOLS_PROTOCOL, root: { id: 'b', label: 'b', dimension: '2d' }, session: sessionOf(t.sent) });
      expect(client.state()).toMatchObject({ status: 'error', roots: [] });
      t.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [], session: sessionOf(t.sent) });
      expect(client.state()).toMatchObject({ status: 'connected', error: null });
      client.close();
      client.open();
      t.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [], session: (t.sent.at(-1) as { session?: string }).session });
      vi.advanceTimersByTime(5000);
      expect(client.state().status).toBe('connected');
    } finally {
      vi.useRealTimers();
    }
  });
  it('leaves the requests of a connection a subscriber reopens on hearing the close', async () => {
    const t = manual();
    const client = connectDevtools(t.transport);
    let reopened: Promise<unknown> | null = null;
    client.subscribe(() => {
      if (client.state().status !== 'closed' || reopened) return;
      client.open();
      reopened = client.request('a', { type: 'get-state' });
    });
    client.close();
    const settled = vi.fn();
    void reopened!.then(settled, settled);
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    expect(client.state().status).toBe('connecting');
    client.close();
  });
  it.each(['sup', 'root-removed'] as const)('keeps reopened requests after %s', async (type) => {
    const t = manual();
    const client = connectDevtools(t.transport);
    const root = { id: 'a', label: 'board', dimension: '2d' as const };
    const greet = { type: 'sup' as const, protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [root] };
    t.deliver(greet);
    let reopened: Promise<unknown> | undefined;
    const stop = client.subscribe(() => {
      if (client.state().status !== 'connected' || client.state().roots.length) return;
      stop();
      client.close();
      client.open();
      reopened = client.request('a', { type: 'get-state' });
    });
    t.deliver(type === 'sup' ? { ...greet, roots: [] } : { type, protocol: DEVTOOLS_PROTOCOL, rootId: 'a' });
    const request = t.sent.at(-1) as Extract<PanelMessage, { type: 'get-state' }>;
    await Promise.resolve();
    t.deliver(greet);
    t.deliver({ type: 'result', protocol: DEVTOOLS_PROTOCOL, requestId: request.requestId, result: null });
    await expect(reopened).resolves.toBeNull();
    client.close();
  });

  it('reports a yo whose transport throws something other than an error', () => {
    const client = createDevtoolsClient({ send: () => { throw 'unplugged'; }, onMessage: () => () => {} });
    client.open();
    expect(client.state()).toMatchObject({ status: 'error', error: 'unplugged' });
  });
  it('takes an untagged sup as its own from a page that does not tag', () => {
    const t = manual();
    const client = connectDevtools(t.transport);
    t.deliver({ type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [] });
    expect(client.state().status).toBe('connected');
  });
});

describe('createInPagePanelTransport', () => {
  it('lets an untagged goodbye close only an untagged session', async () => {
    const t = setup();
    const transport = createInPagePanelTransport(t.hook);
    const listen = vi.fn();
    const off = transport.onMessage(listen);
    const yo = { type: 'yo', protocol: DEVTOOLS_PROTOCOL } as const;
    const bye = { ...yo, type: 'bye' } as const;
    transport.send(yo);
    transport.send(bye);
    listen.mockClear();
    transport.send({ type: 'get-state', protocol: DEVTOOLS_PROTOCOL, requestId: 1, rootId: t.root.id });
    expect(listen).not.toHaveBeenCalled();
    off();

    transport.send(yo);
    const client = connectDevtools(transport);
    transport.send(bye);
    await expect(client.request(t.root.id, { type: 'get-state' })).resolves.toBeDefined();
    client.close();
  });

  it('fails a yo when there is no hook to connect to', () => {
    const client = connectDevtools(createInPagePanelTransport(null));
    expect(client.state()).toMatchObject({ status: 'error', error: /no devtools hook/ });
  });
  it('refuses a yo in another protocol, leaving the panel it serves connected', async () => {
    const t = setup();
    const shared = createInPagePanelTransport(t.hook);
    const working = connectDevtools(shared);
    const heard: PageMessage[] = [];
    shared.onMessage((m) => heard.push(m));
    shared.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL - 1, session: 'old' } as PanelMessage);
    expect(heard).toEqual([expect.objectContaining({ type: 'error', session: 'old', message: expect.stringMatching(/protocol mismatch/) })]);
    expect(working.state().status).toBe('connected');
    await expect(working.request(t.root.id, { type: 'get-state' })).resolves.toMatchObject({ activeTool: 'select' });
  });
});

it('captures history entry options when reads are queued', async () => {
  const scene = createScene({ systemLayers: [{ id: 'main' }] });
  const history = createTraceRing<DevtoolsHistoryRecord>(10, false);
  const t = setup({ scene: () => scene, history });
  const follower = followHistory(connectDevtools(t.transport), t.root.id);
  const first = follower.read();
  follower.setHistoryEntries(true);
  await Promise.all([first, follower.read()]);
  const requests = t.sent.filter((m) => m.type === 'get-history');
  expect(requests.map((m) => m.historyEntries)).toEqual([undefined, true]);
});

describe('followTrace', () => {
  it('captures the coord option when reads are queued', async () => {
    const t = setup();
    const follower = followTrace(connectDevtools(t.transport), t.root.id);
    t.coords.push({ ts: 1 } as never);
    const first = follower.read();
    follower.setCoords(true);
    const [without, withCoords] = await Promise.all([first, follower.read()]);
    expect(without.coords).toBeUndefined();
    expect(withCoords.coords).toMatchObject([{ ts: 1 }]);
  });
  it('hands back only what was traced since the last read, with coords once asked for', async () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    const follower = followTrace(client, t.root.id);
    t.trace.recordModeSwitch('m', null, 'a');
    expect((await follower.read()).entries).toMatchObject([{ kind: 'mode', to: 'a' }]);
    expect((await follower.read()).entries).toEqual([]);
    t.trace.recordModeSwitch('m', 'a', 'b');
    t.coords.push({ ts: 1 } as never);
    const slice = await follower.read();
    expect(slice.entries).toMatchObject([{ to: 'b' }]);
    expect(slice.cursor).toBe(2);
    expect(slice.coords).toBeUndefined();
    follower.setCoords(true);
    t.coords.push({ ts: 2 } as never);
    expect((await follower.read()).coords).toMatchObject([{ ts: 1 }, { ts: 2 }]);
    expect((await follower.read()).coords).toEqual([]);
  });

  it('restarts coords from the oldest record when they are turned off and on during a read', async () => {
    const t = setup();
    let toggle = false;
    const client = connectDevtools({
      send: (m) => {
        t.transport.send(m);
        // The answer is already on its way when the reader turns coords off and on again.
        if (toggle && m.type === 'get-trace') { toggle = false; follower.setCoords(false); follower.setCoords(true); }
      },
      onMessage: t.transport.onMessage,
    });
    const follower = followTrace(client, t.root.id);
    follower.setCoords(true);
    t.coords.push({ ts: 1 } as never);
    t.coords.push({ ts: 2 } as never);
    await follower.read();
    toggle = true;
    expect((await follower.read()).coords).toBeUndefined();
    expect((await follower.read()).coords).toMatchObject([{ ts: 1 }, { ts: 2 }]);
  });

  it('reads one at a time, so two reads never hand back the same entries', async () => {
    const t = setup();
    const client = connectDevtools(t.transport);
    const follower = followTrace(client, t.root.id);
    t.trace.recordModeSwitch('m', null, 'a');
    const [a, b] = await Promise.all([follower.read(), follower.read()]);
    expect([...a.entries, ...b.entries]).toHaveLength(1);
  });
});

describe('a malformed page message', () => {
  it.each([
    null,
    'sup',
    { type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1' },
    { type: 'sup', protocol: DEVTOOLS_PROTOCOL, kitVersion: '1', roots: [null] },
    { type: 'root-added', protocol: DEVTOOLS_PROTOCOL },
    { type: 'changed', protocol: DEVTOOLS_PROTOCOL, rootId: 'r', areas: null },
  ])('%j is ignored, leaving the connection as it was', (m) => {
    const listeners: ((m: PageMessage) => void)[] = [];
    const client = connectDevtools({ send: () => {}, onMessage: (l) => { listeners.push(l); return () => {}; } });
    expect(() => { for (const l of listeners) l(m as PageMessage); }).not.toThrow();
    expect(client.state()).toMatchObject({ status: 'connecting', roots: [] });
  });
});
