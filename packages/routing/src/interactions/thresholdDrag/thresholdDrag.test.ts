import { afterEach, describe, expect, it, vi } from 'vitest';
import { DRAG_THRESHOLD_PX } from '@weasel-js/gestures';
import { startThresholdDrag } from './thresholdDrag';
import { openPointerSession } from '../pointerSession';

interface FakeReactPointer {
  clientX: number;
  clientY: number;
  pointerId: number;
  currentTarget: HTMLElement;
}

function makeStart(x = 100, y = 100): FakeReactPointer & { _capturedId?: number; _releasedId?: number } {
  const target = document.createElement('div');
  let capturedId: number | undefined;
  let releasedId: number | undefined;
  (target as unknown as { setPointerCapture: (id: number) => void }).setPointerCapture = (id: number) => { capturedId = id; };
  (target as unknown as { releasePointerCapture: (id: number) => void }).releasePointerCapture = (id: number) => { releasedId = id; };
  return {
    clientX: x,
    clientY: y,
    pointerId: 1,
    currentTarget: target,
    get _capturedId() { return capturedId; },
    get _releasedId() { return releasedId; },
  };
}

function fireMove(x: number, y: number) {
  const ev = new Event('pointermove') as PointerEvent;
  Object.assign(ev, { clientX: x, clientY: y, pointerId: 1 });
  document.dispatchEvent(ev);
}

function fireMoveAs(pointerId: number, x: number, y: number) {
  const ev = new Event('pointermove') as PointerEvent;
  Object.assign(ev, { clientX: x, clientY: y, pointerId });
  document.dispatchEvent(ev);
}

function fireUp(x: number, y: number) {
  const ev = new Event('pointerup') as PointerEvent;
  Object.assign(ev, { clientX: x, clientY: y, pointerId: 1 });
  document.dispatchEvent(ev);
}

function fireCancel(pointerId = 1) {
  const ev = new Event('pointercancel') as PointerEvent;
  Object.assign(ev, { pointerId });
  document.dispatchEvent(ev);
}

afterEach(() => {
  // Clean up any leftover listeners by triggering cancels
  vi.restoreAllMocks();
});

