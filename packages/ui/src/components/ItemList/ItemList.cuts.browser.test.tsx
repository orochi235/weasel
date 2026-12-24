import '@weasel-js/theme/tokens.css';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useState } from 'react';
import { userEvent } from 'vitest/browser';
import { ItemList, type ItemListProps } from '@weasel-js/ui/components/ItemList';
import { useReorderDragList, type ReorderItem } from '@weasel-js/ui';

// What the cut stories show, checked where layout and hit-testing are real.

afterEach(cleanup);

const IDS = ['draft', 'outline', 'sketch', 'ink', 'color', 'letter', 'proof', 'ship'];
const rowsOf = (ids: readonly string[]) => ids.map((id) => ({ id, label: id }));

function Cuts(props: Partial<ItemListProps> & { initial?: string[]; seen?(cuts: string[]): void }) {
  const { initial = ['sketch', 'letter'], seen, ...rest } = props;
  const [cuts, setCuts] = useState<string[]>(initial);
  return (
    <ItemList
      rows={rowsOf(IDS)}
      selectionMode="single"
      onAction={() => {}}
      containerProps={{ 'aria-label': 'Tasks' }}
      cuts={cuts}
      onCutsChange={(next) => { setCuts(next); seen?.(next); }}
      {...rest}
    />
  );
}

const bars = () => screen.getAllByRole('separator');
const option = (name: string) => screen.getByRole('gridcell', { name });
const mid = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const fire = (type: string, at: { x: number; y: number }, init: PointerEventInit = {}) => act(() => {
  const el = document.elementFromPoint(at.x, at.y) ?? document.body;
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1,
    clientX: at.x, clientY: at.y, ...init,
  }));
});
/** Presses `bar`'s middle and drags it through `path`, without releasing. */
const dragFrom = (bar: Element, ...path: { x: number; y: number }[]) => {
  const start = mid(bar);
  fire('pointerdown', start);
  for (const at of path) fire('pointermove', at);
};
const release = (at: { x: number; y: number }) => fire('pointerup', at, { buttons: 0 });
const order = () => Array.from(screen.getByRole('grid').children)
  .map((el) => (el.querySelector('[role="separator"]') ? '|' : el.textContent))
  .join(' ');

const below = (name: string) => ({ x: mid(option(name)).x, y: mid(option(name)).y + 2 });

test('a dragged cut follows the pointer gap to gap and reports once, at the release', () => {
  const seen = vi.fn();
  render(<Cuts seen={seen} />);
  dragFrom(bars()[0]!, below('outline'), below('sketch'));
  expect(order()).toBe('draft outline sketch | ink color | letter proof ship');
  expect(seen).not.toHaveBeenCalled();
  release(below('sketch'));
  expect(seen).toHaveBeenCalledTimes(1);
  expect(seen).toHaveBeenLastCalledWith(['ink', 'letter']);
});

test('a row inserted mid-drag moves the cut to the gap now under the still pointer', () => {
  const seen = vi.fn();
  const { rerender } = render(<Cuts seen={seen} />);
  const at = below('ink');
  dragFrom(bars()[0]!, at);
  expect(order()).toBe('draft outline sketch ink | color | letter proof ship');
  rerender(<Cuts seen={seen} rows={rowsOf(['new', ...IDS])} />);
  expect(order()).toBe('new draft outline sketch | ink color | letter proof ship');
  release(at);
  expect(seen).toHaveBeenCalledTimes(1);
  expect(seen).toHaveBeenLastCalledWith(['ink', 'letter']);
});

test('a dragged cut stops at its neighbor', () => {
  const seen = vi.fn();
  render(<Cuts seen={seen} />);
  dragFrom(bars()[0]!, below('ink'), below('ship'));
  release(below('ship'));
  expect(seen).toHaveBeenLastCalledWith(['color', 'letter']);
  expect(order()).toBe('draft outline sketch ink | color | letter proof ship');
});

test('Escape mid-drag puts the cut back and reports nothing', () => {
  const seen = vi.fn();
  render(<Cuts seen={seen} />);
  dragFrom(bars()[0]!, below('ink'));
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  expect(order()).toBe('draft outline | sketch ink color | letter proof ship');
  release(below('ink'));
  expect(seen).not.toHaveBeenCalled();
});

test('minGroup holds a dragged cut that many rows from either end', () => {
  const seen = vi.fn();
  render(<Cuts initial={['color']} minGroup={3} seen={seen} />);
  const top = { x: mid(option('draft')).x, y: mid(option('draft')).y - 30 };
  dragFrom(bars()[0]!, top);
  release(top);
  expect(seen).toHaveBeenLastCalledWith(['ink']);
  dragFrom(bars()[0]!, below('ship'));
  release(below('ship'));
  expect(seen).toHaveBeenLastCalledWith(['letter']);
});

test('a label sits on the cut, its line running either side of it at its middle', () => {
  render(<Cuts cutLabel={(g) => `Stage ${g.index + 1}`} />);
  const bar = bars()[0]!;
  const label = screen.getByText('Stage 2');
  const [left, right] = Array.from(bar.children).filter((el) => el.tagName === 'SPAN' && el !== label);
  const l = label.getBoundingClientRect();
  expect(left!.getBoundingClientRect().right).toBeLessThanOrEqual(l.left);
  expect(right!.getBoundingClientRect().left).toBeGreaterThanOrEqual(l.right);
  expect(Math.abs(mid(left!).y - mid(label).y)).toBeLessThanOrEqual(1);
  expect(bar).toHaveAccessibleName('Stage 2');
});

