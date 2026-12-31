import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDragRadial } from './dragRadial';
import { createElement } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';

const NO_MODS = { shift: false, alt: false, meta: false, ctrl: false };

describe('useDragRadial', () => {
  it('reports overlay center / radius / rotation while dragging', () => {
    const { result } = renderHook(() => useDragRadial({}));
    act(() => result.current.start(10, 10, NO_MODS));
    expect(result.current.overlay).toEqual({ center: { x: 10, y: 10 }, radius: 0, rotation: 0 });

    act(() => { result.current.move(20, 10, NO_MODS); });
    expect(result.current.overlay?.radius).toBeCloseTo(10);
    expect(result.current.overlay?.rotation).toBeCloseTo(0);

    act(() => { result.current.move(10, 20, NO_MODS); });
    expect(result.current.overlay?.radius).toBeCloseTo(10);
    expect(result.current.overlay?.rotation).toBeCloseTo(Math.PI / 2);
  });

  it('a move made from onGestureStart shows in the first overlay', () => {
    const ref: { move?: () => void } = {};
    const { result } = renderHook(() => useDragRadial({ onGestureStart: () => ref.move!() }));
    ref.move = () => { result.current.move(10, 15, NO_MODS); };
    act(() => result.current.start(10, 10, NO_MODS));
    expect(result.current.overlay).toEqual({ center: { x: 10, y: 10 }, radius: 5, rotation: Math.PI / 2 });
  });

  it('editing the first overlay in place leaves the drag where it was', () => {
    const { result } = renderHook(() => useDragRadial());
    act(() => result.current.start(0.5, 0, NO_MODS));
    (result.current.overlay!.center as { x: number }).x = 0;
    act(() => { result.current.move(3.5, 0, NO_MODS); });
    expect(result.current.overlay).toEqual({ center: { x: 0.5, y: 0 }, radius: 3, rotation: 0 });
  });

  it('calls onEnd with the final radial state and clears overlay on commit', () => {
    let endArgs: { center: { x: number; y: number }; radius: number; rotation: number } | null = null;
    const { result } = renderHook(() =>
      useDragRadial({
        onEnd: (ctx) => {
          endArgs = {
            center: { ...ctx.center },
            radius: ctx.radius,
            rotation: ctx.rotation,
          };
          return true;
        },
      })
    );
    act(() => result.current.start(5, 5, NO_MODS));
    act(() => { result.current.move(8, 9, NO_MODS); });
    act(() => result.current.end());
    expect(endArgs).not.toBeNull();
    expect(endArgs!.center).toEqual({ x: 5, y: 5 });
    expect(endArgs!.radius).toBeCloseTo(5);
    expect(result.current.overlay).toBeNull();
  });

  it('cancel() discards in-flight gesture without invoking onEnd', () => {
    let ended = false;
    const { result } = renderHook(() =>
      useDragRadial({ onEnd: () => { ended = true; return true; } })
    );
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => { result.current.move(3, 4, NO_MODS); });
    act(() => result.current.cancel());
    expect(ended).toBe(false);
    expect(result.current.overlay).toBeNull();
  });

  it('reports isSubThreshold at end when radius is below minRadius', () => {
    let sub: boolean | null = null;
    const { result } = renderHook(() =>
      useDragRadial({
        minRadius: 5,
        onEnd: (ctx) => { sub = ctx.isSubThreshold; return false; },
      })
    );
    act(() => result.current.start(0, 0, NO_MODS));
    act(() => { result.current.move(1, 1, NO_MODS); });
    act(() => result.current.end());
    expect(sub).toBe(true);
  });
});

describe('useDragRadial — abandoned render', () => {
  it('fires the committed callbacks, not ones from a render React threw away', () => {
    const onStartA = vi.fn();
    const onStartB = vi.fn();
    let api: ReturnType<typeof useDragRadial> | undefined;
    function Probe({ onStart }: { onStart: () => void }) {
      const r = useDragRadial({ onStart });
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
  const { result } = renderHook(() => useDragRadial({
    onGestureStart: (): void => result.current[method](),
    onCancel: finish,
    onEnd: finish,
  }));
  act(() => result.current.start(120, 80, modifiers));
  expect(finish).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    center: { x: 120, y: 80 },
    modifiers,
  }));
  expect(result.current.overlay).toBeNull();
});

it('keeps the press modifiers when the caller reuses its event buffer', () => {
  const onStart = vi.fn();
  const onMove = vi.fn();
  const { result } = renderHook(() => useDragRadial({ onStart, onMove }));
  const modifiers = { ...NO_MODS };
  act(() => result.current.start(0, 0, modifiers));
  modifiers.shift = true;
  act(() => result.current.move(10, 10, modifiers));
  expect(onStart.mock.calls[0][0].modifiers.shift).toBe(false);
  expect(onMove.mock.calls[0][0].modifiers.shift).toBe(true);
});


it('clears its overlay when opening throws', () => {
  const failure = new Error('preview failed');
  const onGestureEnd = vi.fn();
  const { result } = renderHook(() => useDragRadial({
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
  const { result, unmount } = renderHook(() => useDragRadial({
    initScratch: () => { unmount(); return {}; },
    onStart,
  }));
  const controller = result.current;
  act(() => controller.start(10, 10, NO_MODS));
  expect(controller.isActive).toBe(false);
  expect(onStart).not.toHaveBeenCalled();
});