describe('startThresholdDrag', () => {
  it('captures the pointer on the originating element', () => {
    const start = makeStart();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove: () => {},
      onEnd: () => {},
    });
    expect(start._capturedId).toBe(1);
    fireUp(100, 100);
  });

  it('does not invoke onStart or onMove until threshold exceeded', () => {
    const start = makeStart(0, 0);
    const onStart = vi.fn();
    const onMove = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      threshold: 4,
      onStart,
      onMove,
      onEnd: () => {},
    });
    // movement squared < threshold squared (16): 2,2 -> 8
    fireMove(2, 2);
    expect(onStart).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
    fireUp(2, 2);
  });

  it('invokes onStart exactly once when threshold first exceeded', () => {
    const start = makeStart(0, 0);
    const onStart = vi.fn();
    const onMove = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      threshold: 4,
      onStart,
      onMove,
      onEnd: () => {},
    });
    fireMove(10, 10);
    fireMove(20, 20);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledTimes(2);
    fireUp(20, 20);
  });

  it('isDragging() reflects activated state', () => {
    const start = makeStart(0, 0);
    const handle = startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove: () => {},
      onEnd: () => {},
    });
    expect(handle.isDragging()).toBe(false);
    fireMove(50, 50);
    expect(handle.isDragging()).toBe(true);
    fireUp(50, 50);
    expect(handle.isDragging()).toBe(false);
  });

  it('isDragging() reads false once a live drag is canceled', () => {
    const handle = startThresholdDrag(makeStart(0, 0) as unknown as React.PointerEvent, { onMove: () => {}, onEnd: () => {} });
    fireMove(50, 50);
    handle.cancel();
    expect(handle.isDragging()).toBe(false);
  });

  it('calls onEnd on pointerup when activated; releases pointer capture', () => {
    const start = makeStart(0, 0);
    const onEnd = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove: () => {},
      onEnd,
    });
    fireMove(50, 50);
    fireUp(60, 60);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(start._releasedId).toBe(1);
  });

  it('calls onClick, not onCancel, on a release below the threshold', () => {
    const start = makeStart(0, 0);
    const onEnd = vi.fn();
    const onCancel = vi.fn();
    const onClick = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove: () => {},
      onEnd,
      onCancel,
      onClick,
    });
    fireUp(0, 0);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0]?.[0]).toMatchObject({ type: 'pointerup', pointerId: 1 });
    expect(onCancel).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('calls onCancel, not onClick, on pointercancel', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const onClick = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove: () => {},
      onEnd: () => {},
      onCancel,
      onClick,
    });
    fireMove(50, 50);
    fireCancel();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('calls onCancel, not onClick, when a sub-threshold press is cancelled', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const onClick = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove: () => {},
      onEnd: () => {},
      onCancel,
      onClick,
    });
    fireCancel();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('ignores a second pointer arriving mid-gesture', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const onEnd = vi.fn();
    const onMove = vi.fn();
    const h = startThresholdDrag(start as unknown as React.PointerEvent, { onMove, onEnd, onCancel });
    fireMove(50, 50);
    onMove.mockClear();

    fireMoveAs(2, 90, 90);
    fireCancel(2);
    expect(onMove).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    expect(h.isDragging()).toBe(true);
  });

  it('cancel() ends a live gesture without committing', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const onEnd = vi.fn();
    const onClick = vi.fn();
    const h = startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove: () => {}, onEnd, onCancel, onClick,
    });
    fireMove(50, 50);
    expect(h.isDragging()).toBe(true);
    h.cancel();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    // And it is really over: a later release commits nothing.
    fireUp(50, 50);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('cancels a live drag on Escape, and keeps the key from whatever else listens for it', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const onEnd = vi.fn();
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    startThresholdDrag(start as unknown as React.PointerEvent, { onMove: () => {}, onEnd, onCancel });
    fireMove(50, 50);
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.body.dispatchEvent(key);
    document.removeEventListener('keydown', outer);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    fireUp(50, 50);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('backs out of one live drag per Escape press, the one opened last first', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const drag = startThresholdDrag(start as unknown as React.PointerEvent, { onMove: () => {}, onEnd: () => {}, onCancel });
    fireMove(50, 50);
    const other = vi.fn();
    const session = openPointerSession(document.createElement('div'), new PointerEvent('pointerdown', { pointerId: 2 }), { onCancel: other }, { capture: false, blur: false });
    const later = vi.fn();
    const below = startThresholdDrag({ ...makeStart(0, 0), pointerId: 3 } as unknown as React.PointerEvent, { onMove: () => {}, onEnd: () => {}, onCancel: later });
    const pressEscape = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    // The threshold drag opened last is not a drag yet, so it passes the key on.
    pressEscape();
    expect(other).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(drag.isDragging()).toBe(true);
    pressEscape();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(later).not.toHaveBeenCalled();
    expect(session.active).toBe(false);
    below.cancel();
  });

  it('leaves an Escape that ends an IME composition to the composition', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    const drag = startThresholdDrag(start as unknown as React.PointerEvent, { onMove: () => {}, onEnd: () => {}, onCancel });
    fireMove(50, 50);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, isComposing: true }));
    document.removeEventListener('keydown', outer);
    expect(onCancel).not.toHaveBeenCalled();
    expect(outer).toHaveBeenCalledTimes(1);
    drag.cancel();
  });

  it('leaves Escape alone before the press is a drag, and after it ends', () => {
    const start = makeStart(0, 0);
    const onCancel = vi.fn();
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    startThresholdDrag(start as unknown as React.PointerEvent, { onMove: () => {}, onEnd: () => {}, onCancel });
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onCancel).not.toHaveBeenCalled();
    fireMove(50, 50);
    fireUp(50, 50);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.removeEventListener('keydown', outer);
    expect(outer).toHaveBeenCalledTimes(2);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('ends a drag whose onStart throws as a cancel, with no later move or end', () => {
    const quiet = (e: Event) => e.preventDefault();
    window.addEventListener('error', quiet);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const calls: string[] = [];
    startThresholdDrag(makeStart() as unknown as React.PointerEvent, {
      onStart: () => { calls.push('start'); throw new Error('item gone'); },
      onMove: () => { calls.push('move'); },
      onEnd: () => { calls.push('end'); },
      onCancel: () => { calls.push('cancel'); },
    });
    fireMove(200, 200);
    fireMove(220, 220);
    fireUp(220, 220);
    window.removeEventListener('error', quiet);
    logged.mockRestore();
    expect(calls).toEqual(['start', 'cancel']);
  });

  it('ends a drag whose onStart throws on its release as a cancel, not an end', () => {
    const calls: string[] = [];
    startThresholdDrag(makeStart() as unknown as React.PointerEvent, {
      onStart: () => { calls.push('start'); throw new Error('item gone'); },
      onMove: () => { calls.push('move'); },
      onEnd: () => { calls.push('end'); },
      onCancel: () => { calls.push('cancel'); },
    });
    const quiet = (e: Event) => e.preventDefault();
    window.addEventListener('error', quiet);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    fireUp(220, 220);
    window.removeEventListener('error', quiet);
    logged.mockRestore();
    expect(calls).toEqual(['start', 'cancel']);
  });

  it('delivers no move after onStart cancels the drag', () => {
    const calls: string[] = [];
    const handle = startThresholdDrag(makeStart() as unknown as React.PointerEvent, {
      onStart: () => { calls.push('start'); handle.cancel(); },
      onMove: () => { calls.push('move'); },
      onEnd: () => { calls.push('end'); },
      onCancel: () => { calls.push('cancel'); },
    });
    fireMove(200, 100);
    fireMove(220, 100);
    expect(calls).toEqual(['start', 'cancel']);
  });

  it('reports a cancel, not an end, when onStart cancels the drag its release started', () => {
    const calls: string[] = [];
    const handle = startThresholdDrag(makeStart() as unknown as React.PointerEvent, {
      onStart: () => { calls.push('start'); handle.cancel(); },
      onMove: () => { calls.push('move'); },
      onEnd: () => { calls.push('end'); },
      onCancel: () => { calls.push('cancel'); },
    });
    fireUp(200, 100);
    expect(calls).toEqual(['start', 'cancel']);
  });

  it('removes listeners after commit so a stray pointermove does nothing', () => {
    const start = makeStart(0, 0);
    const onMove = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      onMove,
      onEnd: () => {},
    });
    fireMove(50, 50);
    fireUp(50, 50);
    onMove.mockClear();
    fireMove(100, 100);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('default threshold is DRAG_THRESHOLD_PX', () => {
    const start = makeStart(0, 0);
    const onStart = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, {
      onStart,
      onMove: () => {},
      onEnd: () => {},
    });
    fireMove(DRAG_THRESHOLD_PX - 0.5, 0);
    expect(onStart).not.toHaveBeenCalled();
    fireMove(DRAG_THRESHOLD_PX, 0);
    expect(onStart).toHaveBeenCalledTimes(1);
    fireUp(DRAG_THRESHOLD_PX, 0);
  });
});

