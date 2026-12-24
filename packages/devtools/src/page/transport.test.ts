import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createDevtoolsHook } from './hook';
import { DEVTOOLS_PROTOCOL, type PageMessage, type PanelMessage } from './protocol';
import {
  createInPageTransports, createWindowPageTransport, createWindowPanelTransport, DEVTOOLS_ENVELOPE, isDevtoolsEnvelope,
  type DevtoolsEnvelope, type PageTransport, type PanelTransport,
} from './transport';

const yo: PanelMessage = { type: 'yo', protocol: DEVTOOLS_PROTOCOL };

/** Until everything posted so far has arrived: jsdom delivers posts in order. */
const posted = (): Promise<void> => new Promise((resolve) => {
  const mark = crypto.randomUUID();
  const listen = (e: MessageEvent): void => {
    if (e.data !== mark) return;
    window.removeEventListener('message', listen);
    resolve();
  };
  window.addEventListener('message', listen);
  window.postMessage(mark, '*');
});

const kinds: [string, () => { page: PageTransport; panel: PanelTransport }][] = [
  ['in-page', createInPageTransports],
  ['window', () => ({ page: createWindowPageTransport(), panel: createWindowPanelTransport() })],
];

describe.each(kinds)('the %s transport', (_kind, create) => {
  const reported = vi.spyOn(console, 'error');
  beforeEach(() => { reported.mockReset().mockImplementation(() => {}); });
  afterEach(() => { reported.mockReset(); });

  it('calls a listener subscribed twice once per message, until both subscriptions end', async () => {
    const { page, panel } = create();
    const listener = vi.fn();
    const first = page.onMessage(listener);
    const second = page.onMessage(listener);
    panel.send(yo);
    await posted();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(yo);
    first();
    first();
    panel.send(yo);
    await posted();
    expect(listener).toHaveBeenCalledTimes(2);
    second();
    panel.send(yo);
    await posted();
    expect(listener).toHaveBeenCalledTimes(2);
    const again = page.onMessage(listener);
    panel.send(yo);
    await posted();
    expect(listener).toHaveBeenCalledTimes(3);
    again();
  });

  it('calls the listeners after one that throws', async () => {
    const { page, panel } = create();
    const listener = vi.fn();
    const offs = [page.onMessage(() => { throw new Error('mine'); }), page.onMessage(listener)];
    panel.send(yo);
    await posted();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(reported).toHaveBeenCalledTimes(1);
    for (const off of offs) off();
  });
});

describe('a window message', () => {
  it('is typed as unchecked where it is heard, and as its side’s own where it is sent', () => {
    expectTypeOf<Parameters<Parameters<PanelTransport['onMessage']>[0]>[0]>().toBeUnknown();
    expectTypeOf<Parameters<Parameters<PageTransport['onMessage']>[0]>[0]>().toBeUnknown();
    expectTypeOf<Extract<DevtoolsEnvelope, { side: 'page' }>['message']>().toEqualTypeOf<PageMessage>();
    expectTypeOf<{ source: typeof DEVTOOLS_ENVELOPE; side: 'page'; message: PanelMessage }>().not.toExtend<DevtoolsEnvelope>();
    const data: unknown = { source: DEVTOOLS_ENVELOPE, side: 'page', message: {} };
    if (isDevtoolsEnvelope(data)) expectTypeOf(data.message).toBeUnknown();
  });

  it('that is malformed still reaches the page, which answers it with an error', async () => {
    const close = createDevtoolsHook().connect(createWindowPageTransport());
    const panel = createWindowPanelTransport();
    const heard: unknown[] = [];
    const off = panel.onMessage((m) => heard.push(m));
    panel.send({ type: 'get-node', protocol: DEVTOOLS_PROTOCOL, requestId: 4, session: 's' } as unknown as PanelMessage);
    await posted();
    await posted();
    expect(heard).toEqual([expect.objectContaining({ type: 'error', requestId: 4, session: 's' })]);
    off();
    close();
  });
});
