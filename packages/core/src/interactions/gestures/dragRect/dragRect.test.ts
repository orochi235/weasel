import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDragRect, type DragRectCtx, type DragRectEndCtx } from './dragRect';
import { createElement } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';

const NO_MODS = { shift: false, alt: false, meta: false, ctrl: false };

describe('useDragRect', () => {
  it('start sets overlay and fires onGestureStart and onStart', () => {
    const onStart = vi.fn();
    const onGestureStart = vi.fn();
    const { result } = renderHook(() => useDragRect({ onStart, onGestureStart }));
    act(() => result.current.start(10, 20, NO_MODS));
    expect(result.current.overlay).toEqual({
      start: { x: 10, y: 20 },
      current: { x: 10, y: 20 },
      bounds: { x: 10, y: 20, width: 0, height: 0 },
    });
    expect(result.current.isActive).toBe(true);
    expect(onStart).toHaveBeenCalledOnce();
    expect(onGestureStart).toHaveBeenCalledOnce();
    const ctx = onStart.mock.calls[0][0];
    expect(ctx.start).toEqual({ x: 10, y: 20 });
    expect(ctx.bounds).toEqual({ x: 10, y: 20, width: 0, height: 0 });
  });

  it('move updates current and bounds; returns true while active', () => {
    const onMove = vi.fn();
    const { result } = renderHook(() => useDragRect({ onMove }));
    expect(result.current.move(50, 50, NO_MODS)).toBe(false);
    act(() => result.current.start(10, 10, NO_MODS));
    let returned = false;
    act(() => { returned = result.current.move(40, 30, NO_MODS); });
    expect(returned).toBe(true);
    expect(result.current.overlay).toEqual({
      start: { x: 10, y: 10 },
      current: { x: 40, y: 30 },
      bounds: { x: 10, y: 10, width: 30, height: 20 },
    });
    expect(onMove).toHaveBeenCalledOnce();
  });

  it('bounds normalize when current is above-left of start', () => {
    const { result } = renderHook(() => useDragRect());
    act(() => result.current.start(50, 50, NO_MODS));
    act(() => result.current.move(20, 10, NO_MODS));
    expect(result.current.overlay!.bounds).toEqual({ x: 20, y: 10, width: 30, height: 40 });
  });

  it('end fires onEnd with isSubThreshold flag and onGestureEnd(committed)', () => {
    const onEnd = vi.fn((_ctx: DragRectEndCtx) => true);
    const onGestureEnd = vi.fn();
    const { result } = renderHook(() =>
      useDragRect({ minBounds: { width: 4, height: 4 }, onEnd, onGestureEnd }),
    );
    act(() => result.current.start(10, 10, NO_MODS));
    act(() => result.current.move(12, 12, NO_MODS));
    act(() => result.current.end());
    expect(onEnd).toHaveBeenCalledOnce();
    const ctx = onEnd.mock.calls[0][0];
    expect(ctx.bounds).toEqual({ x: 10, y: 10, width: 2, height: 2 });
    expect(ctx.isSubThreshold).toBe(true);
    expect(onGestureEnd).toHaveBeenCalledWith(true);
    expect(result.current.overlay).toBeNull();
    expect(result.current.isActive).toBe(false);
  });

  it('end with onEnd returning false reports onGestureEnd(false)', () => {
    const onGestureEnd = vi.fn();
    const { result } = renderHook(() => useDragRect({ onEnd: () => false, onGestureEnd }));
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => result.current.move(100, 100, NO_MODS));
    act(() => result.current.end());
    expect(onGestureEnd).toHaveBeenCalledWith(false);
  });

  it('end with no active gesture is a no-op', () => {
    const onEnd = vi.fn();
    const onGestureEnd = vi.fn();
    const { result } = renderHook(() => useDragRect({ onEnd, onGestureEnd }));
    act(() => result.current.end());
    expect(onEnd).not.toHaveBeenCalled();
    expect(onGestureEnd).not.toHaveBeenCalled();
  });

  it('cancel calls onCancel with active ctx and onGestureEnd(false)', () => {
    const onCancel = vi.fn();
    const onGestureEnd = vi.fn();
    const { result } = renderHook(() => useDragRect({ onCancel, onGestureEnd }));
    act(() => result.current.start(10, 10, NO_MODS));
    act(() => result.current.move(20, 20, NO_MODS));
    act(() => result.current.cancel());
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onCancel.mock.calls[0][0].current).toEqual({ x: 20, y: 20 });
    expect(onGestureEnd).toHaveBeenCalledWith(false);
    expect(result.current.overlay).toBeNull();
  });

  it('a corner moves only through setStart and setCurrent, not by editing the point read or passed', () => {
    const passed = { x: 30, y: 30 };
    const onMove = vi.fn((c: DragRectCtx) => {
      (c.current as { x: number }).x = 99;
      expect(c.bounds).toEqual({ x: 0, y: 0, width: 10, height: 10 });
      c.setCurrent(passed);
      passed.x = 77;
      expect(c.bounds).toEqual({ x: 0, y: 0, width: 30, height: 30 });
    });
    const { result } = renderHook(() => useDragRect({ onMove }));
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => { result.current.move(10, 10, NO_MODS); });
    expect(onMove).toHaveBeenCalledOnce();
    expect(result.current.overlay).toEqual({
      start: { x: 0, y: 0 },
      current: { x: 30, y: 30 },
      bounds: { x: 0, y: 0, width: 30, height: 30 },
    });
  });

  it('a move made from onGestureStart shows in the first overlay', () => {
    const ref: { move?: () => void } = {};
    const { result } = renderHook(() => useDragRect({ onGestureStart: () => ref.move!() }));
    ref.move = () => { result.current.move(30, 20, NO_MODS); };
    act(() => result.current.start(10, 10, NO_MODS));
    expect(result.current.overlay).toEqual({
      start: { x: 10, y: 10 },
      current: { x: 30, y: 20 },
      bounds: { x: 10, y: 10, width: 20, height: 10 },
    });
  });

  it('editing the first overlay in place leaves the drag where it was', () => {
    const onEnd = vi.fn((c: DragRectEndCtx) => {
      expect(c.bounds).toEqual({ x: 0.4, y: 0.4, width: 0, height: 0 });
    });
    const { result } = renderHook(() => useDragRect({ onEnd }));
    act(() => result.current.start(0.4, 0.4, NO_MODS));
    (result.current.overlay!.start as { x: number }).x = 5;
    (result.current.overlay!.current as { x: number }).x = 9;
    act(() => result.current.end());
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('initScratch is invoked at start; mutations persist across callbacks', () => {
    interface S { hits: number }
    const init = vi.fn<() => S>(() => ({ hits: 0 }));
    const onStart = vi.fn((c: DragRectCtx<S>) => { c.scratch.hits++; });
    const onMove = vi.fn((c: DragRectCtx<S>) => { c.scratch.hits++; });
    const onEnd = vi.fn((c: DragRectEndCtx<S>) => {
      expect(c.scratch.hits).toBe(2);
    });
    const { result } = renderHook(() =>
      useDragRect<S>({ initScratch: init, onStart, onMove, onEnd }),
    );
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => result.current.move(10, 10, NO_MODS));
    act(() => result.current.end());
    expect(init).toHaveBeenCalledOnce();
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('end with throwing onEnd still cleans up and fires onGestureEnd(false)', () => {
    const onGestureEnd = vi.fn();
    const { result } = renderHook(() =>
      useDragRect({
        onEnd: () => { throw new Error('boom'); },
        onGestureEnd,
      }),
    );
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => result.current.move(10, 10, NO_MODS));
    expect(() => act(() => result.current.end())).toThrow('boom');
    expect(onGestureEnd).toHaveBeenCalledWith(false);
    // Flush the pending setOverlay(null) queued in finally before the throw escaped.
    act(() => { /* flush */ });
    expect(result.current.overlay).toBeNull();
    expect(result.current.isActive).toBe(false);
  });

  it('cancel clears the overlay even when onCancel throws', () => {
    const { result } = renderHook(() => useDragRect({ onCancel: () => { throw new Error('boom'); } }));
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => { result.current.move(10, 10, NO_MODS); });
    expect(() => act(() => result.current.cancel())).toThrow('boom');
    act(() => {});
    expect(result.current.overlay).toBeNull();
    expect(result.current.isActive).toBe(false);
  });

  it('cancel with no active gesture is a no-op', () => {
    const onCancel = vi.fn();
    const onGestureEnd = vi.fn();
    const { result } = renderHook(() => useDragRect({ onCancel, onGestureEnd }));
    act(() => result.current.cancel());
    expect(onCancel).not.toHaveBeenCalled();
    expect(onGestureEnd).not.toHaveBeenCalled();
  });

  it('setStart and setCurrent mid-gesture update bounds and overlay', () => {
    const { result } = renderHook(() =>
      useDragRect({
        onMove: (c) => {
          if (c.current.x === 30) c.setStart({ x: 5, y: 5 });
        },
      }),
    );
    act(() => result.current.start(10, 10, NO_MODS));
    act(() => result.current.move(30, 30, NO_MODS));
    expect(result.current.overlay).toEqual({
      start: { x: 5, y: 5 },
      current: { x: 30, y: 30 },
      bounds: { x: 5, y: 5, width: 25, height: 25 },
    });
  });

  it('restart while active replaces state silently — no onCancel/onEnd/onGestureEnd', () => {
    const onCancel = vi.fn();
    const onEnd = vi.fn();
    const onGestureEnd = vi.fn();
    const onStart = vi.fn();
    const { result } = renderHook(() =>
      useDragRect({ onCancel, onEnd, onGestureEnd, onStart }),
    );
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => result.current.start(50, 50, NO_MODS));
    expect(onCancel).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
    expect(onGestureEnd).not.toHaveBeenCalled();
    expect(onStart).toHaveBeenCalledTimes(2);
    expect(result.current.overlay!.start).toEqual({ x: 50, y: 50 });
  });
});

