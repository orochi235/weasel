import { fireEvent, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SurfaceContext } from '../../surface/SurfaceContext';
import type { SurfaceHandle } from '../../surface/useTiledSurface';
import { hostPointOf } from './hostLoupe';
import { LiteLoupe } from './LiteLoupe';
import type { LoupeLens } from './types';
import { useLensDamage } from './useLensDamage';

const lensAt = (x: number, y: number): LoupeLens => ({
  center: { x, y },
  shows: { x, y },
  width: 20,
  height: 20,
  factor: 4,
  shape: 'circle',
});

afterEach(() => document.body.replaceChildren());

/** A 200 px host in the page at the origin, which `scroll` moves, and a surface recording its damage. */
function hosted() {
  const el = document.createElement('div');
  document.body.append(el);
  Object.defineProperty(el, 'offsetWidth', { value: 200 });
  Object.defineProperty(el, 'offsetHeight', { value: 200 });
  let top = 0;
  el.getBoundingClientRect = () => new DOMRect(0, top, 200, 200);
  const invalidateBox = vi.fn();
  const surface = { invalidateBox } as unknown as SurfaceHandle;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SurfaceContext.Provider value={surface}>{children}</SurfaceContext.Provider>
  );
  return { el, invalidateBox, wrapper, scroll: (to: number) => (top = to) };
}

describe('a hollow lens’s damage', () => {
  it('invalidates the last box where it was drawn and where the host now shows it, after a move', () => {
    const { el, invalidateBox, wrapper, scroll } = hosted();
    const { result } = renderHook(
      () => useLensDamage(true, undefined, { current: { current: el } }),
      {
        wrapper,
      },
    );
    result.current.report(lensAt(50, 50));
    scroll(-30);
    invalidateBox.mockClear();
    result.current.report(lensAt(60, 50));
    expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 10, width: 20, height: 20 });
    // Over a surface that stayed put, the old pixels did too.
    expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40, width: 20, height: 20 });
  });
});

it('redraws both footprints when a fixed lens moves with its host', () => {
  const { el, invalidateBox, wrapper, scroll } = hosted();
  const ref = { current: { current: el } };
  const { result } = renderHook(() => useLensDamage(true, undefined, ref), { wrapper });
  result.current.report(lensAt(50, 50));
  invalidateBox.mockClear();
  scroll(0.25);
  result.current.moved();
  expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40, width: 20, height: 20 });
  expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40.25, width: 20, height: 20 });
  invalidateBox.mockClear();
  result.current.report(null);
  expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40.25, width: 20, height: 20 });
});

it('includes a fractional host shift when a lens is dismissed between measurements', () => {
  const { el, invalidateBox, wrapper, scroll } = hosted();
  const ref = { current: { current: el } };
  const { result } = renderHook(() => useLensDamage(true, undefined, ref), { wrapper });
  result.current.report(lensAt(50, 50));
  invalidateBox.mockClear();
  scroll(0.25);
  result.current.report(null);
  expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40.25, width: 20, height: 20 });
});

describe('a hollow lens turned solid', () => {
  it('redraws the tiles its last box covered', () => {
    const { el, invalidateBox, wrapper } = hosted();
    const { result, rerender } = renderHook(
      ({ hollow }) => useLensDamage(hollow, vi.fn(), { current: { current: el } }),
      { wrapper, initialProps: { hollow: true } },
    );
    result.current.report(lensAt(50, 50));
    invalidateBox.mockClear();
    rerender({ hollow: false });
    expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40, width: 20, height: 20 });
  });
});

describe('a solid lens turned hollow while it is up', () => {
  it('redraws the tiles under it at once, and the box it leaves on the next move', () => {
    const { el, invalidateBox, wrapper } = hosted();
    const { result, rerender } = renderHook(
      ({ hollow }) => useLensDamage(hollow, undefined, { current: { current: el } }),
      { wrapper, initialProps: { hollow: false } },
    );
    result.current.report(lensAt(50, 50));
    rerender({ hollow: true });
    expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40, width: 20, height: 20 });
    invalidateBox.mockClear();
    result.current.report(lensAt(100, 100));
    expect(invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40, width: 20, height: 20 });
    expect(invalidateBox).toHaveBeenCalledWith({ left: 90, top: 90, width: 20, height: 20 });
  });
});

describe('a hollow lens on a bordered host', () => {
  it('damages the client box around the point the pointer was read at, inside the border', () => {
    const { el, invalidateBox, wrapper } = hosted();
    el.style.border = '4px solid';
    const { result } = renderHook(
      () => useLensDamage(true, undefined, { current: { current: el } }),
      { wrapper },
    );
    const at = hostPointOf(el, {
      over: true,
      host: el,
      client: { clientX: 54, clientY: 54 },
      peeking: false,
    });
    expect(at).toEqual({ x: 50, y: 50 });
    result.current.report(lensAt(at?.x ?? 0, at?.y ?? 0));
    expect(invalidateBox).toHaveBeenCalledWith({ left: 44, top: 44, width: 20, height: 20 });
  });
});

describe('a hollow lens whose host changes', () => {
  it('redraws the box it left through the host it was drawn over, and the new one through the new host', () => {
    const a = hosted();
    const b = document.createElement('div');
    document.body.append(b);
    b.getBoundingClientRect = () => new DOMRect(0, 100, 200, 200);
    const ref = { current: a.el as HTMLElement | null };
    const { result } = renderHook(() => useLensDamage(true, undefined, { current: ref }), {
      wrapper: a.wrapper,
    });
    result.current.report(lensAt(50, 50));
    ref.current = b;
    a.invalidateBox.mockClear();
    result.current.report(lensAt(60, 50));
    expect(a.invalidateBox).toHaveBeenCalledWith({ left: 40, top: 40, width: 20, height: 20 });
    expect(a.invalidateBox).toHaveBeenCalledWith({ left: 50, top: 140, width: 20, height: 20 });
  });
});

describe('a hollow loupe unmounted from a surface that stays', () => {
  it('redraws the tiles its last box covered, though its own wrapper is gone', () => {
    const { invalidateBox, wrapper: Surface } = hosted();
    function Page({ shown }: { shown: boolean }) {
      return (
        <Surface>
          <div data-testid="page">{shown && <LiteLoupe hollow enabled />}</div>
        </Surface>
      );
    }
    const { rerender, getByTestId } = render(<Page shown />);
    const wrap = getByTestId('page').querySelector('.lk-loupe-host') as HTMLElement;
    fireEvent.pointerMove(wrap, { clientX: 40, clientY: 25 });
    invalidateBox.mockClear();
    rerender(<Page shown={false} />);
    expect(invalidateBox).toHaveBeenCalledWith({ left: -60, top: -75, width: 200, height: 200 });
  });
});