describe('startThresholdDrag origin', () => {
  function makeOriginStart(x = 0, y = 0) {
    const container = document.createElement('div');
    const child = document.createElement('div');
    container.appendChild(child);
    document.body.appendChild(container);
    for (const el of [container, child]) {
      (el as unknown as { setPointerCapture: unknown }).setPointerCapture = vi.fn();
      (el as unknown as { releasePointerCapture: unknown }).releasePointerCapture = vi.fn();
    }
    const start = { clientX: x, clientY: y, pointerId: 1, currentTarget: child };
    return { container, child, start: start as unknown as React.PointerEvent };
  }

  it('captures on `origin` rather than on the pressed element', () => {
    const { container, child, start } = makeOriginStart();
    startThresholdDrag(start, { origin: container, onMove: () => {}, onEnd: () => {} });
    expect(container.setPointerCapture).toHaveBeenCalledWith(1);
    expect(child.setPointerCapture).not.toHaveBeenCalled();
    fireUp(0, 0);
    container.remove();
  });

  it("with captureAt 'threshold', captures on `origin` only once the press is a drag", () => {
    const { container, start } = makeOriginStart();
    const onStart = vi.fn(() => {
      expect(container.setPointerCapture).toHaveBeenCalledWith(1);
    });
    startThresholdDrag(start, { origin: container, captureAt: 'threshold', onStart, onMove: () => {}, onEnd: () => {} });
    expect(container.setPointerCapture).not.toHaveBeenCalled();
    fireMove(DRAG_THRESHOLD_PX + 1, 0);
    expect(onStart).toHaveBeenCalledTimes(1);
    fireUp(DRAG_THRESHOLD_PX + 1, 0);
    container.remove();
  });

  it.each([
    ['ends', () => fireUp(DRAG_THRESHOLD_PX + 1, 0)],
    ['is canceled', null],
  ] as const)("with captureAt 'threshold', releases the capture it took when the drag %s", (_, finish) => {
    const { container, start } = makeOriginStart();
    const handle = startThresholdDrag(start, { origin: container, captureAt: 'threshold', onMove: () => {}, onEnd: () => {} });
    fireMove(DRAG_THRESHOLD_PX + 1, 0);
    expect(container.releasePointerCapture).not.toHaveBeenCalled();
    if (finish) finish();
    else handle.cancel();
    expect(container.releasePointerCapture).toHaveBeenCalledWith(1);
    container.remove();
  });

  it("with captureAt 'threshold', releases nothing for a press that never became a drag", () => {
    const { container, start } = makeOriginStart();
    startThresholdDrag(start, { origin: container, captureAt: 'threshold', onMove: () => {}, onEnd: () => {} });
    fireUp(0, 0);
    expect(container.releasePointerCapture).not.toHaveBeenCalled();
    container.remove();
  });

  it('survives the pressed element being removed mid-drag', () => {
    const { container, child, start } = makeOriginStart();
    const onEnd = vi.fn();
    const onCancel = vi.fn();
    startThresholdDrag(start, { origin: container, onMove: () => {}, onEnd, onCancel });
    fireMove(0, 50);

    child.remove();
    const lost = new Event('lostpointercapture') as PointerEvent;
    Object.assign(lost, { pointerId: 1 });
    child.dispatchEvent(lost);

    fireUp(0, 60);
    expect(onCancel).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledTimes(1);
    container.remove();
  });

  it('cancels when the origin itself is removed', () => {
    const { container, start } = makeOriginStart();
    const onEnd = vi.fn();
    const onCancel = vi.fn();
    startThresholdDrag(start, { origin: container, onMove: () => {}, onEnd, onCancel });
    fireMove(0, 50);

    container.remove();
    const lost = new Event('lostpointercapture') as PointerEvent;
    Object.assign(lost, { pointerId: 1 });
    container.dispatchEvent(lost);

    expect(onCancel).toHaveBeenCalledTimes(1);
    fireUp(0, 60);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('commits when capture is lost but the origin is still there', () => {
    const { container, start } = makeOriginStart();
    const onEnd = vi.fn();
    const onCancel = vi.fn();
    startThresholdDrag(start, { origin: container, onMove: () => {}, onEnd, onCancel });
    fireMove(0, 50);

    const lost = new Event('lostpointercapture') as PointerEvent;
    Object.assign(lost, { pointerId: 1 });
    container.dispatchEvent(lost);

    fireUp(0, 60);
    expect(onCancel).not.toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalledTimes(1);
    container.remove();
  });

  it('cancels on a window blur, and never reports the release that follows', () => {
    const start = makeStart();
    const onEnd = vi.fn();
    const onCancel = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, { onMove: () => {}, onEnd, onCancel });
    fireMove(100 + DRAG_THRESHOLD_PX * 4, 100);
    window.dispatchEvent(new Event('blur'));
    fireUp(300, 100);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('cancels a release it never saw below the threshold rather than reading it as a click', () => {
    const start = { ...makeStart(), buttons: 1 };
    const onClick = vi.fn();
    const onCancel = vi.fn();
    startThresholdDrag(start as unknown as React.PointerEvent, { onMove: () => {}, onEnd: () => {}, onClick, onCancel });
    const ev = new Event('pointermove') as PointerEvent;
    Object.assign(ev, { clientX: 300, clientY: 300, pointerId: 1, buttons: 0 });
    document.dispatchEvent(ev);
    expect(onClick).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('startThresholdDrag, a release past the threshold that no move crossed', () => {
  it('ends a drag, started there, rather than reporting a click', () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    const onClick = vi.fn();
    startThresholdDrag(makeStart(0, 0) as unknown as React.PointerEvent, { onStart, onMove: () => {}, onEnd, onClick });
    fireUp(40, 0);
    expect(onClick).not.toHaveBeenCalled();
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('still reports a click for a missed release past the threshold when asked to', () => {
    const onClick = vi.fn();
    const onEnd = vi.fn();
    const start = { ...makeStart(0, 0), buttons: 1 };
    startThresholdDrag(start as unknown as React.PointerEvent, { onMove: () => {}, onEnd, onClick, missedRelease: 'click' });
    const ev = new Event('pointermove') as PointerEvent;
    Object.assign(ev, { clientX: 300, clientY: 300, pointerId: 1, buttons: 0 });
    document.dispatchEvent(ev);
    expect(onEnd).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
