import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { createDispatchTrace, createTraceRing } from '@weasel-js/routing';
import type { CanvasExtensionApi, ContributionDepReader } from '@weasel-js/core';
import { createDevtoolsHook, installDevtoolsHook } from './hook';
import { DEVTOOLS_PROTOCOL, type PageMessage } from './protocol';
import { createInPageTransports, createWindowPageTransport, createWindowPanelTransport, type PageTransport } from './transport';
import { createDevtoolsRoot } from './root';
import { attachDevtools } from './attach';
import { connectDevtools } from '../client';

// Each test's hook serves the window through a listener of its own, which would answer the next test's panels too.
let served: EventListenerOrEventListenerObject[] = [];
beforeEach(() => {
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) => {
    if (type === 'message') served.push(listener);
    add(type, listener, opts);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  for (const l of served) window.removeEventListener('message', l);
  served = [];
  delete window.__weaselDevtools__;
});

const root = () => createDevtoolsRoot({
  label: () => 'c',
  dimension: '2d',
  scene: () => null,
  selection: () => [],
  select: () => {},
  view: () => null,
  activeTool: () => null,
  tools: () => [],
  setTool: () => {},
  trace: createDispatchTrace(),
  coords: createTraceRing(),
  frame: () => null,
  overlays: () => null,
  setOverride: () => {},
});

/** A surface with no inspection and no deps: what `attach` reads before a canvas has published any. */
const api = { element: null, getView: () => null, subscribeView: () => () => {}, getDebug: () => null } as unknown as CanvasExtensionApi;
const deps: ContributionDepReader = { get: () => undefined };

/** Let what a test posted arrive before the next test: jsdom delivers posts in order. */
async function drain(): Promise<void> {
  const mark = {};
  await new Promise<void>((resolve) => {
    const listen = (e: MessageEvent) => { if (e.data === mark) { window.removeEventListener('message', listen); resolve(); } };
    window.addEventListener('message', listen);
    window.postMessage(mark, '*');
  });
}