test('each group head sits above its first row', () => {
  render(<Cuts renderGroup={(g) => `Head ${g.index}`} />);
  // The head's cell has no box of its own.
  const head = screen.getByText('Head 1').closest('[role="row"]')!.getBoundingClientRect();
  expect(head.height).toBeGreaterThan(0);
  expect(head.bottom).toBeLessThanOrEqual(option('sketch').getBoundingClientRect().top);
  expect(bars()[0]!.getBoundingClientRect().bottom).toBeLessThanOrEqual(head.top);
});

test('a horizontal list lays its rows in a line, stands its cuts upright, and drags them sideways', () => {
  const seen = vi.fn();
  render(<Cuts axis="x" initial={['ink']} seen={seen} />);
  expect(option('ship').getBoundingClientRect().top).toBe(option('draft').getBoundingClientRect().top);
  const bar = bars()[0]!.getBoundingClientRect();
  expect(bar.height).toBeGreaterThan(bar.width);
  const to = { x: mid(option('color')).x + 2, y: mid(option('color')).y };
  dragFrom(bars()[0]!, to);
  release(to);
  expect(seen).toHaveBeenLastCalledWith(['letter']);
});

function Reorder() {
  const [items, setItems] = useState<ReorderItem[]>(rowsOf(IDS));
  const [cuts, setCuts] = useState<string[]>(['sketch', 'letter']);
  const drag = useReorderDragList({
    items,
    selectedIds: [],
    onPress: () => {},
    onReorder: (ids, target) => setItems((cur) => {
      const moving = cur.filter((it) => ids.includes(it.id));
      return [...cur.slice(0, target).filter((it) => !ids.includes(it.id)), ...moving, ...cur.slice(target).filter((it) => !ids.includes(it.id))];
    }),
  });
  return (
    <ItemList
      ref={drag.containerProps.ref}
      selectionMode="single"
      onAction={() => {}}
      onNudge={drag.nudge}
      containerProps={{ 'aria-label': 'Tasks' }}
      cuts={cuts}
      onCutsChange={setCuts}
      rows={items.map((it, i) => ({ id: it.id, label: it.label, rowProps: drag.rowProps(it.id, i) }))}
    />
  );
}

test('a group\'s first row moved carries the cut with it', () => {
  render(<Reorder />);
  act(() => { option('sketch').focus(); });
  act(() => { option('sketch').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true })); });
  expect(order()).toBe('draft outline ink | sketch color | letter proof ship');
});

test('a read-only list\'s cuts do not drag', () => {
  const seen = vi.fn();
  render(<Cuts readOnly seen={seen} />);
  dragFrom(bars()[0]!, below('ink'));
  release(below('ink'));
  expect(seen).not.toHaveBeenCalled();
  expect(order()).toBe('draft outline | sketch ink color | letter proof ship');
});

test('Delete on a cut mid-drag removes it, and the release then moves nothing', () => {
  const seen = vi.fn();
  render(<Cuts seen={seen} />);
  dragFrom(bars()[0]!, below('ink'));
  act(() => { bars()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true })); });
  expect(seen).toHaveBeenLastCalledWith(['letter']);
  release(below('ink'));
  expect(seen).toHaveBeenCalledTimes(1);
  expect(order()).toBe('draft outline sketch ink color | letter proof ship');
});

test('a list made read-only mid-drag puts the cut back and reports nothing at the release', () => {
  const seen = vi.fn();
  const { rerender } = render(<Cuts seen={seen} />);
  dragFrom(bars()[0]!, below('ink'));
  rerender(<Cuts seen={seen} readOnly />);
  expect(order()).toBe('draft outline | sketch ink color | letter proof ship');
  release(below('ink'));
  expect(seen).not.toHaveBeenCalled();
});

test('a right-to-left horizontal list drags its cuts the way its rows run', () => {
  const seen = vi.fn();
  render(<div dir="rtl"><Cuts axis="x" initial={['ink']} seen={seen} /></div>);
  expect(option('ship').getBoundingClientRect().right).toBeLessThan(option('draft').getBoundingClientRect().left);
  const to = { x: mid(option('color')).x - 2, y: mid(option('color')).y };
  dragFrom(bars()[0]!, to);
  release(to);
  expect(seen).toHaveBeenLastCalledWith(['letter']);
});

test('a grid list with editable cuts still activates a row clicked on its label, and its bars still drag', async () => {
  const onAction = vi.fn();
  const seen = vi.fn();
  const rows = rowsOf(IDS).map((row) => ({ ...row, trailing: <button type="button">Hide {row.id}</button> }));
  render(<Cuts rows={rows} selectionMode={undefined} onAction={onAction} seen={seen} />);
  const cell = screen.getAllByRole('gridcell').find((el) => el.textContent === 'outline')!;
  await userEvent.click(cell);
  expect(onAction).toHaveBeenCalledWith('outline', 1, expect.anything());
  const to = { x: mid(cell).x, y: mid(screen.getAllByRole('gridcell').find((el) => el.textContent === 'ink')!).y + 2 };
  dragFrom(bars()[0]!, to);
  release(to);
  expect(seen).toHaveBeenLastCalledWith(['color', 'letter']);
});
