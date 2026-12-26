import { describe, expect, it, vi } from 'vitest';
import type { EventModifiers } from '@weasel-js/gestures';
import { render, fireEvent } from '@testing-library/react';
import type { RefCallback } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { KitSettingsProvider } from '@weasel-js/react';
import { useReorderDragList, type ReorderItem, type ReorderDragState } from './useReorderDragList';

const ITEMS: ReorderItem[] = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
  { id: 'c', label: 'C' },
  { id: 'd', label: 'D' },
];

const ROW_H = 32;

let latest: ReorderDragState = { draggedIds: null, targetIndex: null, ghost: null };
let handlers: ReturnType<typeof useReorderDragList> | null = null;

function Harness(props: {
  items: ReorderItem[];
  selectedIds: string[];
  onReorder: (ids: string[], targetIndex: number) => void;
  onPress?: (id: string, mods: EventModifiers) => void;
  onRowClick?: (id: string) => void;
  axis?: 'x' | 'y';
}) {
  const drag = useReorderDragList(props);
  latest = drag.state;
  handlers = drag;
  return (
    <div data-testid="list" ref={drag.containerProps.ref as RefCallback<HTMLDivElement>}>
      {props.items.map((it, i) => (
        <div
          key={it.id}
          data-testid={`row-${it.id}`}
          {...drag.rowProps(it.id, i)}
          onClick={() => props.onRowClick?.(it.id)}
        >
          <button type="button" data-testid={`toggle-${it.id}`} />
        </div>
      ))}
    </div>
  );
}

/** Rows are zero-height in jsdom; stamp the 32px-per-row geometry the tests assume. */
function stubGeometry(container: HTMLElement) {
  const rows = Array.from(container.children) as HTMLElement[];
  rows.forEach((row, i) => {
    if (Object.getOwnPropertyDescriptor(row, 'getBoundingClientRect')) return;
    Object.defineProperty(row, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        x: 0, y: i * ROW_H, top: i * ROW_H, left: 0,
        right: 200, bottom: (i + 1) * ROW_H, width: 200, height: ROW_H,
      } as DOMRect),
    });
  });
}

function setup(items: ReorderItem[] = ITEMS, selectedIds: string[] = [], dragPx?: number) {
  const onReorder = vi.fn();
  const onPress = vi.fn();
  const onRowClick = vi.fn();
  const view = render(
    <Harness items={items} selectedIds={selectedIds} onReorder={onReorder} onPress={onPress} onRowClick={onRowClick} />,
    dragPx === undefined ? undefined : { wrapper: ({ children }) => <KitSettingsProvider value={{ gestures: { dragPx } }}>{children}</KitSettingsProvider> },
  );
  const list = view.getByTestId('list');
  list.setPointerCapture = vi.fn();
  list.releasePointerCapture = vi.fn();
  stubGeometry(list);
  const row = (id: string) => view.getByTestId(`row-${id}`);
  const rerender = (next: ReorderItem[], sel: string[] = selectedIds) => {
    view.rerender(
      <Harness items={next} selectedIds={sel} onReorder={onReorder} onPress={onPress} onRowClick={onRowClick} />,
    );
    stubGeometry(list);
  };
  const toggle = (id: string) => view.getByTestId(`toggle-${id}`);
  return { onReorder, onPress, onRowClick, list, row, toggle, rerender, unmount: view.unmount };
}

const press = (el: HTMLElement, y: number, extra: object = {}) =>
  fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 100, clientY: y, ...extra });
const move = (y: number, extra: object = {}) =>
  fireEvent.pointerMove(document, { pointerId: 1, clientX: 100, clientY: y, ...extra });
const release = (y: number) =>
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 100, clientY: y });

