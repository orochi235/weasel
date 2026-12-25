import { describe, it, expect, vi } from 'vitest';
import { portPair, type FakePort } from '../testing/fakePorts';
import { DEVTOOLS_PROTOCOL as PROTOCOL } from '@weasel-js/devtools/protocol';
import { connectDevtools } from '@weasel-js/devtools';
import { isPageMessage, type PanelMessage } from '@weasel-js/devtools/protocol';
import { PORT_PAGE, PORT_PANEL, REPLACED } from '../envelope';
import { createRelay } from './relay';

const P = PROTOCOL;
const yo = { type: 'yo', protocol: P };
const root = (id: string, label = id) => ({ id, label, dimension: '2d' });
const sup = (...roots: ReturnType<typeof root>[]) => ({ type: 'sup', protocol: P, kitVersion: '1', roots });

function setup() {
  const wake = vi.fn();
  const relay = createRelay({ wake });
  /** A content script in `frameId` of `tabId` connecting; returns its end. */
  const page = (tabId: number, frameId = 0): FakePort => {
    const [local, remote] = portPair(PORT_PAGE, { tab: { id: tabId }, frameId });
    relay.connect(remote);
    return local;
  };
  /** A devtools panel for `tabId` connecting; returns its end. */
  const panel = (tabId: number): FakePort => {
    const [local, remote] = portPair(PORT_PANEL);
    relay.connect(remote);
    local.postMessage({ inspect: tabId });
    return local;
  };
  return { relay, wake, page, panel };
}

