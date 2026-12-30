import { useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { DataGrid, type DataGridColumn } from './DataGrid';

interface Row { id: string; name: string; count: number }
const ROWS: Row[] = [
  { id: 'a', name: 'Alpha', count: 3 },
  { id: 'b', name: 'Beta', count: 1 },
];
const NAME: DataGridColumn<Row> = { id: 'name', header: 'Name' };
const COUNT: DataGridColumn<Row> = { id: 'count', header: 'Count' };

afterEach(() => { vi.unstubAllGlobals(); });

const pointer = (type: string, y: number) =>
  new PointerEvent(type, { clientX: 20, clientY: y, bubbles: true, cancelable: true, pointerId: 1 });

/** Stub row geometry, header at 0..30 and a 30px row each, then press row a's handle and drag it down. */
function dragA(container: HTMLElement): void {
  [...container.querySelectorAll('tbody tr')].forEach((row, i) => {
    const top = (i + 1) * 30;
    Object.defineProperty(row, 'getBoundingClientRect', {
      value: () => ({ x: 0, y: top, top, left: 0, right: 300, bottom: top + 30, width: 300, height: 30 }) as unknown as DOMRect,
    });
  });
  const handle = screen.getAllByRole('button', { name: /^Drag to reorder / })[0]!;
  fireEvent(handle, pointer('pointerdown', 45));
  fireEvent(handle, pointer('pointermove', 85));
}

const ghost = () => document.querySelector('[class*="_ghost_"]');

describe('DataGrid drag ghost', () => {
  it('copies the dragged row rather than mounting its cells again, with no second id', () => {
    let mounts = 0;
    function Field({ row }: { row: Row }) {
      const [value] = useState(row.name);
      useEffect(() => { mounts++; }, []);
      return <input id={`field-${row.id}`} name="field" defaultValue={value} aria-label={row.name} />;
    }
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => <Field row={r} /> }];
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={columns} onReorder={() => {}} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Alpha' }), { target: { value: 'typed' } });
    expect(mounts).toBe(2);
    dragA(container);
    expect(ghost()).not.toBeNull();
    expect(mounts).toBe(2);
    expect(document.querySelectorAll('#field-a')).toHaveLength(1);
    const copy = ghost()!.querySelector('input')!;
    expect(copy).not.toHaveAttribute('id');
    expect(copy).not.toHaveAttribute('name');
    expect(copy.value).toBe('typed');
  });

  it('carries the caller\'s row class, and none of the grid\'s drag state', () => {
    const { container } = render(
      <DataGrid<Row> rows={ROWS} columns={[NAME]} onReorder={() => {}} rowClassName={(r) => `verdict-${r.id}`} />,
    );
    dragA(container);
    const tr = ghost()!.querySelector('tr')!;
    expect(tr).toHaveClass('verdict-a');
    expect(tr.className).not.toMatch(/_dragging_|_drop(Before|After)_/);
    expect(tr.textContent).toBe('Alpha');
    expect(tr.querySelector('button')).toBeNull();
  });

  it('follows a column arriving mid-drag', () => {
    const grid = (columns: DataGridColumn<Row>[]) => <DataGrid<Row> rows={ROWS} columns={columns} onReorder={() => {}} />;
    const { container, rerender } = render(grid([NAME]));
    dragA(container);
    expect(ghost()!.querySelectorAll('col')).toHaveLength(2);
    rerender(grid([NAME, COUNT]));
    expect(ghost()!.querySelectorAll('col')).toHaveLength(3);
    expect([...ghost()!.querySelectorAll('td')].map((td) => td.textContent)).toEqual(['', 'Alpha', '3']);
  });

  it('measures the header again when a header cell resizes mid-drag', () => {
    const watchers: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class {
      readonly fire: () => void;
      constructor(fire: () => void) { this.fire = fire; }
      observe() { watchers.push(() => this.fire()); }
      unobserve() {}
      disconnect() {}
    });
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={[NAME]} onReorder={() => {}} />);
    let width = 100;
    for (const th of container.querySelectorAll('thead th')) Object.defineProperty(th, 'offsetWidth', { get: () => width, configurable: true });
    dragA(container);
    const widths = () => [...ghost()!.querySelectorAll('col')].map((c) => (c as HTMLElement).style.width);
    expect(widths()).toEqual(['100px', '100px']);
    width = 140;
    act(() => { for (const w of watchers) w(); });
    expect(widths()).toEqual(['140px', '140px']);
  });
});

it('copies new column rendering under the same id but keeps the copy during pointer moves', () => {
  const view = (unit: string) => <DataGrid rows={ROWS} columns={[{ ...COUNT, render: (row) => `${row.count} ${unit}` }]} onReorder={() => {}} />;
  const { container, rerender } = render(view('px'));
  dragA(container);
  expect(ghost()).toHaveTextContent('3 px');
  rerender(view('pt'));
  expect(ghost()).toHaveTextContent('3 pt');
  const copy = ghost()!.querySelector('tr');
  fireEvent(container.querySelector('table')!, pointer('pointermove', 88));
  expect(ghost()!.querySelector('tr')).toBe(copy);
});
