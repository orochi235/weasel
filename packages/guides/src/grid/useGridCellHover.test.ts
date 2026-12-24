import { describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { createElement, createRef } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { useGridCellHover } from './useGridCellHover';
import type { ViewTransform } from '@weasel-js/core';

function makeRect(left = 0, top = 0, width = 500, height = 500): DOMRect {
  return {
    left, top, width, height,
    right: left + width, bottom: top + height,
    x: left, y: top, toJSON: () => ({}),
  } as DOMRect;
}

function makeEl(rect = makeRect()) {
  const el = document.createElement('div');
  el.getBoundingClientRect = () => rect;
  document.body.appendChild(el);
  return el;
}

function fire(el: HTMLElement, type: string, init: PointerEventInit = {}) {
  // jsdom doesn't ship PointerEvent — fall back to a typed MouseEvent that
  // exposes the same fields the hook reads (clientX/clientY).
  const ctor = (typeof PointerEvent === 'function' ? PointerEvent : MouseEvent) as typeof MouseEvent;
  el.dispatchEvent(new ctor(type, { bubbles: true, ...init }));
}

const identityView: ViewTransform = { panX: 0, panY: 0, zoom: { x: 1, y: 1 } };

describe('useGridCellHover', () => {
  it('translates pointermove into the integer cell under the cursor', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result } = renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10 }),
    );
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 7 }); });
    expect(result.current.cell).toMatchObject({ col: 2, row: 0 });
    expect(result.current.getCell()).toMatchObject({ col: 2, row: 0 });
  });

  it('divides out the scale an ancestor transform shows the surface at', () => {
    const el = makeEl(makeRect(0, 0, 1000, 1000));
    Object.defineProperty(el, 'offsetWidth', { value: 500 });
    Object.defineProperty(el, 'offsetHeight', { value: 500 });
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result } = renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10 }),
    );
    act(() => { fire(el, 'pointermove', { clientX: 50, clientY: 14 }); });
    expect(result.current.cell).toMatchObject({ col: 2, row: 0 });
  });

  it('only updates state when the cell actually changes', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const onChange = vi.fn();
    renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10, onChange }),
    );
    // Three moves all inside col 2, row 0: only one onChange fire.
    act(() => {
      fire(el, 'pointermove', { clientX: 21, clientY: 1 });
      fire(el, 'pointermove', { clientX: 25, clientY: 5 });
      fire(el, 'pointermove', { clientX: 29, clientY: 9 });
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ col: 2, row: 0 }));
    // Cross into col 3 — onChange fires again.
    act(() => { fire(el, 'pointermove', { clientX: 31, clientY: 5 }); });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ col: 3, row: 0 }));
  });

  it('resets to null on pointerleave', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10, onChange }),
    );
    act(() => { fire(el, 'pointermove', { clientX: 5, clientY: 5 }); });
    expect(result.current.cell).toMatchObject({ col: 0, row: 0 });
    act(() => { fire(el, 'pointerleave'); });
    expect(result.current.cell).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('honors view pan and zoom when projecting to world space', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    // pan = (10,10), zoom = 2 → screen(30,30) maps to world((30-10)/2, (30-10)/2) = (10, 10)
    const view: ViewTransform = { panX: 10, panY: 10, zoom: { x: 2, y: 2 } };
    const { result } = renderHook(() =>
      useGridCellHover({ ref, view: () => view, spacing: 10 }),
    );
    act(() => { fire(el, 'pointermove', { clientX: 30, clientY: 30 }); });
    expect(result.current.cell).toMatchObject({ col: 1, row: 1 });
  });

  it('subtracts the element bounding rect so layout offsets do not leak in', () => {
    const el = makeEl(makeRect(50, 100));
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result } = renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10 }),
    );
    act(() => { fire(el, 'pointermove', { clientX: 75, clientY: 117 }); });
    // local: (25, 17) → cell (2, 1)
    expect(result.current.cell).toMatchObject({ col: 2, row: 1 });
  });

  it('drops the hovered cell when disabled mid-hover', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const onChange = vi.fn();
    const { result, rerender } = renderHook(({ enabled }) =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10, enabled, onChange }), { initialProps: { enabled: true } });
    act(() => { fire(el, 'pointermove', { clientX: 5, clientY: 5 }); });
    expect(result.current.getCell()).not.toBeNull();
    rerender({ enabled: false });
    expect(result.current.getCell()).toBeNull();
    expect(result.current.cell).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('does not attach listeners when enabled is false', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result } = renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10, enabled: false }),
    );
    act(() => { fire(el, 'pointermove', { clientX: 50, clientY: 50 }); });
    expect(result.current.cell).toBeNull();
  });
});

