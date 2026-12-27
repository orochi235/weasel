import { describe, expect, it, vi } from 'vitest';
import { openChannel } from './channel';
import type { FromFrame, ToFrame } from './messages';

function pair() {
  const { port1, port2 } = new MessageChannel();
  return { shell: openChannel<FromFrame, ToFrame>(port1), frame: openChannel<ToFrame, FromFrame>(port2) };
}

describe('openChannel', () => {
  it('delivers typed messages both ways', async () => {
    const { shell, frame } = pair();
    const toFrame = vi.fn();
    const toShell = vi.fn();
    frame.on(toFrame);
    shell.on(toShell);
    shell.send({ type: 'inputs', config: { n: 1 } });
    frame.send({ type: 'setState', state: 2, seq: 1 });
    await vi.waitFor(() => {
      expect(toFrame).toHaveBeenCalledWith({ type: 'inputs', config: { n: 1 } });
      expect(toShell).toHaveBeenCalledWith({ type: 'setState', state: 2, seq: 1 });
    });
  });

  it('reports a message from another protocol version instead of delivering it', async () => {
    const { port1, port2 } = new MessageChannel();
    const onMismatch = vi.fn();
    const received = vi.fn();
    openChannel(port1, { onMismatch }).on(received);
    port2.postMessage({ v: 999, msg: { type: 'a11y.run', id: 'a' } });
    port2.start();
    await vi.waitFor(() => expect(onMismatch).toHaveBeenCalledWith({ reason: 'version', version: 999 }));
    expect(received).not.toHaveBeenCalled();
  });

  it('reports data that is not an envelope instead of delivering it', async () => {
    const { port1, port2 } = new MessageChannel();
    const onMismatch = vi.fn();
    const received = vi.fn();
    openChannel(port1, { onMismatch }).on(received);
    port2.postMessage({ v: 1 });
    port2.postMessage('hello');
    port2.start();
    await vi.waitFor(() =>
      expect(onMismatch.mock.calls).toEqual([[{ reason: 'not-an-envelope' }], [{ reason: 'not-an-envelope' }]]),
    );
    expect(received).not.toHaveBeenCalled();
  });

  it('stops delivering after an unsubscribe', async () => {
    const { shell, frame } = pair();
    const fn = vi.fn();
    const still = vi.fn();
    const off = frame.on(fn);
    frame.on(still);
    off();
    shell.send({ type: 'a11y.run', id: 'a' });
    // A port delivers in order, so once a listener still subscribed has the message, so would fn.
    await vi.waitFor(() => expect(still).toHaveBeenCalled());
    expect(fn).not.toHaveBeenCalled();
  });
});

it('releases remaining subscribers when a listener closes the channel', async () => {
  const { shell, frame } = pair();
  const close = vi.fn(() => frame.close());
  const later = vi.fn();
  frame.on(close);
  frame.on(later);
  shell.send({ type: 'inputs', config: {} });
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(later).not.toHaveBeenCalled();
  shell.close();
});
