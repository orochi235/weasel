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