describe('useGridCellHover — a still pointer', () => {
  it('reads the cell again when the view zooms under it, at the next getCell', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    let view = identityView;
    const onChange = vi.fn();
    const { result } = renderHook(() => useGridCellHover({ ref, view: () => view, spacing: 10, onChange }));
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 7 }); });
    view = { panX: 0, panY: 0, zoom: { x: 2, y: 2 } };
    act(() => { expect(result.current.getCell()).toMatchObject({ col: 1, row: 0 }); });
    expect(result.current.cell).toMatchObject({ col: 1, row: 0 });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ col: 1, row: 0 }));
  });

  it('reads the cell again when the spacing changes', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result, rerender } = renderHook(({ spacing }) =>
      useGridCellHover({ ref, view: () => identityView, spacing }), { initialProps: { spacing: 10 } });
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 7 }); });
    rerender({ spacing: 5 });
    expect(result.current.cell).toMatchObject({ col: 5, row: 1 });
  });

  it('has no cell while a captured pointer is outside the element', () => {
    const el = makeEl(makeRect(0, 0, 100, 100));
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result } = renderHook(() => useGridCellHover({ ref, view: () => identityView, spacing: 10 }));
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 7 }); });
    act(() => { fire(el, 'pointermove', { clientX: 125, clientY: 7 }); });
    expect(result.current.cell).toBeNull();
    act(() => { fire(el, 'pointermove', { clientX: 35, clientY: 7 }); });
    expect(result.current.cell).toMatchObject({ col: 3, row: 0 });
  });

  it('has no cell while the element is scrolled out from under it', () => {
    const el = makeEl(makeRect(0, 0, 100, 100));
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result } = renderHook(() => useGridCellHover({ ref, view: () => identityView, spacing: 10 }));
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 7 }); });
    el.getBoundingClientRect = () => makeRect(0, -200, 100, 100);
    act(() => { expect(result.current.getCell()).toBeNull(); });
    el.getBoundingClientRect = () => makeRect(0, -20, 100, 100);
    act(() => { expect(result.current.getCell()).toMatchObject({ col: 2, row: 2 }); });
  });

  it.each([['without', false], ['with', true]])('returns to a parked mouse after a tap %s a move', (_, moves) => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const { result } = renderHook(() => useGridCellHover({ ref, view: () => identityView, spacing: 10 }));
    act(() => { fire(el, 'pointermove', { pointerId: 1, clientX: 25, clientY: 7 }); });
    if (moves) {
      act(() => { fire(el, 'pointermove', { pointerId: 2, clientX: 95, clientY: 95 }); });
      expect(result.current.cell).toMatchObject({ col: 9, row: 9 });
    }
    act(() => { fire(el, 'pointerleave', { pointerId: 2, clientX: 95, clientY: 95 }); });
    expect(result.current.cell).toMatchObject({ col: 2, row: 0 });
    act(() => { fire(el, 'pointerleave', { pointerId: 1 }); });
    expect(result.current.cell).toBeNull();
  });

  it('reports a region moving over part of an unchanged cell', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const box = (x: number) => [{ x, y: 0 }, { x: x + 50, y: 0 }, { x: x + 50, y: 50 }, { x, y: 50 }];
    let regions = [{ outline: box(27) }];
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10, regions: () => regions, onChange }));
    act(() => { fire(el, 'pointermove', { clientX: 22, clientY: 7 }); });
    regions = [{ outline: box(26) }];
    act(() => { expect(result.current.getCell()).toMatchObject({ col: 2, row: 0, holes: [box(26)] }); });
    expect(onChange).toHaveBeenCalledTimes(2);
    regions = [{ outline: box(26) }];
    act(() => { result.current.getCell(); });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('moves its listeners to the element the ref holds after a render', () => {
    const first = makeEl();
    const second = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = first;
    const { result, rerender } = renderHook(() => useGridCellHover({ ref, view: () => identityView, spacing: 10 }));
    (ref as { current: HTMLElement }).current = second;
    rerender();
    act(() => { fire(first, 'pointermove', { clientX: 5, clientY: 5 }); });
    expect(result.current.cell).toBeNull();
    act(() => { fire(second, 'pointermove', { clientX: 25, clientY: 7 }); });
    expect(result.current.cell).toMatchObject({ col: 2, row: 0 });
  });

  it('binds an element the ref gains after mount, once the component renders', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    const { result, rerender } = renderHook(() => useGridCellHover({ ref, view: () => identityView, spacing: 10 }));
    (ref as { current: HTMLElement }).current = el;
    rerender();
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 7 }); });
    expect(result.current.cell).toMatchObject({ col: 2, row: 0 });
  });
});

describe('useGridCellHover — abandoned renders', () => {
  it('maps the pointer with the committed options, not an abandoned render\'s', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    let getCell: (() => { col: number; row: number } | null) | null = null;
    function Probe({ spacing }: { spacing: number }): null {
      getCell = useGridCellHover({ ref, view: () => identityView, spacing }).getCell;
      return null;
    }
    renderThenAbandon(10, 100, (spacing) => createElement(Probe, { spacing }));
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 7 }); });
    expect(getCell!()).toMatchObject({ col: 2, row: 0 });
  });

  it('reports a move between two regions whose cells share a column and row', () => {
    const el = makeEl();
    const ref = createRef<HTMLElement>();
    (ref as { current: HTMLElement }).current = el;
    const onChange = vi.fn();
    const root = { system: { base: 'u', units: { u: 1 } } };
    const box = (x: number) => [{ x, y: 0 }, { x: x + 100, y: 0 }, { x: x + 100, y: 100 }, { x, y: 100 }];
    const regions = [0, 100].map((x) => ({ outline: box(x), chain: [root], frame: [1, 0, 0, 1, x, 0] as const }));
    renderHook(() =>
      useGridCellHover({ ref, view: () => identityView, spacing: 10, scopes: { root }, regions: () => regions, onChange }),
    );
    act(() => { fire(el, 'pointermove', { clientX: 25, clientY: 5 }); });
    act(() => { fire(el, 'pointermove', { clientX: 125, clientY: 5 }); });
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