describe('useDragRect — isSubThreshold', () => {
  it('answers for the corners onEnd moved', () => {
    const seen: boolean[] = [];
    const { result } = renderHook(() => useDragRect({
      minBounds: { width: 5, height: 5 },
      onEnd: (ctx) => {
        seen.push(ctx.isSubThreshold);
        ctx.setCurrent({ x: 10, y: 10 });
        seen.push(ctx.isSubThreshold);
      },
    }));
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => { result.current.move(3, 3, NO_MODS); });
    act(() => result.current.end());
    expect(seen).toEqual([true, false]);
  });
});

describe('useDragRect — chained from onEnd', () => {
  it('keeps the overlay of a gesture its onEnd starts', () => {
    const ref: { c: ReturnType<typeof useDragRect> | null } = { c: null };
    let chained = false;
    const { result } = renderHook(() => useDragRect({
      onEnd: () => { if (!chained) { chained = true; ref.c!.start(50, 50, NO_MODS); } },
    }));
    ref.c = result.current;
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => result.current.end());
    expect(result.current.isActive).toBe(true);
    expect(result.current.overlay!.start).toEqual({ x: 50, y: 50 });
    ref.c = result.current;
    act(() => { result.current.move(60, 70, NO_MODS); });
    expect(result.current.overlay!.bounds).toEqual({ x: 50, y: 50, width: 10, height: 20 });
  });
});

