import { describe, expect, it, vi } from 'vitest';
import type { DispatchCore } from '../dispatchCore';
import type { InputEvent } from '../matcher';
import { hoverCursorInput } from './hoverCursor';

function setup() {
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 100 });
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
    saveRoute: () => ({ id: routed, dispatcher }),
    restoreRoute: (view: { id: string }) => { routed = view.id; return true; },
    dispatch: (event: InputEvent) => { sent.push({ view: routed, event }); return 'unhandled'; },
    disposed: () => false,
  } as unknown as DispatchCore;
  const input = hoverCursorInput(core, {
    paintedCursor: () => undefined, pointersHeld: () => held, dispatchers: () => [],
  });
  /** The event `type`, as the canvas hears it. */
  const pointer = (type: string, clientX: number, pointerId = 1) => {
    const e = new PointerEvent(type, { clientX, pointerId });
    e.composedPath = () => [canvas];
    return e;
  };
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

  it('keeps the resting hover while a held pointer that left moves outside, and hears that one again once back', () => {
    const { canvas, input, sent, pointer } = setup();
    document.body.append(canvas);
    const move = (on: Element, clientX: number): void => {
      on.addEventListener('pointermove', (e) => { input.moved(e as PointerEvent); }, { once: true });
      on.dispatchEvent(new PointerEvent('pointermove', { clientX, pointerId: 1, buttons: 1 }));
    };
    try {
      input.moved(pointer('pointermove', 10, 2));
      input.onLeave(new PointerEvent('pointerleave', { clientX: 130, pointerId: 1, buttons: 1 }));
      const before = sent.length;
      move(document.body, 150);
      expect(sent.length).toBe(before);
      move(canvas, 40);
      expect(sent.at(-1)!.event).toMatchObject({ kind: 'hover', clientX: 40 });
    } finally {
      canvas.remove();
    }
  });
});