describe('the background relay', () => {
  it('adds and removes frames for a tagged client and rejects its interrupted read', async () => {
    const { page, panel } = setup();
    const transport = panel(1);
    const main = page(1);
    const client = connectDevtools({
      send: (message) => transport.postMessage(message),
      onMessage(listener) {
        const receive = (message: unknown) => { if (isPageMessage(message)) listener(message); };
        transport.onMessage.addListener(receive);
        return () => transport.onMessage.removeListener(receive);
      },
    });
    const greeting = main.received[0] as Extract<PanelMessage, { type: 'yo' }>;
    main.postMessage({ ...sup(root('main')), session: greeting.session });
    const frame = page(1, 3);
    frame.postMessage({ ...sup(root('child')), session: greeting.session });
    expect(client.state().roots.map(({ id }) => id)).toEqual(['main', 'frame3/child']);
    const pending = client.request('frame3/child', { type: 'get-state' });
    frame.disconnect();
    expect(client.state().roots.map(({ id }) => id)).toEqual(['main']);
    await expect(pending).rejects.toThrow(/frame 3 went/);
    client.close();
  });

  it('routes by tab id, in both directions', () => {
    const { page, panel } = setup();
    const panel1 = panel(1);
    const panel2 = panel(2);
    const page1 = page(1);
    const page2 = page(2);
    panel1.postMessage(yo);
    panel2.postMessage(yo);
    expect(page1.received).toEqual([yo]);
    expect(page2.received).toEqual([yo]);
    page2.postMessage(sup(root('root-1')));
    expect(panel2.received).toEqual([sup(root('root-1'))]);
    expect(panel1.received).toEqual([]);
  });

  it('asks a tab to connect when its panel arrives, and replays the yo the panel sent first', () => {
    const { page, panel, wake } = setup();
    const p = panel(4);
    expect(wake).toHaveBeenCalledWith(4);
    p.postMessage(yo);
    const content = page(4);
    expect(content.received).toEqual([yo]);
    content.postMessage(sup(root('root-1')));
    expect(p.received).toEqual([sup(root('root-1'))]);
  });

  it('asks the tab to connect again on each yo, for content scripts a navigation brought', () => {
    const { panel, wake } = setup();
    const p = panel(4);
    p.postMessage(yo);
    p.postMessage(yo);
    expect(wake.mock.calls).toEqual([[4], [4], [4]]);
  });

  it('says whether a tab has a panel, for a content script that just loaded', () => {
    const { relay, panel } = setup();
    expect(relay.panelOpen(2)).toBe(false);
    const p = panel(2);
    expect(relay.panelOpen(2)).toBe(true);
    expect(relay.panelOpen(3)).toBe(false);
    p.disconnect();
    expect(relay.panelOpen(2)).toBe(false);
  });

  it('replays the yo to a frame that loads while the panel is open', () => {
    const { page, panel } = setup();
    const p = panel(1);
    p.postMessage(yo);
    page(1, 0).postMessage(sup(root('root-1')));
    const late = page(1, 3);
    expect(late.received).toEqual([yo]);
    late.postMessage(sup(root('root-1', 'late')));
    expect(p.received.at(-1)).toEqual({ type: 'root-added', protocol: P, root: root('frame3/root-1', 'late (frame 3)') });
  });

  it('refuses a content script whose port arrives after its tab’s panel closed', () => {
    const { relay, page, panel } = setup();
    const p = panel(3);
    p.disconnect();
    const late = page(3);
    expect(late.closed).toBe(true);
    expect(relay.panelOpen(3)).toBe(false);
    // The tab holds nothing: the next panel's frames start clean.
    const next = panel(3);
    next.postMessage(yo);
    const content = page(3);
    expect(content.received).toEqual([yo]);
  });

  it('refuses a content script on a tab no panel ever inspected', () => {
    const { page } = setup();
    expect(page(5).closed).toBe(true);
  });

  it('says bye to the page when the panel goes, and lets the page go', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const content = page(1);
    p.postMessage({ type: 'yo', protocol: 9 });
    p.disconnect();
    expect(content.received).toEqual([{ type: 'yo', protocol: 9 }, { type: 'bye', protocol: 9 }]);
    expect(content.closed).toBe(true);
  });

  it('names the panel’s session in the bye it sends when the panel goes', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const content = page(1);
    p.postMessage({ type: 'yo', protocol: P, session: 's1' });
    p.disconnect();
    expect(content.received.at(-1)).toEqual({ type: 'bye', protocol: P, session: 's1' });
  });

  it('passes on another session’s sup, which tells the panel it was replaced, and drops the rest of its traffic', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const content = page(1);
    p.postMessage({ type: 'yo', protocol: P, session: 'mine' });
    content.postMessage({ ...sup(root('r')), session: 'mine' });
    content.postMessage({ type: 'result', protocol: P, requestId: 1, result: null, session: 'theirs' });
    content.postMessage({ ...sup(root('r')), session: 'theirs' });
    expect(p.received.map((m) => [(m as { type: string }).type, (m as { session?: string }).session])).toEqual([
      ['sup', 'mine'], ['root-removed', 'mine'], ['sup', 'theirs'],
    ]);
  });

  it('tells the panel a frame’s roots are gone when its content script goes', () => {
    const { page, panel } = setup();
    const p = panel(1);
    p.postMessage(yo);
    const content = page(1);
    content.postMessage(sup(root('root-1'), root('root-2')));
    content.disconnect();
    expect(p.received.slice(1)).toEqual([
      { type: 'root-removed', protocol: P, rootId: 'root-1' },
      { type: 'root-removed', protocol: P, rootId: 'root-2' },
    ]);
    const again = page(1);
    expect(again.received).toEqual([yo]);
  });

  it('tells the panel a frame’s roots are gone when a new content script takes the frame over', () => {
    const { page, panel } = setup();
    const p = panel(1);
    p.postMessage(yo);
    const old = page(1);
    old.postMessage(sup(root('root-1'), root('root-2')));
    const next = page(1);
    expect(old.closed).toBe(true);
    expect(p.received.slice(1)).toEqual([
      { type: 'root-removed', protocol: P, rootId: 'root-1' },
      { type: 'root-removed', protocol: P, rootId: 'root-2' },
    ]);
    next.postMessage(sup(root('root-1', 'again')));
    expect(p.received.at(-1)).toEqual({ type: 'root-added', protocol: P, root: root('root-1', 'again') });
  });

  it('keeps each frame’s roots apart, and routes a request to the frame that owns the root', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const top = page(1, 0);
    const sub = page(1, 7);
    p.postMessage(yo);
    top.postMessage(sup(root('root-1', 'main')));
    sub.postMessage(sup(root('root-1', 'demo')));
    expect(p.received).toEqual([
      sup(root('root-1', 'main')),
      { type: 'root-added', protocol: P, root: root('frame7/root-1', 'demo (frame 7)') },
    ]);

    p.postMessage({ type: 'get-state', protocol: P, requestId: 5, rootId: 'frame7/root-1' });
    expect(sub.received.at(-1)).toEqual({ type: 'get-state', protocol: P, requestId: 5, rootId: 'root-1' });
    expect(top.received).toEqual([yo]);

    sub.postMessage({ type: 'changed', protocol: P, rootId: 'root-1', areas: { scene: 2 } });
    expect(p.received.at(-1)).toEqual({ type: 'changed', protocol: P, rootId: 'frame7/root-1', areas: { scene: 2 } });
  });

  it('answers the requests a frame had not answered when it goes, and only that frame’s', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const top = page(1, 0);
    const sub = page(1, 7);
    p.postMessage(yo);
    top.postMessage(sup(root('root-1')));
    sub.postMessage(sup(root('root-1')));
    const ask = (requestId: number, rootId: string) =>
      p.postMessage({ type: 'get-state', protocol: P, requestId, rootId });
    ask(1, 'root-1');
    ask(2, 'frame7/root-1');
    ask(3, 'frame7/root-1');
    sub.postMessage({ type: 'result', protocol: P, requestId: 2, result: null });
    const before = p.received.length;
    sub.disconnect();
    expect(p.received.slice(before)).toEqual([
      { type: 'error', protocol: P, requestId: 3, message: 'weasel devtools: frame 7 went before it answered' },
      { type: 'root-removed', protocol: P, rootId: 'frame7/root-1' },
    ]);
    const replaced = p.received.length;
    page(1, 0);
    expect(p.received.slice(replaced)).toEqual([
      { type: 'error', protocol: P, requestId: 1, message: 'weasel devtools: frame 0 went before it answered' },
      { type: 'root-removed', protocol: P, rootId: 'root-1' },
    ]);
  });

  it('tells a panel another took its place for the tab, and stops hearing it', () => {
    const { page, panel } = setup();
    const first = panel(1);
    const content = page(1);
    const second = panel(1);
    expect(first.received).toEqual([REPLACED]);
    first.postMessage(yo);
    expect(content.received).toEqual([]);
    first.disconnect();
    second.postMessage(yo);
    expect(content.received).toEqual([yo]);
    expect(content.closed).toBe(false);
  });

  it('says bye for the replaced panel’s session, and keeps the frames for the panel that replaced it', () => {
    const { page, panel } = setup();
    const first = panel(1);
    const content = page(1);
    first.postMessage({ type: 'yo', protocol: P, session: 'old' });
    content.postMessage({ ...sup(root('r')), session: 'old' });
    const second = panel(1);
    expect(content.received).toEqual([
      { type: 'yo', protocol: P, session: 'old' },
      { type: 'bye', protocol: P, session: 'old' },
    ]);
    expect(content.closed).toBe(false);
    // The second panel has not said yo: nothing the page says reaches it, the old session's roots included.
    content.postMessage({ type: 'root-added', protocol: P, root: root('s'), session: 'old' });
    expect(second.received).toEqual([]);
    second.postMessage({ type: 'yo', protocol: P, session: 'new' });
    content.postMessage({ ...sup(root('r')), session: 'new' });
    expect(second.received).toEqual([{ ...sup(root('r')), session: 'new' }]);
  });

  it.each(['before', 'after'] as const)(
    'drops a replaced panel’s late sup that arrives %s the new panel’s yo, with another frame greeted',
    (when) => {
      const { page, panel } = setup();
      const first = panel(1);
      const fast = page(1, 0);
      const slow = page(1, 4);
      first.postMessage({ type: 'yo', protocol: P, session: 'old' });
      const second = panel(1);
      const late = () => slow.postMessage({ ...sup(root('s')), session: 'old' });
      if (when === 'before') late();
      second.postMessage({ type: 'yo', protocol: P, session: 'new' });
      fast.postMessage({ ...sup(root('f')), session: 'new' });
      if (when === 'after') late();
      expect(second.received).toEqual([{ ...sup(root('f')), session: 'new' }]);
      // A session the relay never issued is still another panel taking the page.
      fast.postMessage({ ...sup(root('f')), session: 'in-page' });
      expect(second.received.at(-1)).toMatchObject({ type: 'sup', session: 'in-page' });
    },
  );

  it('tells a tagged client a replaced panel’s late sup is not a takeover', () => {
    const { page, panel } = setup();
    const first = panel(1);
    const top = page(1, 0);
    const sub = page(1, 2);
    first.postMessage({ type: 'yo', protocol: P, session: 'old' });
    const transport = panel(1);
    const client = connectDevtools({
      send: (message) => transport.postMessage(message),
      onMessage(listener) {
        const receive = (message: unknown) => { if (isPageMessage(message)) listener(message); };
        transport.onMessage.addListener(receive);
        return () => transport.onMessage.removeListener(receive);
      },
    });
    const greeting = top.received.at(-1) as Extract<PanelMessage, { type: 'yo' }>;
    top.postMessage({ ...sup(root('main')), session: greeting.session });
    sub.postMessage({ ...sup(root('child')), session: 'old' });
    expect(client.state()).toMatchObject({ status: 'connected', error: null });
    client.close();
  });

  it('stops waiting on a request about a root the page says went, which the page never answers', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const top = page(1);
    p.postMessage(yo);
    top.postMessage(sup(root('root-1'), root('root-2')));
    const ask = (requestId: number, rootId: string) => p.postMessage({ type: 'get-state', protocol: P, requestId, rootId });
    ask(1, 'root-1');
    ask(2, 'root-2');
    top.postMessage({ type: 'root-removed', protocol: P, rootId: 'root-1' });
    top.postMessage(sup());
    const before = p.received.length;
    top.disconnect();
    expect(p.received.slice(before).filter((m) => (m as { type: string }).type === 'error')).toEqual([]);
  });

  it('sends a panel that replaced another no answer for the requests the other asked', () => {
    const { page, panel } = setup();
    const first = panel(1);
    const top = page(1);
    first.postMessage(yo);
    top.postMessage(sup(root('root-1')));
    first.postMessage({ type: 'get-state', protocol: P, requestId: 5, rootId: 'root-1' });
    const second = panel(1);
    const before = second.received.length;
    top.disconnect();
    expect(second.received.slice(before).filter((m) => (m as { type: string }).type === 'error')).toEqual([]);
  });

  it('answers a request for a frame that is not there with an error', () => {
    const { page, panel } = setup();
    const p = panel(1);
    page(1);
    p.postMessage({ type: 'get-state', protocol: P, requestId: 3, rootId: 'frame9/root-1' });
    expect(p.received).toEqual([
      { type: 'error', protocol: P, requestId: 3, message: 'weasel devtools: no frame 9 in this tab' },
    ]);
  });

  it('drops a panel that never says which tab it inspects', () => {
    const { relay, page, panel } = setup();
    panel(1);
    const content = page(1);
    const [local, remote] = portPair(PORT_PANEL);
    relay.connect(remote);
    local.postMessage(yo);
    expect(content.received).toEqual([]);
  });
});

