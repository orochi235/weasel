import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEVTOOLS_PROTOCOL, type PanelMessage } from './protocol';
import {
  createInPageTransports, createWindowPageTransport, createWindowPanelTransport, type PageTransport, type PanelTransport,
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