describe('the devtools hook', () => {
  it('serves the later of two window panels, telling the earlier, and keeps it when the earlier says bye', async () => {
    const hook = installDevtoolsHook()!;
    const r = root();
    const off = hook.register(r);
    const a = connectDevtools(createWindowPanelTransport());
    await vi.waitFor(() => expect(a.state().status).toBe('connected'));
    const b = connectDevtools(createWindowPanelTransport());
    await vi.waitFor(() => expect(b.state().status).toBe('connected'));
    await vi.waitFor(() => expect(a.state()).toMatchObject({ status: 'error', error: /another devtools panel/ }));
    a.close();
    await expect(b.request(r.id, { type: 'get-state' })).resolves.toMatchObject({ activeTool: null });
    b.close();
    off();
    await drain();
  });

  it('keeps serving its window panel through a yo in another protocol, which it refuses', async () => {
    const hook = installDevtoolsHook()!;
    const r = root();
    const off = hook.register(r);
    const a = connectDevtools(createWindowPanelTransport());
    await vi.waitFor(() => expect(a.state().status).toBe('connected'));
    const foreign = createWindowPanelTransport();
    const heard: PageMessage[] = [];
    const stop = foreign.onMessage((m) => heard.push(m as PageMessage));
    foreign.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL + 1, session: 'foreign' });
    await vi.waitFor(() => expect(heard).toEqual([expect.objectContaining({ type: 'error', session: 'foreign', message: expect.stringMatching(/protocol mismatch/) })]));
    await expect(a.request(r.id, { type: 'get-state' })).resolves.toMatchObject({ activeTool: null });
    expect(a.state().status).toBe('connected');
    stop(); a.close(); off();
    await drain();
  });

  it('tells a window panel with no session that another replaced it', async () => {
    const hook = installDevtoolsHook()!;
    const off = hook.register(root());
    const panel = createWindowPanelTransport();
    const heard: PageMessage[] = [];
    const stop = panel.onMessage((m) => heard.push(m as PageMessage));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    await vi.waitFor(() => expect(heard).toHaveLength(3));
    expect(heard.map((m) => m.type)).toEqual(['sup', 'error', 'sup']);
    expect(heard[1]).toMatchObject({ requestId: null, message: /another devtools panel/ });
    panel.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL });
    stop(); off();
    await drain();
  });

  it('does not tell a window panel it was replaced when its own session says yo again', async () => {
    const hook = installDevtoolsHook()!;
    const off = hook.register(root());
    const panel = createWindowPanelTransport();
    const heard: PageMessage[] = [];
    const stop = panel.onMessage((m) => heard.push(m as PageMessage));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    await vi.waitFor(() => expect(heard).toHaveLength(2));
    await drain();
    expect(heard.map((m) => m.type)).toEqual(['sup', 'sup']);
    panel.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    stop(); off();
    await drain();
  });

  it('refuses once a yo in another protocol beside an untagged window panel, which it keeps serving', async () => {
    const hook = installDevtoolsHook()!;
    const off = hook.register(root());
    const panel = createWindowPanelTransport();
    const heard: PageMessage[] = [];
    const stop = panel.onMessage((m) => heard.push(m as PageMessage));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL + 1 });
    panel.send({ type: 'get-state', protocol: DEVTOOLS_PROTOCOL, requestId: 1, rootId: hook.roots()[0]!.id });
    await vi.waitFor(() => expect(heard).toHaveLength(3));
    await drain();
    expect(heard.map((m) => m.type)).toEqual(['sup', 'error', 'result']);
    panel.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL });
    stop(); off();
    await drain();
  });

  it('keeps what a window panel laid over a canvas when its session says yo again, and opens anew after its bye', async () => {
    const hook = installDevtoolsHook()!;
    const setOverride = vi.fn();
    const r = createDevtoolsRoot({ ...root().source, setOverride });
    const off = hook.register(r);
    const panel = createWindowPanelTransport();
    const heard: PageMessage[] = [];
    const stop = panel.onMessage((m) => heard.push(m as PageMessage));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    panel.send({ type: 'highlight', protocol: DEVTOOLS_PROTOCOL, session: 's', requestId: 1, rootId: r.id, ids: ['a'] });
    await vi.waitFor(() => expect(heard).toHaveLength(2));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    await vi.waitFor(() => expect(heard).toHaveLength(3));
    expect(setOverride).not.toHaveBeenCalledWith(null);
    panel.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    await vi.waitFor(() => expect(setOverride).toHaveBeenLastCalledWith(null));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    await vi.waitFor(() => expect(heard).toHaveLength(4));
    expect(heard.map((m) => m.type)).toEqual(['sup', 'result', 'sup', 'sup']);
    panel.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL, session: 's' });
    stop(); off();
    await drain();
  });

  it('reports the changes of a root registered under an id another root held', () => {
    const hook = createDevtoolsHook({ schedule: (f) => f() });
    const first = root();
    hook.register(first);
    const { page, panel } = createInPageTransports();
    hook.connect(page);
    const heard: PageMessage[] = [];
    panel.onMessage((m) => heard.push(m));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    const second = { ...root(), id: first.id };
    hook.register(second);
    heard.length = 0;
    second.notify('selection');
    expect(heard).toContainEqual(expect.objectContaining({ type: 'changed', rootId: first.id }));
  });

  it('lists a root registered twice once, until its latest registration is removed', () => {
    const hook = createDevtoolsHook({ schedule: (f) => f() });
    const { page, panel } = createInPageTransports();
    hook.connect(page);
    const heard: PageMessage[] = [];
    panel.onMessage((m) => heard.push(m));
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    const r = root();
    const first = hook.register(r);
    const latest = hook.register(r);
    first();
    expect(hook.root(r.id)).toBe(r);
    latest();
    expect(hook.root(r.id)).toBeUndefined();
    expect(heard.slice(1).map((m) => m.type)).toEqual(['root-added', 'root-removed']);
  });

  it('refuses a request about a replaced root that its panel sends on hearing it removed', () => {
    const hook = createDevtoolsHook({ schedule: (f) => f() });
    const first = root();
    hook.register(first);
    const { page, panel } = createInPageTransports();
    hook.connect(page);
    const heard: PageMessage[] = [];
    panel.onMessage((m) => {
      heard.push(m);
      if (m.type === 'root-removed') {
        panel.send({ type: 'set-overlays', protocol: DEVTOOLS_PROTOCOL, requestId: 7, rootId: m.rootId, overlays: { bounds: false } });
      }
    });
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    hook.register({ ...root(), id: first.id });
    expect(heard).toContainEqual(expect.objectContaining({ type: 'error', requestId: 7 }));
  });

  it('stops listening to a transport once its panel says bye', () => {
    const hook = createDevtoolsHook();
    const { page, panel } = createInPageTransports();
    let listening = 0;
    const counted: typeof page = {
      send: page.send,
      onMessage: (l) => { listening++; const off = page.onMessage(l); return () => { listening--; off(); }; },
    };
    hook.connect(counted);
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    panel.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL });
    expect(listening).toBe(0);
  });

  it('stops listening to a transport whose panel says bye while the hook subscribes', () => {
    const hook = createDevtoolsHook();
    let listening = 0;
    const draining: PageTransport = {
      send: () => {},
      onMessage: (l) => {
        listening++;
        l({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
        l({ type: 'bye', protocol: DEVTOOLS_PROTOCOL });
        return () => { listening--; };
      },
    };
    hook.connect(draining);
    expect(listening).toBe(0);
  });

  it('releases a connection whose opening greeting fails to send', () => {
    const hook = createDevtoolsHook({ schedule: (f) => f() });
    let listening = 0;
    let sends = 0;
    const broken: PageTransport = {
      send: () => { sends++; throw new Error('disconnected'); },
      onMessage: () => { listening++; return () => { listening--; }; },
    };
    expect(() => hook.connect(broken, { type: 'yo', protocol: DEVTOOLS_PROTOCOL })).toThrow('disconnected');
    expect(listening).toBe(0);
    sends = 0;
    hook.register(root());
    expect(sends).toBe(0);
  });

  it('answers a yo posted to the window, the way a content script sends one', async () => {
    const hook = installDevtoolsHook()!;
    const off = hook.register(root());
    const panel = createWindowPanelTransport();
    const sup = new Promise<PageMessage>((resolve) => {
      const stop = panel.onMessage((m) => { stop(); resolve(m as PageMessage); });
    });
    panel.send({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    expect(await sup).toMatchObject({ type: 'sup', roots: [{ label: 'c' }] });
    panel.send({ type: 'bye', protocol: DEVTOOLS_PROTOCOL });
    off();
  });

  it('ignores a yo and requests posted by another frame', async () => {
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    const hook = installDevtoolsHook()!;
    const off = hook.register(root());
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const heard: PageMessage[] = [];
    const stop = createWindowPanelTransport().onMessage((m) => heard.push(m as PageMessage));
    const fromFrame = (message: unknown) => window.dispatchEvent(new MessageEvent('message', {
      data: { source: 'weasel-devtools', side: 'panel', message }, source: frame.contentWindow,
    }));
    fromFrame({ type: 'yo', protocol: DEVTOOLS_PROTOCOL });
    const page = createWindowPageTransport();
    const offPage = page.onMessage((m) => heard.push(m as never));
    fromFrame({ type: 'bye', protocol: DEVTOOLS_PROTOCOL });
    await settle();
    expect(heard).toEqual([]);
    stop(); offPage(); off(); frame.remove();
  });

  it('is installed by the first canvas that attaches, which it lists until the canvas detaches', () => {
    expect(window.__weaselDevtools__).toBeUndefined();
    const detach = attachDevtools(api, deps);
    expect(window.__weaselDevtools__?.roots()).toHaveLength(1);
    detach();
    expect(window.__weaselDevtools__?.roots()).toEqual([]);
  });
});
