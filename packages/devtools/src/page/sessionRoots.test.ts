/** A session's roots, when the app code it runs changes them or the session partway through. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDispatchTrace, createTraceRing } from '@weasel-js/routing';
import { createDevtoolsHook } from './hook';
import { DEVTOOLS_PROTOCOL as protocol, type PageMessage, type PanelMessage } from './protocol';
import { createDevtoolsRoot, type DevtoolsRootSource } from './root';
import { createInPageTransports } from './transport';

const reported = vi.spyOn(console, 'error');
beforeEach(() => { reported.mockReset().mockImplementation(() => {}); });
afterEach(() => { expect(reported).not.toHaveBeenCalled(); });

function fakeRoot(label: string) {
  const setOverride = vi.fn<DevtoolsRootSource['setOverride']>();
  const subscribe = vi.fn((_listener: unknown) => () => {});
  const trace = createDispatchTrace(10, false);
  const root = createDevtoolsRoot({
    label: () => label, dimension: '2d', scene: () => null, trace, coords: createTraceRing(10, false),
    setOverride, subscribe, selection: () => [],
  } as unknown as DevtoolsRootSource);
  return { root, id: root.id, setOverride, subscribe, followed: () => trace.recording() };
}

function setup() {
  let flush: (() => void) | null = null;
  const hook = createDevtoolsHook({ schedule: (f) => { flush = f; } });
  const connect = () => {
    const { page, panel } = createInPageTransports();
    const heard: PageMessage[] = [];
    panel.onMessage((m) => heard.push(m));
    const close = hook.connect(page);
    let requestId = 1;
    return {
      heard, close, panel,
      yo: (session: string) => panel.send({ type: 'yo', protocol, session }),
      bye: (session: string) => panel.send({ type: 'bye', protocol, session }),
      highlight: (rootId: string, id: string) =>
        panel.send({ type: 'highlight', protocol, rootId, requestId: requestId++, ids: [id] } as PanelMessage),
      sups: () => heard.flatMap((m) => (m.type === 'sup' ? [[m.session, m.roots.map((r) => r.id)]] : [])),
      rootNotices: () => heard.flatMap((m) => (m.type === 'root-added' ? [`+${m.root.id}`] : m.type === 'root-removed' ? [`-${m.rootId}`] : [])),
    };
  };
  return { hook, connect, flush: () => { const f = flush; flush = null; f?.(); } };
}

describe('a devtools session whose cleanup greets a later panel', () => {
  it('leaves what the later panel follows and lays alone', () => {
    const t = setup();
    const [a, b] = [fakeRoot('a'), fakeRoot('b')];
    t.hook.register(a.root);
    t.hook.register(b.root);
    const p = t.connect();
    p.yo('1');
    p.highlight(a.id, 'x');
    p.highlight(b.id, 'x');
    a.setOverride.mockImplementationOnce(() => {
      p.yo('3');
      p.highlight(b.id, 'y');
    });
    p.yo('2');
    expect(p.sups().map(([session]) => session)).toEqual(['1', '3']);
    expect([a.followed(), b.followed()]).toEqual([true, true]);
    expect(b.setOverride).toHaveBeenLastCalledWith({ overlays: {}, highlight: ['y'] });
    b.root.notify('view');
    t.flush();
    expect(p.heard.at(-1)).toMatchObject({ type: 'changed', rootId: b.id, session: '3' });
  });

  it('holds nothing when the cleanup closes the session', () => {
    const t = setup();
    const a = fakeRoot('a');
    t.hook.register(a.root);
    const p = t.connect();
    p.yo('1');
    p.highlight(a.id, 'x');
    a.setOverride.mockImplementationOnce(() => p.bye('2'));
    p.yo('2');
    expect(p.sups()).toHaveLength(1);
    expect(a.followed()).toBe(false);
    expect(a.setOverride).toHaveBeenLastCalledWith(null);
  });
});

describe('a devtools session greeting a panel', () => {
  it('sends no sup and holds nothing when it is closed as it follows a root', () => {
    const t = setup();
    const [a, b] = [fakeRoot('a'), fakeRoot('b')];
    t.hook.register(a.root);
    t.hook.register(b.root);
    const p = t.connect();
    a.subscribe.mockImplementationOnce(() => { p.bye('1'); return () => {}; });
    p.yo('1');
    expect(p.heard).toEqual([]);
    expect([a.followed(), b.followed()]).toEqual([false, false]);
  });

  it('greets only the later panel when following a root brings it', () => {
    const t = setup();
    const [a, b] = [fakeRoot('a'), fakeRoot('b')];
    t.hook.register(a.root);
    t.hook.register(b.root);
    const p = t.connect();
    a.subscribe.mockImplementationOnce(() => { p.yo('2'); return () => {}; });
    p.yo('1');
    expect(p.sups()).toEqual([['2', [a.id, b.id]]]);
    expect([a.followed(), b.followed()]).toEqual([true, true]);
    p.close();
    expect([a.followed(), b.followed()]).toEqual([false, false]);
  });

  it('lets go of every root when one cannot be followed', () => {
    const t = setup();
    const [a, b] = [fakeRoot('a'), fakeRoot('b')];
    t.hook.register(a.root);
    t.hook.register(b.root);
    const p = t.connect();
    b.subscribe.mockImplementationOnce(() => { throw new Error('not ready'); });
    p.yo('1');
    expect(reported).toHaveBeenCalledTimes(1);
    reported.mockClear();
    expect(p.sups()).toEqual([]);
    expect([a.followed(), b.followed()]).toEqual([false, false]);
  });

  it('follows and lists a root mounted by one it follows, and leaves out one unmounted', () => {
    const t = setup();
    const [a, b, c] = [fakeRoot('a'), fakeRoot('b'), fakeRoot('c')];
    t.hook.register(a.root);
    const removeB = t.hook.register(b.root);
    a.subscribe.mockImplementationOnce(() => { t.hook.register(c.root); removeB(); return () => {}; });
    const p = t.connect();
    p.yo('1');
    expect(p.sups()).toEqual([['1', [a.id, c.id]]]);
    expect([a, b, c].map((r) => r.followed())).toEqual([true, false, true]);
    expect(p.rootNotices()).toEqual([]);
  });
});

describe('a devtools session hearing roots come and go', () => {
  it('never follows or announces a root another panel already had removed', () => {
    const t = setup();
    const [first, second] = [t.connect(), t.connect()];
    first.yo('1');
    second.yo('2');
    const a = fakeRoot('a');
    // Registering the root again hands over its removal, which the outer call has not returned yet.
    first.panel.onMessage((m) => {
      if (m.type !== 'root-added' || m.root.id !== a.id) return;
      t.hook.register(a.root)();
    });
    t.hook.register(a.root);
    expect(first.rootNotices()).toEqual([`+${a.id}`, `-${a.id}`]);
    expect(second.rootNotices()).toEqual([]);
    expect(a.followed()).toBe(false);
  });

  it('announces a removal before the return its cleanup causes', () => {
    const t = setup();
    const a = fakeRoot('a');
    const remove = t.hook.register(a.root);
    const p = t.connect();
    p.yo('1');
    p.highlight(a.id, 'x');
    a.setOverride.mockImplementationOnce(() => { t.hook.register(a.root); });
    remove();
    expect(p.rootNotices()).toEqual([`-${a.id}`, `+${a.id}`]);
    expect(t.hook.roots().map((r) => r.id)).toEqual([a.id]);
    expect(a.followed()).toBe(true);
  });

  it('announces the roots mounted after one it cannot follow', () => {
    const t = setup();
    const p = t.connect();
    p.yo('1');
    const [bad, good] = [fakeRoot('bad'), fakeRoot('good')];
    bad.subscribe.mockImplementation(() => { throw new Error('not ready'); });
    t.hook.register(bad.root);
    t.hook.register(good.root);
    expect(p.rootNotices()).toEqual([`+${good.id}`]);
    expect(reported).toHaveBeenCalledTimes(1);
    reported.mockClear();
  });
});
