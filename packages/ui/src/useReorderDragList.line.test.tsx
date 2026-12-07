import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { RefCallback } from 'react';
import { useReorderDragList, type ReorderItem, type ReorderLine } from './useReorderDragList';

const ITEMS: ReorderItem[] = ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id }));
const ROW = 32;
const LOOP = ITEMS.length * ROW;

/** A closed line down the column: the pointer's y wraps every `LOOP` px, unwrapped about `about` when given. */
const loop: ReorderLine = {
  row: (el) => ({ start: Number(el.dataset.at), length: ROW }),
  pointer: ({ clientY }, about) => {
    const raw = ((clientY % LOOP) + LOOP) % LOOP;
    return about === undefined ? raw : raw + LOOP * Math.round((about - raw) / LOOP);
  },
};

function Harness({ onReorder }: { onReorder: (ids: string[], at: number) => void }) {
  const drag = useReorderDragList({ items: ITEMS, selectedIds: [], onReorder, line: loop });
  return (
    <div data-testid="list" ref={drag.containerProps.ref as RefCallback<HTMLDivElement>}>
      {ITEMS.map((it, i) => <div key={it.id} data-testid={`row-${it.id}`} data-at={i * ROW} {...drag.rowProps(it.id, i)} />)}
    </div>
  );
}

describe('useReorderDragList along a closed line', () => {
  it('reads a drag across the seam on past the end, not back at the start', () => {
    const onReorder = vi.fn();
    const view = render(<Harness onReorder={onReorder} />);
    const list = view.getByTestId('list');
    list.setPointerCapture = vi.fn();
    list.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(view.getByTestId('row-c'), { pointerId: 1, button: 0, clientX: 0, clientY: 80 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 0, clientY: 120 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 0, clientY: 135 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 0, clientY: 135 });
    expect(onReorder).toHaveBeenCalledWith(['c'], ITEMS.length);
  });
});
