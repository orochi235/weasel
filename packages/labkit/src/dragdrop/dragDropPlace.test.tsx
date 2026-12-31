import { render } from '@testing-library/react';
import { ActionsProvider } from '@weasel-js/routing/react';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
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

/** A host `el` 400 px square, whose center is at (200, 200). */
function sizedHost(): HTMLElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 400 }) as DOMRect;
  Object.defineProperty(el, 'offsetWidth', { value: 400 });
  Object.defineProperty(el, 'offsetHeight', { value: 400 });
  return el;
}

/** `useDragDrop` over a store that applies each write at once, as a lab's does, and is not rendered again, its target
 *  mounted over `el`. */
function placing<TS>(
  el: HTMLElement,
  initial: TS,
  drops: DragDropCapability<TS, Record<string, never>>,
) {
  const store = { state: initial };
  const events: string[] = [];
  const hook: { current: UseDragDropResult | null } = { current: null };
  function Host() {
    const dragDrop = useDragDrop<TS, Record<string, never>>({
      capability: drops,
      state: initial,
      getState: () => store.state,
      config: {},
      setState: (next) => {
        store.state = typeof next === 'function' ? (next as (prev: TS) => TS)(store.state) : next;
      },
      emit: (event) => events.push(event),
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
  return { place: (item: PaletteItem) => act(() => hook.current?.place(item)), store, events };
}

describe('useDragDrop place', () => {
  it('checks a second placement against the first, before the state has rendered', () => {
    const { place, store, events } = placing<Cells>(sizedHost(), [], capability);
    act(() => {
      place(ITEM);
      place(ITEM);
    });
    expect(store.state).toHaveLength(1);
    expect(events).toEqual(['canvas.itemAdded']);
  });

  it('places nothing on a canvas with no size, as one hidden with `display: none` has', () => {
    const { place, store } = placing<Cells>(document.createElement('div'), [], capability);
    place(ITEM);
    expect(store.state).toEqual([]);
  });

  it('places again where an undo to the same state took the item back', () => {
    const empty: Cells = [];
    const { place, store } = placing<Cells>(sizedHost(), empty, capability);
    place(ITEM);
    store.state = empty;
    place(ITEM);
    expect(store.state).toEqual([{ x: 200, y: 200 }]);
  });

  it('places into a state that starts undefined', () => {
    const { place, store } = placing<Point | undefined>(sizedHost(), undefined, {
      palette: [],
      onDragOver: (_at, _item, held) => ({ ok: held === undefined }),
      onDrop: (at) => at,
    });
    place(ITEM);
    expect(store.state).toEqual({ x: 200, y: 200 });
  });

  it('asks `onDragOver` once per placement', () => {
    const onDragOver = vi.fn(() => ({ ok: true }));
    const { place, store } = placing<Cells>(sizedHost(), [], { ...capability, onDragOver });
    place(ITEM);
    expect(store.state).toHaveLength(1);
    expect(onDragOver).toHaveBeenCalledTimes(1);
  });
});
