import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DataGrid } from './DataGrid';

interface Row { id: string; name: string; group: string }
const COLUMNS = [{ id: 'name', header: 'Name' }];
const groupOf = (r: Row) => r.group;

afterEach(() => { vi.restoreAllMocks(); });

describe('DataGrid row groups', () => {
  const ROWS: Row[] = [
    { id: 'a1', name: 'A1', group: 'A' },
    { id: 'b1', name: 'B1', group: 'B' },
    { id: 'a2', name: 'A2', group: 'A' },
  ];

  it('draws each group as a row group of its own, its heading labeling those rows', () => {
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} groupOf={groupOf} />);
    const bodies = [...container.querySelectorAll('table > tbody')];
    expect(bodies.map((b) => [...b.querySelectorAll('tr')].map((tr) => tr.textContent))).toEqual([['A', 'A1', 'A2'], ['B', 'B1']]);
    for (const b of bodies) expect(b.querySelector('th')).toHaveAttribute('scope', 'rowgroup');
  });

  it('keeps one row group when ungrouped', () => {
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} />);
    expect(container.querySelectorAll('table > tbody')).toHaveLength(1);
  });

  it('keeps a row, and the field in its cell, mounted when the groups trade places', () => {
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => <input aria-label={r.name} defaultValue="" /> }];
    const { rerender } = render(<DataGrid<Row> rows={ROWS} columns={columns} groupOf={groupOf} />);
    const field = screen.getByRole('textbox', { name: 'B1' }) as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'edited' } });
    rerender(<DataGrid<Row> rows={[ROWS[1]!, ROWS[0]!, ROWS[2]!]} columns={columns} groupOf={groupOf} />);
    expect(screen.getByRole('textbox', { name: 'B1' })).toBe(field);
    expect(field.value).toBe('edited');
  });

  it('gives a row whose id reads like a heading key an identity of its own', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rows: Row[] = [{ id: 'work', name: 'Total', group: 'work' }, { id: 'group:work', name: 'Sum', group: 'work' }];
    const { container } = render(<DataGrid<Row> rows={rows} columns={COLUMNS} groupOf={groupOf} />);
    expect([...container.querySelectorAll('tbody tr')].map((tr) => tr.textContent)).toEqual(['work', 'Total', 'Sum']);
    expect(error).not.toHaveBeenCalled();
  });
});

describe('DataGrid grouped reorder', () => {
  // Interleaved in `rows`; drawn A1, A2, A3 under A, then B1 under B.
  const ROWS: Row[] = [
    { id: 'a1', name: 'A1', group: 'A' },
    { id: 'b1', name: 'B1', group: 'B' },
    { id: 'a2', name: 'A2', group: 'A' },
    { id: 'a3', name: 'A3', group: 'A' },
  ];
  const grid = (onReorder: (ids: string[], target: number) => void) => (
    <DataGrid<Row> rows={ROWS} columns={COLUMNS} groupOf={groupOf} onReorder={onReorder} rowLabel={(r) => r.name} />
  );
  const nudge = (name: string, key: 'ArrowUp' | 'ArrowDown') =>
    fireEvent.keyDown(screen.getByRole('button', { name: `Drag to reorder ${name}` }), { key, altKey: true });

  it('reports a nudge as an index into rows, the gap at a group\'s end past its last row there', () => {
    const onReorder = vi.fn();
    render(grid(onReorder));
    nudge('A2', 'ArrowDown');
    expect(onReorder).toHaveBeenLastCalledWith(['a2'], 4);
    nudge('A2', 'ArrowUp');
    expect(onReorder).toHaveBeenLastCalledWith(['a2'], 0);
    expect(onReorder).toHaveBeenCalledTimes(2);
  });

  it('keeps a nudge inside its group', () => {
    const onReorder = vi.fn();
    render(grid(onReorder));
    nudge('A3', 'ArrowDown');
    nudge('B1', 'ArrowUp');
    expect(onReorder).not.toHaveBeenCalled();
  });

  /** Every row of the table 30px tall, in document order, headings included. */
  function stubRows(container: HTMLElement): void {
    [...container.querySelectorAll('tbody tr')].forEach((row, i) => {
      const top = (i + 1) * 30;
      Object.defineProperty(row, 'getBoundingClientRect', {
        value: () => ({ x: 0, y: top, top, left: 0, right: 300, bottom: top + 30, width: 300, height: 30 }) as unknown as DOMRect,
      });
    });
  }
  const pointer = (type: string, y: number) => new PointerEvent(type, { clientX: 20, clientY: y, bubbles: true, cancelable: true, pointerId: 1 });

  it('stops a drag at its group\'s end, drawing the drop line under the group\'s last row and landing past it in rows', () => {
    const onReorder = vi.fn();
    const { container } = render(grid(onReorder));
    // Document order: heading A (30), A1 (60), A2 (90), A3 (120), heading B (150), B1 (180).
    stubRows(container);
    const handle = screen.getByRole('button', { name: 'Drag to reorder A1' });
    fireEvent(handle, pointer('pointerdown', 75));
    fireEvent(handle, pointer('pointermove', 400));
    const [a3, b1] = ['A3', 'B1'].map((n) => screen.getByRole('button', { name: `Drag to reorder ${n}` }).closest('tr')!);
    expect(a3!.className).toMatch(/_dropAfter_/);
    expect(b1!.className).not.toMatch(/_drop(Before|After)_/);
    fireEvent(handle, pointer('pointerup', 400));
    expect(onReorder).toHaveBeenCalledWith(['a1'], 4);
  });

  it('moves nothing for a drag out of the last group toward another', () => {
    const onReorder = vi.fn();
    const { container } = render(grid(onReorder));
    stubRows(container);
    const handle = screen.getByRole('button', { name: 'Drag to reorder B1' });
    fireEvent(handle, pointer('pointerdown', 195));
    fireEvent(handle, pointer('pointermove', 40));
    expect(container.querySelector('[class*="_dropBefore_"], [class*="_dropAfter_"]')).toBeNull();
    fireEvent(handle, pointer('pointerup', 40));
    expect(onReorder).not.toHaveBeenCalled();
  });
});