describe('a malformed message', () => {
  it.each([
    null,
    { type: 'sup', protocol: P, kitVersion: '1', roots: 5 },
    { type: 'root-added', protocol: P },
    { type: 'result', protocol: P },
  ])('from a page, %j, is dropped', (m) => {
    const { page, panel } = setup();
    const devtools = panel(1);
    const content = page(1, 2);
    devtools.postMessage(yo);
    expect(() => content.postMessage(m)).not.toThrow();
    expect(devtools.received).toEqual([]);
  });

  it.each([
    null,
    { type: 'get-node', protocol: P, requestId: 1 },
    { type: 'select', protocol: P, requestId: 1, rootId: 'r', ids: 'r' },
  ])('from a panel, %j, is dropped', (m) => {
    const { page, panel } = setup();
    const devtools = panel(1);
    const content = page(1);
    expect(() => devtools.postMessage(m)).not.toThrow();
    expect(content.received).toEqual([]);
  });
});

describe('a tab whose frames answer differently', () => {
  const ver = (kitVersion: string, ...roots: ReturnType<typeof root>[]) => ({ type: 'sup', protocol: P, kitVersion, roots });
  /** A client over the panel's port. */
  function client(transport: FakePort) {
    return connectDevtools({
      send: (message) => transport.postMessage(message),
      onMessage(listener) {
        const receive = (message: unknown) => { if (isPageMessage(message)) listener(message); };
        transport.onMessage.addListener(receive);
        return () => transport.onMessage.removeListener(receive);
      },
    });
  }
  const sessionOf = (port: FakePort) =>
    ([...port.received].reverse().find((m) => (m as { type?: string }).type === 'yo') as { session?: string }).session;

  it('names every greeted frame’s version once, in frame order, whichever answers first, and again when one goes', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const top = page(1, 0);
    const sub = page(1, 5);
    p.postMessage(yo);
    sub.postMessage(ver('2.0.0', root('b')));
    top.postMessage(ver('1.0.0', root('a')));
    expect(p.received).toEqual([
      ver('2.0.0', root('frame5/b', 'b (frame 5)')),
      ver('1.0.0, 2.0.0', root('a'), root('frame5/b', 'b (frame 5)')),
    ]);
    top.disconnect();
    expect(p.received.slice(2)).toEqual([
      { type: 'root-removed', protocol: P, rootId: 'a' },
      ver('2.0.0', root('frame5/b', 'b (frame 5)')),
    ]);
  });

  it('adds a frame whose version is already named as root-added', () => {
    const { page, panel } = setup();
    const p = panel(1);
    p.postMessage(yo);
    page(1, 0).postMessage(ver('1.0.0', root('a')));
    page(1, 2).postMessage(ver('1.0.0', root('b')));
    expect(p.received.at(-1)).toEqual({ type: 'root-added', protocol: P, root: root('frame2/b', 'b (frame 2)') });
  });

  it('serves an untagged frame beside a tagged one: its answers and root events reach a tagged client', async () => {
    const { page, panel } = setup();
    const transport = panel(1);
    const top = page(1, 0);
    const old = page(1, 6);
    const c = client(transport);
    top.postMessage({ ...sup(root('a')), session: sessionOf(top) });
    old.postMessage(sup(root('b')));
    expect(c.state().roots.map(({ id }) => id)).toEqual(['a', 'frame6/b']);
    const pending = c.request('frame6/b', { type: 'get-state' });
    const asked = old.received.at(-1) as { requestId: number };
    old.postMessage({ type: 'result', protocol: P, requestId: asked.requestId, result: 'old' });
    await expect(pending).resolves.toBe('old');
    old.postMessage({ type: 'root-added', protocol: P, root: root('c') });
    expect(c.state().roots.map(({ id }) => id)).toEqual(['a', 'frame6/b', 'frame6/c']);
    c.close();
  });

  it('drops a tagging frame’s untagged traffic, which is another untagged panel’s', () => {
    const { page, panel } = setup();
    const p = panel(1);
    const top = page(1, 0);
    p.postMessage({ type: 'yo', protocol: P, session: 's' });
    top.postMessage({ ...sup(root('a')), session: 's' });
    top.postMessage({ type: 'root-added', protocol: P, root: root('x') });
    expect(p.received).toEqual([{ ...sup(root('a')), session: 's' }]);
  });

  it('ends only the frame that refuses the panel, and keeps the rest inspectable', () => {
    const { page, panel } = setup();
    const transport = panel(1);
    const top = page(1, 0);
    const sub = page(1, 4);
    const c = client(transport);
    const session = sessionOf(top);
    top.postMessage({ ...sup(root('a')), session });
    sub.postMessage({ ...sup(root('b')), session });
    sub.postMessage({ type: 'error', protocol: P, requestId: null, message: 'protocol mismatch', session });
    expect(c.state()).toMatchObject({ status: 'connected', error: null });
    expect(c.state().roots.map(({ id }) => id)).toEqual(['a']);
    c.close();
  });

  it('passes a refusal on once every frame with a hook has refused, and none is greeted', () => {
    const { relay, page, panel } = setup();
    const p = panel(1);
    const top = page(1, 0);
    const sub = page(1, 4);
    p.postMessage(yo);
    relay.hooks(1, [0, 4]);
    const refusal = (message: string) => ({ type: 'error', protocol: P, requestId: null, message });
    sub.postMessage(refusal('sub refused'));
    expect(p.received).toEqual([]);
    top.postMessage(refusal('top refused'));
    expect(p.received).toEqual([refusal('top refused')]);
  });

  it('passes a refusal on when the last frame with a hook that had not answered goes', () => {
    const { relay, page, panel } = setup();
    const p = panel(1);
    const top = page(1, 0);
    const sub = page(1, 4);
    p.postMessage(yo);
    relay.hooks(1, [0, 4]);
    sub.postMessage({ type: 'error', protocol: P, requestId: null, message: 'refused' });
    top.disconnect();
    expect(p.received).toEqual([{ type: 'error', protocol: P, requestId: null, message: 'refused' }]);
  });

  it('greets again a connected frame whose hook came after its yo, and no frame that answered', () => {
    const { relay, page, panel } = setup();
    const p = panel(1);
    const top = page(1, 0);
    const late = page(1, 3);
    p.postMessage(yo);
    top.postMessage(sup(root('a')));
    relay.hooks(1, [0]);
    expect(late.received).toEqual([yo]);
    relay.hooks(1, [0, 3]);
    expect(late.received).toEqual([yo, yo]);
    expect(top.received).toEqual([yo]);
    late.postMessage(sup(root('b')));
    expect(p.received.at(-1)).toEqual({ type: 'root-added', protocol: P, root: root('frame3/b', 'b (frame 3)') });
  });

  it('hears of hooks in a tab it holds nothing for without keeping it', () => {
    const { relay } = setup();
    relay.hooks(8, [0]);
    expect(relay.panelOpen(8)).toBe(false);
  });
});