describe('useReorderDragList', () => {
  it('starts nothing from a press of any button but the primary one', () => {
    for (const button of [1, 2]) {
      const { onReorder, onPress, row, unmount } = setup(ITEMS, ['a']);
      press(row('c'), 80, { button });
      move(10);
      release(10);
      press(row('b'), 48, { button });
      release(48);
      expect(onReorder).not.toHaveBeenCalled();
      expect(onPress).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('plain pointerdown + pointerup (no move) does not fire onReorder', () => {
    const { onReorder, row } = setup(ITEMS, ['a']);
    press(row('b'), 48);
    release(48);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('drag past threshold + drop fires onReorder with [draggedId] when row is unselected', () => {
    const { onReorder, row } = setup(ITEMS, ['a']);
    press(row('c'), 80);
    move(10);
    release(10);
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder).toHaveBeenCalledWith(['c'], 0);
  });

  it('drops above a row from its upper half and below it from its lower half', () => {
    const { onReorder, row } = setup();
    // Row c spans y 64–96.
    press(row('a'), 16);
    move(70);
    expect(latest.targetIndex).toBe(2);
    move(90);
    expect(latest.targetIndex).toBe(3);
    release(90);
    expect(onReorder).toHaveBeenCalledWith(['a'], 3);
  });

  it('publishes no target while the drop would leave the dragged rows where they are', () => {
    const { row } = setup();
    // Row b spans y 32–64: its upper half is the gap right after a, a's own place.
    press(row('a'), 16);
    move(40);
    expect(latest.draggedIds).toEqual(['a']);
    expect(latest.targetIndex).toBeNull();
    move(70);
    expect(latest.targetIndex).toBe(2);
  });

  it('dragging a selected row moves entire selection as one block', () => {
    const { onReorder, row } = setup(ITEMS, ['a', 'c']);
    press(row('a'), 16);
    move(200);
    release(200);
    expect(onReorder).toHaveBeenCalledWith(['a', 'c'], ITEMS.length);
  });

  it('puts the ghost where it keeps the grabbed point of the row under the pointer, and clears it on drop', () => {
    const { row } = setup(ITEMS, ['a']);
    // Row c spans y 64–96; a press 16px into it keeps the ghost's top 16px above the pointer.
    press(row('c'), 80);
    move(150, { clientX: 130 });
    expect(latest.ghost).toEqual({ ids: ['c'], left: 30, top: 134, width: 200 });
    release(150);
    expect(latest.ghost).toBeNull();
  });

  it('ghosts the whole selection when a selected row is dragged', () => {
    const { row } = setup(ITEMS, ['a', 'c']);
    press(row('a'), 16);
    move(200);
    expect(latest.ghost?.ids).toEqual(['a', 'c']);
  });

  it('drop below all rows yields targetIndex = items.length', () => {
    const { onReorder, row } = setup();
    press(row('a'), 16);
    move(999);
    release(999);
    expect(onReorder).toHaveBeenCalledWith(['a'], ITEMS.length);
  });

  it('pointercancel during drag resets state without firing onReorder', () => {
    const { onReorder, row } = setup();
    press(row('a'), 16);
    move(64);
    fireEvent.pointerCancel(document, { pointerId: 1, clientX: 100, clientY: 64 });
    expect(onReorder).not.toHaveBeenCalled();
    expect(latest.draggedIds).toBeNull();
  });

  it('Escape during a drag resets state, and a later release reorders nothing', () => {
    const { onReorder, row } = setup();
    press(row('a'), 16);
    move(64);
    expect(latest.draggedIds).toEqual(['a']);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(latest.draggedIds).toBeNull();
    expect(latest.ghost).toBeNull();
    release(64);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('drop at the source row index is a no-op — does not fire onReorder', () => {
    const { onReorder, row } = setup();
    press(row('b'), 48);
    move(55); // engages
    move(48); // back to the source row
    release(48);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('a drop below a locked row cannot cross it', () => {
    const items: ReorderItem[] = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
      { id: 'wall', label: 'Wall', locked: true },
      { id: 'd', label: 'D' },
      { id: 'e', label: 'E' },
    ];
    const { onReorder, row } = setup(items);
    press(row('e'), 144);
    move(4);
    release(4);
    // Clamped to the first index below the wall, not to the top of the list.
    expect(onReorder).toHaveBeenCalledWith(['e'], 3);
  });

  it('a drop above a locked row cannot cross it', () => {
    const items: ReorderItem[] = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
      { id: 'wall', label: 'Wall', locked: true },
      { id: 'd', label: 'D' },
    ];
    const { onReorder, row } = setup(items);
    press(row('a'), 16);
    move(999);
    release(999);
    expect(onReorder).toHaveBeenCalledWith(['a'], 2);
  });

  it('keeps a drop inside the dragged row\'s group, its end gap included', () => {
    const items: ReorderItem[] = [
      { id: 'a', label: 'A', group: 'x' },
      { id: 'b', label: 'B', group: 'x' },
      { id: 'c', label: 'C', group: 'y' },
      { id: 'd', label: 'D', group: 'y' },
    ];
    const { onReorder, row } = setup(items);
    press(row('a'), 16);
    move(999);
    release(999);
    expect(onReorder).toHaveBeenCalledWith(['a'], 2);
  });

  it('drops selection members that sit on the far side of a wall', () => {
    const items: ReorderItem[] = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
      { id: 'wall', label: 'Wall', locked: true },
      { id: 'd', label: 'D' },
    ];
    const { onReorder, row } = setup(items, ['a', 'd']);
    press(row('a'), 16);
    move(999);
    release(999);
    // 'd' sits past the wall and is dropped from the drag; 'a' stops at it.
    expect(onReorder).toHaveBeenCalledWith(['a'], 2);
  });

  it('a locked row cannot be dragged at all', () => {
    const items: ReorderItem[] = [
      { id: 'wall', label: 'Wall', locked: true },
      { id: 'b', label: 'B' },
    ];
    const { onReorder, row } = setup(items);
    press(row('wall'), 16);
    move(999);
    release(999);
    expect(onReorder).not.toHaveBeenCalled();
    expect(latest.draggedIds).toBeNull();
  });

  it('state.draggedIds is null when idle, populated when actively dragging', () => {
    const { row } = setup(ITEMS, ['a', 'b']);
    expect(latest.draggedIds).toBeNull();
    press(row('a'), 16);
    expect(latest.draggedIds).toBeNull(); // still pending, sub-threshold
    move(64);
    expect(latest.draggedIds).toEqual(['a', 'b']);
    release(64);
    expect(latest.draggedIds).toBeNull();
  });

  it('keeps the drag alive when capture is lost and the list is still mounted', () => {
    const { onReorder, list, row } = setup();
    press(row('a'), 16);
    move(999);
    // Chrome releases capture a beat before it delivers pointerup, so ending
    // the drag here throws away a drop that has already been dispatched. The
    // other half of the rule — a detached origin does cancel — belongs to
    // pointerSession.test.ts, which owns it without React in the way.
    fireEvent(list, new PointerEvent('lostpointercapture', { pointerId: 1, bubbles: true }));
    expect(latest.draggedIds).toEqual(['a']);
    release(999);
    expect(onReorder).toHaveBeenCalledWith(['a'], ITEMS.length);
  });

  it('reads a move with no button held as the release that never arrived', () => {
    const { onReorder, row } = setup();
    press(row('a'), 16, { buttons: 1 });
    move(999, { buttons: 1 });
    expect(latest.draggedIds).toEqual(['a']);
    move(999, { buttons: 0 });
    expect(onReorder).toHaveBeenCalledWith(['a'], ITEMS.length);
    expect(latest.draggedIds).toBeNull();
  });

  it('ends the drag without a drop when the dragged row leaves the list mid-gesture', () => {
    const { onReorder, row, rerender } = setup();
    press(row('d'), 112);
    move(10);
    rerender(ITEMS.filter((it) => it.id !== 'd'));
    release(10);
    expect(onReorder).not.toHaveBeenCalled();
    expect(latest.draggedIds).toBeNull();
  });

  it('releases the pointer when the list unmounts mid-drag', () => {
    // Proxy assertion: jsdom's pointer capture records the call and retargets
    // nothing, so this can only show that the session tore itself down.
    const { onReorder, list, row, unmount } = setup();
    press(row('a'), 16);
    move(999);
    unmount();
    expect(list.releasePointerCapture).toHaveBeenCalledWith(1);
    release(999);
    expect(onReorder).not.toHaveBeenCalled();
  });
});

describe('useReorderDragList rowSelector', () => {
  function Sliced({ onReorder }: { onReorder: (ids: string[], target: number) => void }) {
    const items = [{ id: 'a', label: 'A' }, { id: 'cut', label: '' }, { id: 'b', label: 'B' }];
    const drag = useReorderDragList({ items, selectedIds: [], onReorder, rowSelector: '[data-row]' });
    latest = drag.state;
    return (
      <div data-testid="list" ref={drag.containerProps.ref as RefCallback<HTMLDivElement>}>
        <div data-testid="row-a" data-row {...drag.rowProps('a', 0)} />
        <div data-reorder-skip="" />
        <div data-testid="cut" data-row data-reorder-skip="" />
        <div data-testid="row-b" data-row {...drag.rowProps('b', 2)} />
      </div>
    );
  }

  it('measures a child it names as a row even when marked to skip', () => {
    const onReorder = vi.fn();
    const view = render(<Sliced onReorder={onReorder} />);
    const list = view.getByTestId('list');
    list.setPointerCapture = vi.fn();
    list.releasePointerCapture = vi.fn();
    stubGeometry(list);
    // a, the bare skipped child, the cut and b span 0–32, 32–64, 64–96 and 96–128: the cut's midpoint, 80, splits the
    // gap above it from the gap below it, which is b's own.
    press(view.getByTestId('row-b'), 112);
    move(90);
    expect(latest.targetIndex).toBe(null);
    move(70);
    expect(latest.targetIndex).toBe(1);
    release(70);
    expect(onReorder).toHaveBeenCalledWith(['b'], 1);
  });
});

describe('useReorderDragList threshold', () => {
  it('engages only past the gestures.dragPx kit setting', () => {
    const { row } = setup(ITEMS, [], 40);
    press(row('a'), 16);
    move(46);
    expect(latest.draggedIds).toBeNull();
    move(60);
    expect(latest.draggedIds).toEqual(['a']);
    release(60);
  });
});

describe('useReorderDragList press intent', () => {
  it('reports a press that never crossed the drag threshold', () => {
    const { row, onPress, onReorder } = setup();
    press(row('b'), 40);
    release(40);
    expect(onPress).toHaveBeenCalledWith('b', expect.objectContaining({ shiftKey: false }));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('reports the modifiers held at press, not at release', () => {
    const { row, onPress } = setup();
    press(row('b'), 40, { shiftKey: true });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 100, clientY: 40, shiftKey: false });
    expect(onPress).toHaveBeenCalledWith('b', expect.objectContaining({ shiftKey: true }));
  });

  it('does not report a press that became a drag', () => {
    const { row, onPress, onReorder } = setup();
    press(row('a'), 8);
    move(8);
    move(100);
    release(100);
    expect(onPress).not.toHaveBeenCalled();
    expect(onReorder).toHaveBeenCalled();
  });

  it('reports a press on a locked row, which can be selected but not dragged', () => {
    const items: ReorderItem[] = [{ id: 'a', label: 'A', locked: true }, ...ITEMS.slice(1)];
    const { row, onPress, onReorder } = setup(items);
    press(row('a'), 8);
    move(8);
    move(100);
    release(100);
    expect(onPress).toHaveBeenCalledWith('a', expect.anything());
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('does not report a press the session cancelled', () => {
    const { row, onPress } = setup();
    press(row('b'), 40);
    // pointercancel, not a lost capture: capture goes away on its own a beat
    // before every ordinary release, so it cannot be what cancels a session.
    fireEvent.pointerCancel(document, { pointerId: 1, clientX: 100, clientY: 40 });
    release(40);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('reports a press whose release the window never delivered', () => {
    const { row, onPress } = setup();
    // buttons: 1 on the press arms the missed-release rule; a move reporting
    // no held button is the release that landed on another window.
    press(row('c'), 72, { buttons: 1 });
    move(72, { buttons: 0 });
    expect(onPress).toHaveBeenCalledWith('c', expect.anything());
  });
});

describe('useReorderDragList row controls', () => {
  it('leaves a press on a control inside the row to the control', () => {
    const { onPress, onReorder, list, toggle } = setup();
    press(toggle('b'), 48);
    move(200);
    release(200);
    expect(list.setPointerCapture).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('reports a press once, even if the browser also delivers its click to the row', () => {
    const { onPress, onRowClick, row } = setup();
    press(row('b'), 48);
    release(48);
    fireEvent.click(row('b'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('lets a later click through, as a key raises', () => {
    const { onRowClick, row } = setup();
    press(row('b'), 48);
    release(48);
    fireEvent.keyDown(row('b'), { key: 'Enter' });
    fireEvent.click(row('b'));
    expect(onRowClick).toHaveBeenCalledWith('b');
  });
});

describe('useReorderDragList nudge', () => {
  it('moves an unselected row up one place', () => {
    const { onReorder } = setup(ITEMS, ['a']);
    handlers!.nudge('c', 2, -1);
    expect(onReorder).toHaveBeenCalledWith(['c'], 1);
  });

  it('moves a row down one place, as an insertion index past its neighbor', () => {
    const { onReorder } = setup();
    handlers!.nudge('b', 1, 1);
    expect(onReorder).toHaveBeenCalledWith(['b'], 3);
  });

  it('moves the whole selection when the row is part of it', () => {
    const { onReorder } = setup(ITEMS, ['b', 'c']);
    handlers!.nudge('c', 2, -1);
    expect(onReorder).toHaveBeenCalledWith(['b', 'c'], 0);
  });

  it('does nothing at either end', () => {
    const { onReorder } = setup();
    handlers!.nudge('a', 0, -1);
    handlers!.nudge('d', 3, 1);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('treats a locked row as a wall and cannot move a locked row', () => {
    const items = [{ id: 'page', label: 'Page', locked: true }, ...ITEMS];
    const { onReorder } = setup(items);
    handlers!.nudge('a', 1, -1);
    handlers!.nudge('page', 0, 1);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('treats another group\'s row as a wall', () => {
    const items: ReorderItem[] = ITEMS.map((it, i) => ({ ...it, group: i < 2 ? 'x' : 'y' }));
    const { onReorder } = setup(items);
    handlers!.nudge('b', 1, 1);
    handlers!.nudge('c', 2, -1);
    expect(onReorder).not.toHaveBeenCalled();
    handlers!.nudge('a', 0, 1);
    expect(onReorder).toHaveBeenCalledWith(['a'], 2);
  });

  it('reports whether it moved anything', () => {
    setup();
    expect(handlers!.nudge('a', 0, -1)).toBe(false);
    expect(handlers!.nudge('a', 0, 1)).toBe(true);
  });

  it('reports to the committed callbacks, not an abandoned render\'s', () => {
    const committed = { onReorder: vi.fn(), onPress: vi.fn() };
    const abandoned = { onReorder: vi.fn(), onPress: vi.fn() };
    renderThenAbandon(committed, abandoned, (cbs) => <Harness items={ITEMS} selectedIds={[]} {...cbs} />);
    const list = document.querySelector<HTMLElement>('[data-testid="list"]')!;
    list.setPointerCapture = vi.fn();
    list.releasePointerCapture = vi.fn();
    stubGeometry(list);
    const row = (id: string) => document.querySelector<HTMLElement>(`[data-testid="row-${id}"]`)!;
    press(row('c'), 80);
    move(10);
    release(10);
    press(row('b'), 48);
    release(48);
    expect(abandoned.onReorder).not.toHaveBeenCalled();
    expect(abandoned.onPress).not.toHaveBeenCalled();
    expect(committed.onReorder).toHaveBeenCalledWith(['c'], 0);
    expect(committed.onPress).toHaveBeenCalledWith('b', expect.anything());
  });
});

describe('useReorderDragList — a row of items', () => {
  it('measures the drop along x with axis x', () => {
    const onReorder = vi.fn();
    const view = render(<Harness items={ITEMS} selectedIds={[]} onReorder={onReorder} axis="x" />);
    const list = view.getByTestId('list');
    list.setPointerCapture = vi.fn();
    list.releasePointerCapture = vi.fn();
    (Array.from(list.children) as HTMLElement[]).forEach((el, i) => {
      Object.defineProperty(el, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({ x: i * 80, y: 0, top: 0, left: i * 80, right: (i + 1) * 80, bottom: 30, width: 80, height: 30 } as DOMRect),
      });
    });
    fireEvent.pointerDown(view.getByTestId('row-a'), { pointerId: 1, button: 0, clientX: 40, clientY: 15 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 200, clientY: 15 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 290, clientY: 15 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 290, clientY: 15 });
    expect(onReorder).toHaveBeenCalledWith(['a'], 4);
  });
});
