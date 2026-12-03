import { expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { RefCallback } from 'react';
import { useReorderDragList, type ReorderItem } from './useReorderDragList';

const ROW_H = 32;

function List({ items, onReorder }: { items: ReorderItem[]; onReorder: (ids: string[], at: number) => void }) {
  const drag = useReorderDragList({ items, selectedIds: [], onReorder });
  return (
    <div data-testid="list" ref={drag.containerProps.ref as RefCallback<HTMLDivElement>}>
      {items.map((it, i) => <div key={it.id} data-testid={`row-${it.id}`} {...drag.rowProps(it.id, i)} />)}
    </div>
  );
}

/** Each row 32px tall at wherever it stands now, since rows come and go during these drags. */
function stubGeometry(list: HTMLElement) {
  for (const row of Array.from(list.children) as HTMLElement[]) {
    row.getBoundingClientRect = () => {
      const i = Array.from(list.children).indexOf(row);
      return { x: 0, y: i * ROW_H, top: i * ROW_H, left: 0, right: 200, bottom: (i + 1) * ROW_H, width: 200, height: ROW_H } as DOMRect;
    };
  }
}

it('bounds a drop by the locked rows around the dragged row where it stands now, not where it was pressed', () => {
  const onReorder = vi.fn();
  const before: ReorderItem[] = [{ id: 'a', label: 'A' }, { id: 'wall', label: 'Wall', locked: true }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }];
  const view = render(<List items={before} onReorder={onReorder} />);
  const list = view.getByTestId('list');
  list.setPointerCapture = vi.fn();
  list.releasePointerCapture = vi.fn();
  stubGeometry(list);
  fireEvent.pointerDown(view.getByTestId('row-b'), { pointerId: 1, button: 0, clientX: 100, clientY: 80 });
  fireEvent.pointerMove(document, { pointerId: 1, clientX: 100, clientY: 120 });
  view.rerender(<List items={[{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }, ...before]} onReorder={onReorder} />);
  stubGeometry(list);
  fireEvent.pointerMove(document, { pointerId: 1, clientX: 100, clientY: 4 });
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 100, clientY: 4 });
  expect(onReorder).not.toHaveBeenCalled();
});
