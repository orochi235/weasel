/** Every way a press on a reorderable list's row ends, wherever its handler sits, and what each tells the list's owner. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, type RefCallback } from 'react';
import { useControlDrags } from '@weasel-js/routing/react';
import { useReorderDragList, type ReorderItem } from './useReorderDragList';

afterEach(cleanup);

const ITEMS: ReorderItem[] = ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id }));
const ROW = 30;

/** A control with a drag of its own. */
function Knob() {
  const ref = useRef<HTMLDivElement>(null);
  useControlDrags(ref, [{ id: 'knob', label: 'Knob', opens: 'press', begin: () => ({ move: () => {}, end: () => {} }) }]);
  return <div ref={ref} data-testid="knob" />;
}

function setup(props: { items?: ReorderItem[]; onReorder?(): void } = {}) {
  const heard: unknown[][] = [];
  function List({ items = ITEMS, mount = 0, onReorder }: { items?: ReorderItem[]; mount?: number; onReorder?(): void }) {
    const drag = useReorderDragList({
      items, selectedIds: [],
      onReorder: (ids, to) => { heard.push(['reorder', ids, to]); onReorder?.(); },
      onPress: (id, mods) => { heard.push(['press', id, mods.shiftKey]); },
    });
    return (
      <>
        <div data-testid="list" data-dragging={drag.state.draggedIds?.join()} ref={drag.containerProps.ref as RefCallback<HTMLDivElement>}>
          {items.map((it, i) => (
            <div key={`${it.id}:${mount}`} data-testid={it.id} {...drag.rowProps(it.id, i)} onClick={() => { heard.push(['click', it.id]); }}>{it.id}{it.id === 'd' && <Knob />}</div>
          ))}
        </div>
        <span data-testid="grip" {...drag.rowProps('a', 0)} />
      </>
    );
  }
  const view = render(<List {...props} />);
  const list = screen.getByTestId('list');
  const stamp = () => {
    Array.from(list.children).forEach((row, i) => {
      row.getBoundingClientRect = () => ({ x: 0, y: i * ROW, top: i * ROW, left: 0, right: 100, bottom: (i + 1) * ROW, width: 100, height: ROW }) as DOMRect;
    });
  };
  stamp();
  return { heard, list, unmount: view.unmount, remountRows: () => { view.rerender(<List {...props} mount={1} />); stamp(); } };
}

const at = (y: number, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX: 50, clientY: y });
const row = (id: string) => screen.getByTestId(id);
const move = (y: number) => fireEvent.pointerMove(document, at(y));
const release = (y: number) => fireEvent.pointerUp(document, at(y, 0));
const REORDERED = [['reorder', ['a'], 3]];

describe('a press on a row', () => {
  it('let go after a drag reorders once and reports no press', () => {
    const { heard, list } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    move(40);
    expect(list.dataset.dragging).toBe('a');
    move(80);
    release(80);
    expect(heard).toEqual(REORDERED);
    expect(list.dataset.dragging).toBeUndefined();
  });

  it('ends when `onReorder` throws', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { heard, list } = setup({ onReorder: () => { throw new Error('gone'); } });
    fireEvent.pointerDown(row('a'), at(15));
    move(80);
    release(80);
    expect(heard).toEqual(REORDERED);
    expect(list.dataset.dragging).toBeUndefined();
    logged.mockRestore();
  });

  it('drops where it is let go, though no move reached there first', () => {
    const { heard } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    release(80);
    expect(heard).toEqual(REORDERED);
  });

  it('let go in place reports its press once, by the keys held at the press, though its click follows', () => {
    const { heard } = setup();
    fireEvent.pointerDown(row('b'), { ...at(45), shiftKey: true });
    move(47);
    release(47);
    fireEvent.click(row('b'));
    expect(heard).toEqual([['press', 'b', true]]);
  });

  it.each<[string, () => void]>([
    ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
    ['a new press of the same pointer', () => { fireEvent.pointerDown(document.body, at(0)); }],
  ])('dragged and then interrupted by %s reorders and reports nothing, then or later', (_, interrupt) => {
    const { heard, list } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    move(80);
    interrupt();
    expect(list.dataset.dragging).toBeUndefined();
    move(100);
    release(100);
    expect(heard).toEqual([]);
  });

  it.each<[string, () => void]>([
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
  ])('interrupted before it moves by %s reports no press', (_, interrupt) => {
    const { heard } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    interrupt();
    release(15);
    expect(heard).toEqual([]);
  });

  it('reports its press for a release the page never saw short of the threshold, and reorders nothing wherever the pointer comes back', () => {
    const { heard } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    fireEvent.pointerMove(document, at(80, 0));
    expect(heard).toEqual([['press', 'a', false]]);
  });

  it('drops where the pointer comes back for a release the page never saw during a drag', () => {
    const { heard } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    move(40);
    fireEvent.pointerMove(document, at(80, 0));
    expect(heard).toEqual(REORDERED);
  });

  it('ends with the list, reordering nothing', () => {
    const { heard, unmount } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    move(80);
    unmount();
    release(80);
    expect(heard).toEqual([]);
  });

  it('belongs to the finger that began it', () => {
    const { heard } = setup();
    fireEvent.pointerDown(row('a'), at(15));
    move(40);
    fireEvent.pointerDown(row('d'), { ...at(105), pointerId: 2 });
    fireEvent.pointerMove(document, { ...at(0), pointerId: 2 });
    fireEvent.pointerUp(document, { ...at(0, 0), pointerId: 2 });
    expect(heard).toEqual([]);
    release(80);
    expect(heard).toEqual(REORDERED);
  });

  it('outlives the element it began on', () => {
    const { heard, remountRows } = setup();
    const began = row('a');
    fireEvent.pointerDown(began, at(15));
    move(40);
    remountRows();
    expect(began.isConnected).toBe(false);
    release(80);
    expect(heard).toEqual(REORDERED);
  });

  it('drags the row its handler was made for from an element outside the list', () => {
    const { heard } = setup();
    fireEvent.pointerDown(row('grip'), at(15));
    move(40);
    release(80);
    expect(heard).toEqual(REORDERED);
  });

  it('neither drags nor reports a press on a control in the row that drags', () => {
    const { heard } = setup();
    fireEvent.pointerDown(screen.getByTestId('knob'), at(105));
    move(10);
    release(10);
    expect(heard).toEqual([]);
  });

  // PROXY: jsdom's capture has no consequence. In a browser it keeps the hover and the cursor of what the drag passes over
  // from showing.
  it('captures the pointer to the list from the press, and lets it go however it ends', () => {
    const { list } = setup();
    const capture = list.setPointerCapture = vi.fn();
    const letGo = list.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(row('a'), at(15));
    expect(capture).toHaveBeenCalledWith(1);
    fireEvent.blur(window);
    expect(letGo).toHaveBeenCalledWith(1);
  });
});
