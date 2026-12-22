import { describe, expect, it, vi } from 'vitest';
import type { DispatchCore } from '../dispatchCore';
import type { InputEvent } from '../matcher';
import { hoverCursorInput } from './hoverCursor';

function setup() {
  const canvas = document.createElement('canvas');
  let held = 0;
  let routed = 'A';
  let showHandle = true;
  const sent: { view: string; event: InputEvent }[] = [];
  const dispatcher = { inFlight: () => new Map(), inFlightCursor: () => null, resolveOnly: () => null };
  const core = {
    canvas,
    dispatcherNow: () => dispatcher,
    ctxNow: () => ({ actions: { list: () => [] }, entriesById: new Map(), hotkeyStack: [] }),
    target: () => ({
      affordanceAt: () => showHandle ? { kind: 'handle:min-min', cursor: 'copy' } : null,
    }),
    toWorld: (x: number, y: number) => ({ x: routed === 'B' ? x - 100 : x, y }),
    routeAt: (_pointerId: number | null, x: number) => { routed = x < 100 ? 'A' : 'B'; },
    routedView: () => routed,
    setRoutedView: (id: string) => { routed = id; },
    dispatch: (event: InputEvent) => { sent.push({ view: routed, event }); return 'unhandled'; },
    disposed: () => false,
  } as unknown as DispatchCore;
  const input = hoverCursorInput(core, {
    paintedCursor: () => undefined, pointersHeld: () => held, dispatchers: () => [],
  });
  const pointer = (type: string, clientX: number, pointerId = 1) => new PointerEvent(type, { clientX, pointerId });
  return {
    canvas, input, sent, pointer,
    begin: () => { held++; },
    end: () => { held--; },
    hideHandle: () => { showHandle = false; },
  };
}

describe('hoverCursorInput', () => {
  it('releases an unheard drag into the view at the release point', () => {
    const { input, sent, pointer, begin, end } = setup();
    input.moved(pointer('pointermove', 10));
    begin();
    input.moved(pointer('pointermove', 130));
    end();
    input.released(pointer('pointerup', 130));
    expect(sent.at(-1)).toMatchObject({ view: 'A', event: { off: true, crossed: true, clientX: 10 } });
    input.onLeave(pointer('pointerleave', 130));
  });

  it('hit-tests again after state changes before the delayed release refresh', () => {
    vi.useFakeTimers();
    try {
      const { canvas, input, pointer, begin, end, hideHandle } = setup();
      input.moved(pointer('pointermove', 10));
      begin();
      input.moved(pointer('pointermove', 20));
      end();
      input.released(pointer('pointerup', 20));
      hideHandle();
      vi.runAllTimers();
      expect(canvas.style.cursor).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });
  it('keeps the resting hover through another pointer’s release and leave', () => {
    vi.useFakeTimers();
    try {
      const { canvas, input, pointer } = setup();
      input.moved(pointer('pointermove', 10));
      input.released(pointer('pointerup', 130, 2));
      input.onLeave(pointer('pointerleave', 130, 2));
      vi.runAllTimers();
      expect(canvas.style.cursor).toBe('copy');
    } finally {
      vi.useRealTimers();
    }
  });
});
