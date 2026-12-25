import { renderHook } from '@testing-library/react';
import { createClockRegistry } from '@weasel-js/clock';
import { describe, expect, it, vi } from 'vitest';
import { type PresentationState, usePresentationMessages } from './presentationMessages';

const ORIGIN = 'https://lab.example';

/** A lab's window inside a frame: `parent` is the page around it. */
function framed() {
  let listener: ((event: MessageEvent) => void) | null = null;
  const host = { postMessage: vi.fn() };
  const view = {
    parent: host,
    location: { origin: ORIGIN },
    postMessage: vi.fn(),
    addEventListener: (_: string, l: (event: MessageEvent) => void) => {
      listener = l;
    },
    removeEventListener: () => {
      listener = null;
    },
  };
  const send = (source: unknown, data: unknown) =>
    listener?.({ source, origin: ORIGIN, data } as MessageEvent);
  const states = (to: { postMessage: ReturnType<typeof vi.fn> }) =>
    to.postMessage.mock.calls
      .map(([data]) => data as PresentationState)
      .filter((d) => d.type === 'labkit:state');
  return { host, view: view as unknown as Window, own: view, send, states };
}

describe('usePresentationMessages in a frame', () => {
  it('answers a query from the lab’s own window there, and the page’s to the page', () => {
    const w = framed();
    const clocks = createClockRegistry(null);
    renderHook(() => usePresentationMessages(true, w.view, clocks, 't1', false, {}));
    expect(w.states(w.host)).toHaveLength(1);
    expect(w.states(w.own)).toHaveLength(0);

    w.send(w.view, { type: 'labkit:query' });
    expect(w.states(w.own)).toHaveLength(1);
    expect(w.states(w.host)).toHaveLength(1);

    w.send(w.host, { type: 'labkit:query' });
    expect(w.states(w.host)).toHaveLength(2);
    expect(w.states(w.own)).toHaveLength(1);
  });

  it('answers the page around it alone while its own window has said nothing', () => {
    const w = framed();
    const clocks = createClockRegistry(null);
    renderHook(() => usePresentationMessages(true, w.view, clocks, 't1', false, {}));
    w.send(w.host, { type: 'labkit:query' });
    expect(w.states(w.host)).toHaveLength(2);
    expect(w.states(w.own)).toHaveLength(0);
  });
});
