import { render } from '@testing-library/react';
import { ActionsProvider } from '@weasel-js/core';
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { CameraContext, type CameraContextValue } from '../canvas/cameraScope';
import type { DragDropCapability, PaletteItem, Point } from '../instrument/types';
import { type UseDragDropResult, useDragDrop } from './DragDropRuntime';

type Cells = Point[];

/** One item per spot: a second drop where one already sits is refused. */
const capability: DragDropCapability<Cells, Record<string, never>> = {
  palette: [],
  onDragOver: (at, _item, cells) =>
    cells.some((c) => c.x === at.x && c.y === at.y) ? { ok: false, reason: 'taken' } : { ok: true },
  onDrop: (at, _item, cells) => [...cells, at],
};

const ITEM: PaletteItem = { id: 'a', label: 'A' };

/** A camera over `el`, at zoom 1 with no pan. */
function cameraOver(el: HTMLElement): CameraContextValue {
  return {
    view: {
      get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
    } as unknown as CameraContextValue['view'],
    frame: undefined as unknown as CameraContextValue['frame'],
    element: () => el,
  };
}

/** `useDragDrop` over a store that applies each write at once, as a lab's does, its target mounted over `el`. */
function placing(el: HTMLElement) {
  let cells: Cells = [];
  const setState = (next: Cells | ((prev: Cells) => Cells)) => {
    cells = typeof next === 'function' ? next(cells) : next;
  };
  const hook: { current: UseDragDropResult | null } = { current: null };
  function Host() {
    const dragDrop = useDragDrop({
      capability,
      state: [] as Cells,
      config: {},
      setState,
      emit: () => {},
    });
    hook.current = dragDrop;
    return dragDrop.target;
  }
  render(
    <ActionsProvider>
      <CameraContext.Provider value={cameraOver(el)}>
        <Host />
      </CameraContext.Provider>
    </ActionsProvider>,
  );
  return { place: (item: PaletteItem) => hook.current?.place(item), cells: () => cells };
}

describe('useDragDrop place', () => {
  it('checks a second placement against the first, before the state has rendered', () => {
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 400 }) as DOMRect;
    Object.defineProperty(el, 'offsetWidth', { value: 400 });
    Object.defineProperty(el, 'offsetHeight', { value: 400 });
    const { place, cells } = placing(el);
    act(() => {
      place(ITEM);
      place(ITEM);
    });
    expect(cells()).toHaveLength(1);
  });

  it('places nothing on a canvas with no size, as one hidden with `display: none` has', () => {
    const { place, cells } = placing(document.createElement('div'));
    act(() => place(ITEM));
    expect(cells()).toEqual([]);
  });
});
