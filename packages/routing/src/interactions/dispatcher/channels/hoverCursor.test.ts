import { createPaintedCursorState } from '@weasel-js/cursor';
import { describe, expect, it, vi } from 'vitest';
import { holdSurface, type DispatchCore } from '../dispatchCore';
import type { InputEvent } from '../routes/matcher';
import { hoverCursorInput } from './hoverCursor';

function setup(painted?: ReturnType<typeof createPaintedCursorState>) {
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 100 });
  let held = 0;
  let routed = 'A';
  let showHandle = true;
  let onDispatch: (() => void) | undefined;
  const actions: unknown[] = [];
  const setLive = vi.fn();
  const sent: { view: string; event: InputEvent }[] = [];
  const dispatcher = { inFlight: () => new Map(), inFlightCursor: () => null, resolveOnly: () => null };
  const core = {
    canvas,
    dispatcherNow: () => dispatcher,
    ctxNow: () => ({ actions: { list: () => actions }, entriesById: new Map(), hotkeyStack: [], trace: { recording: () => true, setLive } }),
    target: () => ({
      id: routed, dispatcher,
      affordanceAt: () => showHandle ? { kind: 'handle:min-min', cursor: 'copy' } : null,
    }),
    toCanvasLocal: (x: number, y: number) => x === 90 ? null : ({ x, y }),
    toWorld: (x: number, y: number) => x === 90 ? null : ({ x: routed === 'B' ? x - 100 : x, y }),
    routeAt: (_pointerId: number | null, x: number) => { routed = x < 100 ? 'A' : 'B'; },
    routedView: () => routed,
    setRoutedView: (id: string) => { routed = id; },
    saveRoute: () => ({ id: routed, dispatcher }),
    restoreRoute: (view: { id: string }) => { routed = view.id; return true; },
    dispatch: (event: InputEvent) => { sent.push({ view: routed, event }); onDispatch?.(); return onDispatch ? 'handled' : 'unhandled'; },
    disposed: () => false,
  } as unknown as DispatchCore;
  const input = hoverCursorInput(core, {
    paintedCursor: () => painted, pointersHeld: () => held, dispatchers: () => [],
  });
  /** The event `type`, as the canvas hears it. */
  const pointer = (type: string, clientX: number, pointerId = 1, shiftKey = false, pointerType = 'mouse') => {
    const e = new PointerEvent(type, { clientX, pointerId, shiftKey, pointerType });
    e.composedPath = () => [canvas];
    return e;
  };
  return {
    canvas, input, sent, pointer, setLive,
    begin: () => { held++; },
    end: () => { held--; },
    hideHandle: () => { showHandle = false; },
    handleHover: (run: () => void) => { onDispatch = run; },
    route: (view: string) => { routed = view; },
    /** Binds an action to a hover under a press. */
    hearHeld: () => {
      actions.push({
        id: 'held', label: 'Held', defaultBinding: [{ spec: { kind: 'hover', held: true } }],
        invoker: { timing: 'instant', run: () => {} },
      });
    },
  };
}

describe('hoverCursorInput', () => {
  it('clears the painted position when the next point cannot map to the canvas', () => {
    const painted = createPaintedCursorState();
    painted.setBase({ kind: 'painted', glyph: 'brush', angle: 0, worldRadius: 5 });
    const { input, pointer, hideHandle } = setup(painted);
    hideHandle();
    input.moved(pointer('pointermove', 10));
    expect(painted.current()?.at).toEqual({ x: 10, y: 0 });
    input.moved(pointer('pointermove', 90));
    expect(painted.current()).toBeNull();
  });

  it('withdraws the cursor and prediction at an unmappable point', () => {
    const { canvas, input, pointer, setLive } = setup();
    input.moved(pointer('pointermove', 10));
    expect(canvas.style.cursor).toBe('copy');
    expect(setLive).toHaveBeenLastCalledWith(expect.any(Function));
    input.moved(pointer('pointermove', 90));
    expect(canvas.style.cursor).toBe('');
    expect(setLive).toHaveBeenLastCalledWith(null);
  });

  it('samples cursor affordances after a handled hover changes them', () => {
    const { canvas, input, pointer, handleHover, hideHandle } = setup();
    handleHover(hideHandle);
    input.moved(pointer('pointermove', 10));
    expect(canvas.style.cursor).toBe('');
  });

  it('uses the exit event modifier at the last mapped hover position', () => {
    const { input, sent, pointer } = setup();
    input.moved(pointer('pointermove', 10));
    input.onLeave(pointer('pointerleave', 210, 1, true));
    expect(sent.at(-1)?.event).toMatchObject({ off: true, shiftKey: true, clientX: 10 });
  });

  it('ends the outer hover on a captured move over a nested surface', () => {
    const { canvas, input, sent, pointer, begin } = setup();
    const child = document.createElement('canvas');
    canvas.append(child);
    document.body.append(canvas);
    const release = holdSurface(child, { pointer: true });
    const hit = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => child });
    try {
      input.moved(pointer('pointermove', 10));
      canvas.hasPointerCapture = () => true;
      begin();
      input.moved(pointer('pointermove', 20));
      expect(sent.at(-1)).toMatchObject({ view: 'A', event: { off: true } });
    } finally {
      if (hit) Object.defineProperty(document, 'elementFromPoint', hit);
      else Reflect.deleteProperty(document, 'elementFromPoint');
      release();
      canvas.remove();
    }
  });

  it('samples a held pointer’s last move in its own view at exit', () => {
    const { input, sent, pointer, begin, route } = setup();
    input.moved(pointer('pointermove', 10));
    begin();
    input.moved(pointer('pointermove', 80));
    route('B');
    input.onLeave(pointer('pointerleave', 210));
    expect(sent.at(-1)).toMatchObject({ view: 'A', event: { off: true, clientX: 80 } });
  });

  it('settles the last hover when the fallback pointer is held in another view', () => {
    const { input, sent, pointer, begin, route } = setup();
    route('B');
    input.moved(pointer('pointermove', 130, 2));
    route('A');
    input.moved(pointer('pointermove', 10));
    begin();
    input.onLeave(pointer('pointerleave', 210));
    expect(sent.at(-1)).toMatchObject({ view: 'A', event: { off: true, crossed: true } });
  });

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
  it('clears a lone touch contact’s hover on blur', () => {
    const { input, sent, pointer } = setup();
    input.moved(pointer('pointermove', 10, 1, false, 'touch'));
    input.blurred();
    expect(sent.at(-1)).toMatchObject({ view: 'A', event: { off: true } });
  });

  it('drops a blurred touch contact without losing a resting mouse hover', () => {
    const { input, sent, pointer, begin } = setup();
    input.moved(pointer('pointermove', 10));
    begin();
    input.moved(pointer('pointermove', 20, 2, false, 'touch'));
    input.blurred();
    expect(sent).toHaveLength(1);
    input.onLeave(pointer('pointerleave', 210));
    expect(sent.at(-1)).toMatchObject({ view: 'A', event: { off: true, clientX: 10 } });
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
    const { canvas, input, sent, pointer, begin, hearHeld } = setup();
    hearHeld();
    document.body.append(canvas);
    const move = (on: Element, clientX: number): void => {
      on.addEventListener('pointermove', (e) => { input.moved(e as PointerEvent); }, { once: true });
      on.dispatchEvent(new PointerEvent('pointermove', { clientX, pointerId: 1, buttons: 1 }));
    };
    try {
      input.moved(pointer('pointermove', 10, 2));
      begin();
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