describe('useDragRect — abandoned render', () => {
  it('fires the committed callbacks, not ones from a render React threw away', () => {
    const onStartA = vi.fn();
    const onStartB = vi.fn();
    let api: ReturnType<typeof useDragRect> | undefined;
    function Probe({ onStart }: { onStart: () => void }) {
      const r = useDragRect({ onStart });
      if (onStart === onStartA) api = r;
      return null;
    }
    renderThenAbandon(onStartA, onStartB, (onStart) => createElement(Probe, { onStart }));
    act(() => api!.start(0, 0, NO_MODS));
    expect(onStartA).toHaveBeenCalledOnce();
    expect(onStartB).not.toHaveBeenCalled();
  });
});

it.each(['cancel', 'end'] as const)('uses the press when onGestureStart calls %s', (method) => {
  const finish = vi.fn();
  const modifiers = { shift: true, alt: false, meta: false, ctrl: false };
  const { result } = renderHook(() => useDragRect({
    onGestureStart: (): void => result.current[method](),
    onCancel: finish,
    onEnd: finish,
  }));
  act(() => result.current.start(120, 80, modifiers));
  expect(finish).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    start: { x: 120, y: 80 },
    modifiers,
  }));
  expect(result.current.overlay).toBeNull();
});

it('keeps the press modifiers when the caller reuses its event buffer', () => {
  const onStart = vi.fn();
  const onMove = vi.fn();
  const { result } = renderHook(() => useDragRect({ onStart, onMove }));
  const modifiers = { ...NO_MODS };
  act(() => result.current.start(0, 0, modifiers));
  modifiers.shift = true;
  expect(onStart.mock.calls[0][0].modifiers.shift).toBe(false);
  act(() => result.current.move(10, 10, modifiers));
  expect(onMove.mock.calls[0][0].modifiers.shift).toBe(true);
});


it('clears its overlay when opening throws', () => {
  const failure = new Error('preview failed');
  const onGestureEnd = vi.fn();
  const { result } = renderHook(() => useDragRect({
    onStart: () => { throw failure; },
    onGestureEnd,
  }));
  act(() => expect(() => result.current.start(10, 10, NO_MODS)).toThrow(failure));
  expect(result.current.overlay).toBeNull();
  expect(result.current.isActive).toBe(false);
  expect(onGestureEnd).toHaveBeenCalledExactlyOnceWith(false);
});

it('stays closed if scratch initialization unmounts it', () => {
  const onStart = vi.fn();
  const { result, unmount } = renderHook(() => useDragRect({
    initScratch: () => { unmount(); return {}; },
    onStart,
  }));
  const controller = result.current;
  act(() => controller.start(10, 10, NO_MODS));
  expect(controller.isActive).toBe(false);
  expect(onStart).not.toHaveBeenCalled();
});
