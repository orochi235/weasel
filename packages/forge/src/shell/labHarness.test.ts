import { afterEach, expect, it, vi } from 'vitest';
import { PORT_HANDOFF } from '../protocol/messages';
import { connectFrame } from './labHarness';

afterEach(() => {
  vi.restoreAllMocks();
});

it('throws when no view answers this hello, though an earlier one was handed a port', () => {
  const iframe = document.createElement('iframe');
  document.body.append(iframe);
  try {
    const win = iframe.contentWindow as Window;
    vi.spyOn(win, 'postMessage').mockImplementation(() => {});
    const { port1 } = new MessageChannel();
    win.postMessage({ type: PORT_HANDOFF }, '*', [port1]);
    expect(() => connectFrame(iframe)).toThrow('FrameView handed off no port');
    port1.close();
  } finally {
    iframe.remove();
  }
});
