import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { CSSProperties } from 'react';
import { useReorderDragList, type ReorderDragState, type ReorderItem } from '@weasel-js/ui';

// A reorder drag held at the edge of the box its list scrolls in scrolls it, checked where layout and scrolling are real.

afterEach(cleanup);

const ROW = 40;
const itemsOf = (n: number, locked: number[] = [], prefix = 'r'): ReorderItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, label: `${prefix}${i}`, locked: locked.includes(i) }));

function List(props: {
  items: ReorderItem[];
  axis?: 'x' | 'y';
  dir?: 'ltr' | 'rtl';
  style?: CSSProperties;
  seen?(state: ReorderDragState): void;
  onReorder?(ids: string[], target: number): void;
}) {
  const { items, axis = 'y', dir, style, seen, onReorder = () => {} } = props;
  const drag = useReorderDragList({ items, selectedIds: [], axis, onReorder });
  seen?.(drag.state);
  const across = axis === 'x';
  return (
    <div
      {...drag.containerProps}
      data-testid="list"
      dir={dir}
      style={across
        ? { display: 'flex', width: 200, overflowX: 'auto', ...style }
        : { height: 200, overflowY: 'auto', ...style }}
    >
      {items.map((it, i) => (
        <div key={it.id} {...drag.rowProps(it.id, i)} style={{ flex: 'none', height: ROW, width: across ? 60 : undefined }}>
          {it.id}
        </div>
      ))}
    </div>
  );
}

const fire = (type: string, at: { x: number; y: number }, init: PointerEventInit = {}) => act(() => {
  const el = document.elementFromPoint(at.x, at.y) ?? document.body;
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1,
    clientX: at.x, clientY: at.y, ...init,
  }));
});
const mid = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
/** Presses the row `id` and drags it, past the threshold, to `to`, without releasing. */
const dragTo = (id: string, to: { x: number; y: number }) => {
  const start = mid(screen.getByText(id));
  fire('pointerdown', start);
  fire('pointermove', { x: start.x + 1, y: start.y + 12 });
  fire('pointermove', to);
};
const list = () => screen.getByTestId('list');
const frames = (ms: number) => act(() => new Promise<void>((done) => { setTimeout(done, ms); }));

test('a drag held at the bottom edge scrolls the list, and the drop index advances while the pointer is still', async () => {
  let state: ReorderDragState | null = null;
  const onReorder = vi.fn();
  render(<List items={itemsOf(30)} seen={(s) => { state = s; }} onReorder={onReorder} />);
  const box = list().getBoundingClientRect();
  const edge = { x: box.left + 20, y: box.bottom - 4 };
  dragTo('r0', edge);
  const first = state!.targetIndex!;
  expect(first).toBeGreaterThan(0);
  await vi.waitFor(() => {
    expect(list().scrollTop).toBeGreaterThan(4 * ROW);
    expect(state!.targetIndex).toBeGreaterThan(first + 3);
  });
  fire('pointerup', edge, { buttons: 0 });
  expect(onReorder).toHaveBeenCalledTimes(1);
  expect(onReorder.mock.calls[0]![1]).toBeGreaterThan(first + 3);
  // Released, it scrolls no further.
  const held = list().scrollTop;
  await frames(150);
  expect(list().scrollTop).toBe(held);
});

test('a pointer past the edge keeps scrolling, and a cancel leaves the scroll where it is', async () => {
  render(<List items={itemsOf(60)} />);
  const box = list().getBoundingClientRect();
  const past = { x: box.left + 20, y: box.bottom + 150 };
  dragTo('r0', past);
  await vi.waitFor(() => { expect(list().scrollTop).toBeGreaterThan(3 * ROW); });
  fire('pointercancel', past, { buttons: 0 });
  const held = list().scrollTop;
  await frames(150);
  expect(list().scrollTop).toBe(held);
  expect(held).toBeGreaterThan(0);
});

test('a scroll stops where a locked row walls the dragged row\'s segment', async () => {
  // Row 12 is locked, so a drag of row 0 can land no lower than after row 11, whose bottom is 480 px down.
  render(<List items={itemsOf(30, [12])} />);
  const box = list().getBoundingClientRect();
  dragTo('r0', { x: box.left + 20, y: box.bottom + 50 });
  await vi.waitFor(() => { expect(list().scrollTop).toBeGreaterThan(12 * ROW - 200 - 2); });
  await frames(200);
  expect(Math.abs(list().scrollTop - (12 * ROW - 200))).toBeLessThanOrEqual(1);
  fire('pointerup', { x: box.left + 20, y: box.bottom + 50 }, { buttons: 0 });
});

test('rows added above mid-scroll keep the scroll going and the drag dropping', async () => {
  let state: ReorderDragState | null = null;
  const { rerender } = render(<List items={itemsOf(40)} seen={(s) => { state = s; }} />);
  const box = list().getBoundingClientRect();
  const edge = { x: box.left + 20, y: box.bottom - 2 };
  dragTo('r0', edge);
  await vi.waitFor(() => { expect(list().scrollTop).toBeGreaterThan(2 * ROW); });
  rerender(<List items={[...itemsOf(5, [], 'new'), ...itemsOf(40)]} seen={(s) => { state = s; }} />);
  const after = list().scrollTop;
  await vi.waitFor(() => { expect(list().scrollTop).toBeGreaterThan(after + 2 * ROW); });
  expect(state!.draggedIds).toEqual(['r0']);
  expect(state!.targetIndex).not.toBeNull();
  fire('pointerup', edge, { buttons: 0 });
});

test('nested scrollers: the innermost scrolls first, then the next out once it can go no further', async () => {
  function Nested() {
    return (
      <div data-testid="outer" style={{ height: 300, overflowY: 'auto' }}>
        <div style={{ height: 100 }} />
        <List items={itemsOf(10)} />
        <div style={{ height: 600 }} />
      </div>
    );
  }
  render(<Nested />);
  const outer = screen.getByTestId('outer');
  const box = list().getBoundingClientRect();
  // The list's bottom is the outer box's bottom too, so the pointer pushes both.
  const edge = { x: box.left + 20, y: box.bottom - 2 };
  dragTo('r0', edge);
  await vi.waitFor(() => { expect(list().scrollTop).toBeGreaterThan(0); });
  expect(outer.scrollTop).toBe(0);
  await vi.waitFor(() => { expect(outer.scrollTop).toBeGreaterThan(0); });
  expect(Math.abs(list().scrollTop - (10 * ROW - 200))).toBeLessThanOrEqual(1);
  fire('pointerup', edge, { buttons: 0 });
});

test('a right-to-left row of tabs scrolls toward its end, on the left', async () => {
  render(<List items={itemsOf(20)} axis="x" dir="rtl" />);
  const box = list().getBoundingClientRect();
  const first = screen.getByText('r0').getBoundingClientRect();
  // Right to left, the first tab is at the right, and the rest run off to the left.
  expect(first.right).toBeGreaterThan(box.right - 70);
  const edge = { x: box.left + 2, y: box.top + ROW / 2 };
  const start = mid(screen.getByText('r0'));
  fire('pointerdown', start);
  fire('pointermove', { x: start.x - 12, y: start.y });
  fire('pointermove', edge);
  await vi.waitFor(() => { expect(list().scrollLeft).toBeLessThan(-60); });
  fire('pointerup', edge, { buttons: 0 });
});
